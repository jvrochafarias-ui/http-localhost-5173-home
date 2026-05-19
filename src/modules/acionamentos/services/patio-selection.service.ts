import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../../common/supabase-error.util';
import { DistanciaService } from './distancia.service';
import { EligiblePatio, EquidadeService } from './equidade.service';

type OccurrenceRecord = {
  id: number;
  id_municipio_ocorrencia: number;
  latitude: number | null;
  longitude: number | null;
};

type PatioRecord = {
  id: number;
  nome_patio: string;
  status: string;
  aceita_acionamento_automatico: boolean;
  id_endereco: number;
  contato_primario?: string | null;
};

type EnderecoRecord = {
  id: number;
  id_municipio: number;
  latitude: number | null;
  longitude: number | null;
  municipios?: { nome_municipio?: string } | null;
};

@Injectable()
export class PatioSelectionService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly distanciaService: DistanciaService,
    private readonly equidadeService: EquidadeService,
  ) {}

  async selecionarPatios(
    ocorrenciaId: number,
    options: { raioKm: number; periodoEquidadeDias: number },
  ) {
    const ocorrencia = await this.getOcorrencia(ocorrenciaId);
    const direct = await this.findConvenioPatios(
      ocorrencia.id_municipio_ocorrencia,
      'CONVENIO',
      ocorrencia,
    );

    let criterioAplicado: 'CONVENIO' | 'ACT' | 'RAIO' = 'CONVENIO';
    let elegiveis = direct;

    if (!elegiveis.length) {
      const act = await this.findActPatios(ocorrencia);
      criterioAplicado = 'ACT';
      elegiveis = act;
    }

    if (!elegiveis.length) {
      criterioAplicado = 'RAIO';
      elegiveis = await this.findRadiusPatios(ocorrencia, options.raioKm);
    }

    const deduped = this.deduplicateByPriority(elegiveis);
    const ordenados = await this.equidadeService.ordenarElegiveis(
      deduped,
      options.periodoEquidadeDias,
    );

    return {
      ocorrenciaId,
      criterioAplicado,
      raioKm: criterioAplicado === 'RAIO' ? options.raioKm : null,
      periodoEquidadeDias: options.periodoEquidadeDias,
      total: ordenados.length,
      elegiveis: ordenados,
      rastreabilidade: {
        regraPrioridade: ['CONVENIO', 'ACT', 'RAIO'],
        ordenacaoEquidade: [
          'menor quantidade de acionamentos no periodo',
          'maior tempo sem acionamento',
          'menor distancia quando houver coordenadas',
          'menor id do patio',
        ],
      },
    };
  }

  private async getOcorrencia(id: number): Promise<OccurrenceRecord> {
    const { data, error } = await this.supabase
      .from('ocorrencias')
      .select('id,id_municipio_ocorrencia,latitude,longitude')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar ocorrencia.');
    }

    if (!data) {
      throw new NotFoundException('Ocorrencia nao encontrada.');
    }

    return data as OccurrenceRecord;
  }

  private async findConvenioPatios(
    municipioId: number,
    criterio: 'CONVENIO' | 'ACT',
    ocorrencia: OccurrenceRecord,
    motivoPrefix = 'Convenio direto vigente com o municipio da ocorrencia.',
  ): Promise<EligiblePatio[]> {
    const today = new Date().toISOString().slice(0, 10);
    const { data: convenios, error } = await this.supabase
      .from('convenios')
      .select('id_patio,id_municipio,numero_convenio,prioridade,data_inicio,data_fim')
      .eq('id_municipio', municipioId)
      .eq('ativo', true)
      .lte('data_inicio', today)
      .or(`data_fim.is.null,data_fim.gte.${today}`);

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar convenios.');
    }

    const patioIds = [...new Set((convenios ?? []).map((row) => Number(row.id_patio)))];
    return this.buildEligiblePatios(patioIds, criterio, ocorrencia, motivoPrefix);
  }

  private async findActPatios(
    ocorrencia: OccurrenceRecord,
  ): Promise<EligiblePatio[]> {
    const today = new Date().toISOString().slice(0, 10);
    const { data: acts, error } = await this.supabase
      .from('acordos_cooperacao_tecnica')
      .select('id_municipio_destino,numero_instrumento')
      .eq('id_municipio_origem', ocorrencia.id_municipio_ocorrencia)
      .eq('ativo', true)
      .lte('data_inicio', today)
      .or(`data_fim.is.null,data_fim.gte.${today}`);

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar ACT.');
    }

    const all: EligiblePatio[] = [];
    for (const act of acts ?? []) {
      const patios = await this.findConvenioPatios(
        Number(act.id_municipio_destino),
        'ACT',
        ocorrencia,
        `ACT vigente para municipio destino ${act.id_municipio_destino}.`,
      );
      all.push(...patios);
    }

    return all;
  }

  private async findRadiusPatios(
    ocorrencia: OccurrenceRecord,
    raioKm: number,
  ): Promise<EligiblePatio[]> {
    if (ocorrencia.latitude == null || ocorrencia.longitude == null) {
      throw new BadRequestException(
        'Busca por raio exige latitude e longitude na ocorrencia.',
      );
    }

    const { data: patios, error } = await this.supabase
      .from('patios')
      .select('id,nome_patio,status,aceita_acionamento_automatico,id_endereco,contato_primario')
      .eq('status', 'ATIVO')
      .eq('aceita_acionamento_automatico', true);

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar patios por raio.');
    }

    const built = await this.buildEligiblePatios(
      (patios ?? []).map((patio) => Number(patio.id)),
      'RAIO',
      ocorrencia,
      `Patio ativo dentro do raio informado de ${raioKm} km.`,
    );

    return built
      .filter((patio) => patio.distanciaKm != null && patio.distanciaKm <= raioKm)
      .sort((a, b) => (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity))
      .slice(0, 10);
  }

  private async buildEligiblePatios(
    patioIds: number[],
    criterio: 'CONVENIO' | 'ACT' | 'RAIO',
    ocorrencia: OccurrenceRecord,
    motivo: string,
  ): Promise<EligiblePatio[]> {
    if (!patioIds.length) {
      return [];
    }

    const { data: patios, error } = await this.supabase
      .from('patios')
      .select('id,nome_patio,status,aceita_acionamento_automatico,id_endereco,contato_primario')
      .in('id', patioIds)
      .eq('status', 'ATIVO')
      .eq('aceita_acionamento_automatico', true);

    if (error) {
      throwSupabaseError(error, 'Erro ao montar patios elegiveis.');
    }

    const enderecoIds = (patios ?? []).map((patio) => Number(patio.id_endereco));
    const enderecos = await this.getEnderecos(enderecoIds);

    return (patios as PatioRecord[] | null ?? []).map((patio) => {
      const endereco = enderecos.get(Number(patio.id_endereco));
      const distanciaKm = this.distanciaService.calculateKm(
        {
          latitude: ocorrencia.latitude,
          longitude: ocorrencia.longitude,
        },
        {
          latitude: endereco?.latitude,
          longitude: endereco?.longitude,
        },
      );

      return {
        idPatio: Number(patio.id),
        nomePatio: patio.nome_patio,
        municipio: endereco?.municipios?.nome_municipio,
        contatoPrimario: (patio as any).contato_primario ?? null,
        criterio,
        prioridadeCriterio: criterio === 'CONVENIO' ? 1 : criterio === 'ACT' ? 2 : 3,
        motivoElegibilidade: motivo,
        distanciaKm,
      };
    });
  }

  private async getEnderecos(ids: number[]): Promise<Map<number, EnderecoRecord>> {
    if (!ids.length) {
      return new Map();
    }

    const { data, error } = await this.supabase
      .from('enderecos')
      .select('id,id_municipio,latitude,longitude,municipios(nome_municipio)')
      .in('id', ids);

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar enderecos dos patios.');
    }

    return new Map(
      ((data as EnderecoRecord[] | null) ?? []).map((endereco) => [
        Number(endereco.id),
        endereco,
      ]),
    );
  }

  private deduplicateByPriority(patios: EligiblePatio[]): EligiblePatio[] {
    const byId = new Map<number, EligiblePatio>();

    for (const patio of patios) {
      const current = byId.get(patio.idPatio);
      if (!current || patio.prioridadeCriterio < current.prioridadeCriterio) {
        byId.set(patio.idPatio, patio);
      }
    }

    return [...byId.values()];
  }
}
