import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../common/supabase-error.util';

@Injectable()
export class RelatoriosService {
  constructor(private readonly supabase: SupabaseService) {}

  async estatisticasOperacionais() {
    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .select('id_patio,situacao,data_hora_envio,patios(nome_patio)');

    if (error) {
      throwSupabaseError(error, 'Erro ao gerar estatisticas operacionais.');
    }

    const byPatio = new Map<number, any>();
    for (const row of data ?? []) {
      const idPatio = Number(row.id_patio);
      const current = byPatio.get(idPatio) ?? {
        idPatio,
        nomePatio: (row as any).patios?.nome_patio,
        total: 0,
        aceitos: 0,
        recusados: 0,
        naoAtendidos: 0,
        ultimoAcionamento: null,
      };

      current.total += 1;
      current.aceitos += row.situacao === 'ACEITO' ? 1 : 0;
      current.recusados += row.situacao === 'RECUSADO' ? 1 : 0;
      current.naoAtendidos += row.situacao === 'NAO_ATENDIDO' ? 1 : 0;

      if (
        !current.ultimoAcionamento ||
        new Date(row.data_hora_envio).getTime() >
          new Date(current.ultimoAcionamento).getTime()
      ) {
        current.ultimoAcionamento = row.data_hora_envio;
      }

      byPatio.set(idPatio, current);
    }

    return {
      patiosMaisAcionados: [...byPatio.values()].sort((a, b) => b.total - a.total),
      patiosHaMaisTempoSemAcionamento: [...byPatio.values()].sort(
        (a, b) =>
          new Date(a.ultimoAcionamento ?? 0).getTime() -
          new Date(b.ultimoAcionamento ?? 0).getTime(),
      ),
      totais: [...byPatio.values()].reduce(
        (acc, patio) => ({
          acionamentos: acc.acionamentos + patio.total,
          aceitos: acc.aceitos + patio.aceitos,
          recusados: acc.recusados + patio.recusados,
          naoAtendidos: acc.naoAtendidos + patio.naoAtendidos,
        }),
        { acionamentos: 0, aceitos: 0, recusados: 0, naoAtendidos: 0 },
      ),
    };
  }
}
