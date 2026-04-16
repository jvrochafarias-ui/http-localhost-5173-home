import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../../common/supabase-error.util';
import { AuditoriaService } from '../../auditoria/auditoria.service';
import { CreateTentativaDto } from '../dto/create-tentativa.dto';
import {
  ResponderTentativaDto,
  SituacaoRespostaDto,
} from '../dto/responder-tentativa.dto';

@Injectable()
export class AcionamentoService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  async criarTentativa(
    ocorrenciaId: number,
    dto: CreateTentativaDto,
    userId?: number,
  ) {
    await this.expirarTentativasPendentes(ocorrenciaId, userId);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const ordemTentativa = await this.getNextOrder(ocorrenciaId);
      const payload = {
        id_ocorrencia: ocorrenciaId,
        id_patio: dto.idPatio,
        ordem_tentativa: ordemTentativa,
        criterio_aplicado: dto.criterioAplicado,
        distancia_km: dto.distanciaKm ?? null,
        data_hora_envio: new Date().toISOString(),
        situacao: 'PENDENTE',
        id_usuario_responsavel: userId ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await this.supabase
        .from('acionamento_tentativas')
        .insert(payload)
        .select('*')
        .single();

      if (!error) {
        await this.auditoriaService.registrar({
          entidade: 'acionamento_tentativas',
          idRegistro: Number(data.id),
          acao: 'CRIACAO_TENTATIVA',
          descricao: 'Tentativa de acionamento registrada.',
          dadosDepois: data,
          realizadoPor: userId,
        });
        return data;
      }

      if (error.code !== '23505') {
        throwSupabaseError(error, 'Erro ao criar tentativa.');
      }
    }

    throw new ConflictException(
      'Nao foi possivel gerar ordem de tentativa consistente. Tente novamente.',
    );
  }

  async responderTentativa(
    tentativaId: number,
    dto: ResponderTentativaDto,
    userId?: number,
  ) {
    const before = await this.getTentativa(tentativaId);

    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .update({
        situacao: dto.situacao,
        motivo_recusa: dto.motivoRecusa ?? null,
        resposta_observacao: dto.respostaObservacao ?? null,
        data_hora_resposta: new Date().toISOString(),
        id_usuario_responsavel: userId ?? before.id_usuario_responsavel,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tentativaId)
      .select('*')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao responder tentativa.');
    }

    await this.auditoriaService.registrar({
      entidade: 'acionamento_tentativas',
      idRegistro: tentativaId,
      acao: 'RESPOSTA_TENTATIVA',
      descricao: `Tentativa respondida como ${dto.situacao}.`,
      dadosAntes: before,
      dadosDepois: data,
      realizadoPor: userId,
    });

    if (dto.situacao === SituacaoRespostaDto.ACEITO) {
      const ocorrencia = await this.finalizarOcorrenciaAtendida(
        Number(before.id_ocorrencia),
        userId,
      );

      return {
        ...data,
        ocorrencia,
      };
    }

    return data;
  }

  async historicoPorOcorrencia(ocorrenciaId: number) {
    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .select('*,patios(nome_patio,cnpj)')
      .eq('id_ocorrencia', ocorrenciaId)
      .order('ordem_tentativa', { ascending: true });

    if (error) {
      throwSupabaseError(error, 'Erro ao listar historico de acionamentos.');
    }

    return data ?? [];
  }

  private async expirarTentativasPendentes(
    ocorrenciaId: number,
    userId?: number,
  ) {
    const { data } = await this.supabase
      .from('acionamento_tentativas')
      .select('*')
      .eq('id_ocorrencia', ocorrenciaId)
      .eq('situacao', 'PENDENTE');

    if (!data?.length) {
      return;
    }

    await this.supabase
      .from('acionamento_tentativas')
      .update({
        situacao: 'EXPIRADO',
        data_hora_resposta: new Date().toISOString(),
        resposta_observacao: 'Encerrada automaticamente por nova tentativa.',
        updated_at: new Date().toISOString(),
      })
      .eq('id_ocorrencia', ocorrenciaId)
      .eq('situacao', 'PENDENTE');

    await this.auditoriaService.registrar({
      entidade: 'acionamento_tentativas',
      acao: 'EXPIRACAO_TENTATIVAS_PENDENTES',
      descricao: `Tentativas pendentes da ocorrencia ${ocorrenciaId} expiradas antes de nova tentativa.`,
      dadosAntes: data,
      realizadoPor: userId,
    });
  }

  private async getNextOrder(ocorrenciaId: number): Promise<number> {
    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .select('ordem_tentativa')
      .eq('id_ocorrencia', ocorrenciaId)
      .order('ordem_tentativa', { ascending: false })
      .limit(1);

    if (error) {
      throwSupabaseError(error, 'Erro ao calcular ordem da tentativa.');
    }

    return Number(data?.[0]?.ordem_tentativa ?? 0) + 1;
  }

  private async getTentativa(id: number) {
    const { data, error } = await this.supabase
      .from('acionamento_tentativas')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar tentativa.');
    }

    if (!data) {
      throw new NotFoundException('Tentativa nao encontrada.');
    }

    return data;
  }

  private async finalizarOcorrenciaAtendida(
    ocorrenciaId: number,
    userId?: number,
  ) {
    const { data: before, error: findError } = await this.supabase
      .from('ocorrencias')
      .select('*')
      .eq('id', ocorrenciaId)
      .maybeSingle();

    if (findError) {
      throwSupabaseError(findError, 'Erro ao buscar ocorrencia para encerramento.');
    }

    if (!before) {
      throw new NotFoundException('Ocorrencia vinculada a tentativa nao encontrada.');
    }

    if (before.status === 'FINALIZADA') {
      return before;
    }

    const { data, error } = await this.supabase
      .from('ocorrencias')
      .update({
        status: 'FINALIZADA',
        updated_at: new Date().toISOString(),
      })
      .eq('id', ocorrenciaId)
      .select('*')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao encerrar ocorrencia atendida.');
    }

    await this.auditoriaService.registrar({
      entidade: 'ocorrencias',
      idRegistro: ocorrenciaId,
      acao: 'ENCERRAMENTO_ATENDIMENTO',
      descricao: 'Ocorrencia encerrada automaticamente apos aceite do patio.',
      dadosAntes: before,
      dadosDepois: data,
      realizadoPor: userId,
    });

    return data;
  }
}
