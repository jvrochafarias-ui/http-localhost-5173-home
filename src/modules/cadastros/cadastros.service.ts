import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../common/supabase-error.util';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { GeocodeEnderecosDto } from './dto/geocode-enderecos.dto';

type EnderecoRow = {
  id: number;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
  id_municipio: number;
  latitude: number | null;
  longitude: number | null;
  municipios?: {
    nome_municipio?: string | null;
    uf?: string | null;
  } | null;
};

type GeocodeEnderecoFailure = {
  id: number;
  logradouro: string | null;
  municipio: string | null;
  motivo: string;
};

@Injectable()
export class CadastrosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly geocodingService: GeocodingService,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  async municipios() {
    return this.listAll(
      'municipios',
      'id,nome_municipio,uf,codigo_ibge,ativo',
      {
        orderBy: 'nome_municipio',
        activeOnly: true,
      },
    );
  }

  async batalhoes() {
    return this.list('batalhoes', 'id,nome_batalhao,sigla,ativo');
  }

  async patios() {
    return this.list(
      'patios',
      'id,nome_patio,cnpj,status,aceita_acionamento_automatico,capacidade_maxima,id_endereco',
    );
  }

  async convenios() {
    return this.list(
      'convenios',
      'id,id_patio,id_municipio,numero_convenio,data_inicio,data_fim,ativo,prioridade',
    );
  }

  async acts() {
    return this.list(
      'acordos_cooperacao_tecnica',
      'id,id_municipio_origem,id_municipio_destino,numero_instrumento,data_inicio,data_fim,ativo',
    );
  }

  async geocodeEnderecos(dto: GeocodeEnderecosDto = {}) {
    const onlyMissing = dto.onlyMissing ?? false;
    const delayMs = dto.delayMs ?? 1100;
    const enderecos = await this.findEnderecosParaGeocodificacao(
      onlyMissing,
      dto.limit,
    );

    let atualizados = 0;
    let ignorados = 0;
    const falhas: GeocodeEnderecoFailure[] = [];

    for (const [index, endereco] of enderecos.entries()) {
      const municipio = endereco.municipios?.nome_municipio;
      const uf = endereco.municipios?.uf ?? 'SP';

      if (!endereco.logradouro || !municipio) {
        ignorados += 1;
        falhas.push({
          id: endereco.id,
          logradouro: endereco.logradouro,
          municipio: municipio ?? null,
          motivo: 'Endereco sem logradouro ou municipio vinculado.',
        });
      } else {
        try {
          const resultado = await this.geocodingService.geocodeAddress({
            logradouro: endereco.logradouro,
            numero: endereco.numero ?? undefined,
            bairro: endereco.bairro ?? undefined,
            cep: endereco.cep ?? undefined,
            municipio,
            uf,
          });

          const antes = {
            latitude: endereco.latitude,
            longitude: endereco.longitude,
          };
          const depois = {
            latitude: resultado.latitude,
            longitude: resultado.longitude,
          };

          const { error } = await this.supabase
            .from('enderecos')
            .update({
              latitude: resultado.latitude,
              longitude: resultado.longitude,
              updated_at: new Date().toISOString(),
            })
            .eq('id', endereco.id);

          if (error) {
            throwSupabaseError(
              error,
              `Erro ao atualizar coordenadas do endereco ${endereco.id}.`,
            );
          }

          await this.auditoriaService.registrar({
            entidade: 'enderecos',
            idRegistro: endereco.id,
            acao: 'GEOCODIFICACAO',
            descricao:
              'Latitude e longitude atualizadas por geocodificacao em lote.',
            dadosAntes: antes,
            dadosDepois: {
              ...depois,
              provider: resultado.provider,
              displayName: resultado.displayName,
              precision: resultado.precision,
            },
          });

          atualizados += 1;
        } catch (error) {
          falhas.push({
            id: endereco.id,
            logradouro: endereco.logradouro,
            municipio,
            motivo:
              error instanceof Error
                ? error.message
                : 'Falha desconhecida na geocodificacao.',
          });
        }
      }

      if (index < enderecos.length - 1) {
        await this.sleep(delayMs);
      }
    }

    return {
      totalSelecionados: enderecos.length,
      atualizados,
      ignorados,
      falhas,
      parametros: {
        onlyMissing,
        limit: dto.limit ?? null,
        delayMs,
      },
    };
  }

  private async list(table: string, select: string) {
    const { data, error } = await this.supabase
      .from(table)
      .select(select)
      .limit(100);

    if (error) {
      throwSupabaseError(error, `Erro ao listar ${table}.`);
    }

    return data ?? [];
  }

  private async listAll(
    table: string,
    select: string,
    options?: { orderBy?: string; activeOnly?: boolean },
  ) {
    const pageSize = 1000;
    const all: unknown[] = [];

    for (let from = 0; ; from += pageSize) {
      let query = this.supabase
        .from(table)
        .select(select)
        .range(from, from + pageSize - 1);

      if (options?.activeOnly) {
        query = query.eq('ativo', true);
      }

      if (options?.orderBy) {
        query = query.order(options.orderBy, { ascending: true });
      }

      const { data, error } = await query;

      if (error) {
        throwSupabaseError(error, `Erro ao listar ${table}.`);
      }

      all.push(...(data ?? []));

      if (!data || data.length < pageSize) {
        break;
      }
    }

    return all;
  }

  private async findEnderecosParaGeocodificacao(
    onlyMissing: boolean,
    limit?: number,
  ) {
    const pageSize = 1000;
    const all: EnderecoRow[] = [];

    for (let from = 0; ; from += pageSize) {
      const to = limit
        ? Math.min(from + pageSize - 1, limit - 1)
        : from + pageSize - 1;

      let query = this.supabase
        .from('enderecos')
        .select(
          'id,logradouro,numero,complemento,bairro,cep,id_municipio,latitude,longitude,municipios(nome_municipio,uf)',
        )
        .order('id', { ascending: true })
        .range(from, to);

      if (onlyMissing) {
        query = query.or('latitude.is.null,longitude.is.null');
      }

      const { data, error } = await query;

      if (error) {
        throwSupabaseError(error, 'Erro ao buscar enderecos para geocodificar.');
      }

      all.push(...(((data ?? []) as unknown) as EnderecoRow[]));

      if (!data || data.length < pageSize || (limit && all.length >= limit)) {
        break;
      }
    }

    return limit ? all.slice(0, limit) : all;
  }

  private sleep(delayMs: number) {
    return new Promise((resolve) => setTimeout(resolve, delayMs));
  }
}
