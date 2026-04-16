import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../infra/supabase/supabase.service';

type AuditInput = {
  entidade: string;
  idRegistro?: number;
  acao: string;
  descricao?: string;
  dadosAntes?: unknown;
  dadosDepois?: unknown;
  realizadoPor?: number;
};

@Injectable()
export class AuditoriaService {
  constructor(private readonly supabase: SupabaseService) {}

  async registrar(input: AuditInput): Promise<void> {
    await this.supabase.from('auditoria_eventos').insert({
      entidade: input.entidade,
      id_registro: input.idRegistro,
      acao: input.acao,
      descricao: input.descricao,
      dados_antes: input.dadosAntes ?? null,
      dados_depois: input.dadosDepois ?? null,
      realizado_por: input.realizadoPor,
      realizado_em: new Date().toISOString(),
    });
  }
}
