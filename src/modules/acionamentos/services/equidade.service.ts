import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../../common/supabase-error.util';

export type PatioStats = {
  idPatio: number;
  totalAcionamentos: number;
  totalAceitos: number;
  totalRecusados: number;
  totalNaoAtendidos: number;
  ultimoAcionamento: string | null;
};

export type EligiblePatio = {
  idPatio: number;
  nomePatio: string;
  municipio?: string;
  contatoPrimario?: string | null;
  criterio: 'CONVENIO' | 'ACT' | 'RAIO';
  prioridadeCriterio: number;
  motivoElegibilidade: string;
  distanciaKm: number | null;
  stats?: PatioStats;
};

@Injectable()
export class EquidadeService {
  constructor(private readonly supabase: SupabaseService) {}

  async calcularEstatisticas(
    patioIds: number[],
    periodoDias: number,
  ): Promise<Map<number, PatioStats>> {
    if (!patioIds.length) {
      return new Map();
    }

    const desde = new Date(
      Date.now() - periodoDias * 24 * 60 * 60 * 1000,
    ).toISOString();

    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .select('id_patio,situacao,data_hora_envio')
      .in('id_patio', patioIds)
      .gte('data_hora_envio', desde);

    if (error) {
      throwSupabaseError(error, 'Erro ao calcular estatisticas de equidade.');
    }

    const stats = new Map<number, PatioStats>();

    patioIds.forEach((idPatio) => {
      stats.set(idPatio, {
        idPatio,
        totalAcionamentos: 0,
        totalAceitos: 0,
        totalRecusados: 0,
        totalNaoAtendidos: 0,
        ultimoAcionamento: null,
      });
    });

    for (const row of data ?? []) {
      const current = stats.get(Number(row.id_patio));
      if (!current) {
        continue;
      }

      current.totalAcionamentos += 1;
      current.totalAceitos += row.situacao === 'ACEITO' ? 1 : 0;
      current.totalRecusados += row.situacao === 'RECUSADO' ? 1 : 0;
      current.totalNaoAtendidos += row.situacao === 'NAO_ATENDIDO' ? 1 : 0;

      if (
        !current.ultimoAcionamento ||
        new Date(row.data_hora_envio).getTime() >
          new Date(current.ultimoAcionamento).getTime()
      ) {
        current.ultimoAcionamento = row.data_hora_envio;
      }
    }

    return stats;
  }

  async ordenarElegiveis(
    patios: EligiblePatio[],
    periodoDias: number,
  ): Promise<EligiblePatio[]> {
    const stats = await this.calcularEstatisticas(
      patios.map((patio) => patio.idPatio),
      periodoDias,
    );

    return patios
      .map((patio) => ({ ...patio, stats: stats.get(patio.idPatio) }))
      .sort((a, b) => {
        const criterio = a.prioridadeCriterio - b.prioridadeCriterio;
        if (criterio !== 0) return criterio;

        const acionamentos =
          (a.stats?.totalAcionamentos ?? 0) -
          (b.stats?.totalAcionamentos ?? 0);
        if (acionamentos !== 0) return acionamentos;

        const aUltimo = a.stats?.ultimoAcionamento
          ? new Date(a.stats.ultimoAcionamento).getTime()
          : 0;
        const bUltimo = b.stats?.ultimoAcionamento
          ? new Date(b.stats.ultimoAcionamento).getTime()
          : 0;
        if (aUltimo !== bUltimo) return aUltimo - bUltimo;

        if (a.distanciaKm != null && b.distanciaKm != null) {
          const distancia = a.distanciaKm - b.distanciaKm;
          if (distancia !== 0) return distancia;
        }

        if (a.distanciaKm != null && b.distanciaKm == null) return -1;
        if (a.distanciaKm == null && b.distanciaKm != null) return 1;

        return a.idPatio - b.idPatio;
      });
  }
}
