import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../common/supabase-error.util';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { CreateOcorrenciaDto } from './dto/create-ocorrencia.dto';
import { UpdateOcorrenciaDto } from './dto/update-ocorrencia.dto';

@Injectable()
export class OcorrenciasService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly auditoriaService: AuditoriaService,
  ) {}

  async create(dto: CreateOcorrenciaDto, userId?: number) {
    await this.assertMunicipioExists(dto.idMunicipioOcorrencia);

    const createdEndereco = await this.createEnderecoIfNeeded(dto);
    const idEndereco = dto.idEndereco ?? createdEndereco?.id ?? null;
    const latitude = dto.latitude ?? createdEndereco?.latitude ?? null;
    const longitude = dto.longitude ?? createdEndereco?.longitude ?? null;

    const payload = {
      numero_ocorrencia: dto.numeroOcorrencia,
      origem: dto.origem,
      data_hora_ocorrencia: dto.dataHoraOcorrencia,
      id_municipio_ocorrencia: dto.idMunicipioOcorrencia,
      id_batalhao_responsavel: dto.idBatalhaoResponsavel ?? null,
      id_endereco: idEndereco,
      latitude,
      longitude,
      descricao: dto.descricao ?? null,
      status: 'ABERTA',
      criada_por: userId ?? null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from('ocorrencias')
      .insert(payload)
      .select('*')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao criar ocorrencia.');
    }

    await this.auditoriaService.registrar({
      entidade: 'ocorrencias',
      idRegistro: Number(data.id),
      acao: 'CRIACAO',
      descricao: 'Ocorrencia criada pela aplicacao.',
      dadosDepois: data,
      realizadoPor: userId,
    });

    return data;
  }

  async update(id: number, dto: UpdateOcorrenciaDto, userId?: number) {
    const before = await this.findOne(id);

    if (dto.idMunicipioOcorrencia !== undefined) {
      await this.assertMunicipioExists(dto.idMunicipioOcorrencia);
    }

    const enderecoId = await this.upsertEnderecoForUpdate(dto, before);

    const payload = {
      ...(dto.numeroOcorrencia !== undefined && {
        numero_ocorrencia: dto.numeroOcorrencia,
      }),
      ...(dto.origem !== undefined && { origem: dto.origem }),
      ...(dto.dataHoraOcorrencia !== undefined && {
        data_hora_ocorrencia: dto.dataHoraOcorrencia,
      }),
      ...(dto.idMunicipioOcorrencia !== undefined && {
        id_municipio_ocorrencia: dto.idMunicipioOcorrencia,
      }),
      ...(dto.idBatalhaoResponsavel !== undefined && {
        id_batalhao_responsavel: dto.idBatalhaoResponsavel,
      }),
      ...(enderecoId !== undefined && { id_endereco: enderecoId }),
      ...(dto.latitude !== undefined && { latitude: dto.latitude }),
      ...(dto.longitude !== undefined && { longitude: dto.longitude }),
      ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from('ocorrencias')
      .update(payload)
      .eq('id', id)
      .select('*,enderecos(*)')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao atualizar ocorrencia.');
    }

    await this.auditoriaService.registrar({
      entidade: 'ocorrencias',
      idRegistro: id,
      acao: 'ATUALIZACAO',
      descricao: 'Ocorrencia atualizada pela aplicacao.',
      dadosAntes: before,
      dadosDepois: data,
      realizadoPor: userId,
    });

    return data;
  }

  private async createEnderecoIfNeeded(dto: CreateOcorrenciaDto) {
    if (!dto.endereco || dto.idEndereco) {
      return null;
    }

    const { data, error } = await this.supabase
      .from('enderecos')
      .insert({
        logradouro: dto.endereco.logradouro,
        numero: dto.endereco.numero ?? null,
        complemento: dto.endereco.complemento ?? null,
        bairro: dto.endereco.bairro ?? null,
        cep: dto.endereco.cep?.replace(/\D/g, '') || null,
        id_municipio: dto.idMunicipioOcorrencia,
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select('id,latitude,longitude')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao criar endereco da ocorrencia.');
    }

    return data as { id: number; latitude: number | null; longitude: number | null };
  }

  async findAll() {
    const { data, error } = await this.supabase
      .from('ocorrencias')
      .select('*,municipios(nome_municipio,uf),batalhoes(nome_batalhao)')
      .order('data_hora_ocorrencia', { ascending: false })
      .limit(50);

    if (error) {
      throwSupabaseError(error, 'Erro ao listar ocorrencias.');
    }

    return data ?? [];
  }

  async findOne(id: number) {
    const { data, error } = await this.supabase
      .from('ocorrencias')
      .select(
        '*,municipios(nome_municipio,uf),batalhoes(nome_batalhao),enderecos(*)',
      )
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar ocorrencia.');
    }

    if (!data) {
      throw new NotFoundException('Ocorrencia nao encontrada.');
    }

    return data;
  }

  private async upsertEnderecoForUpdate(dto: UpdateOcorrenciaDto, before: any) {
    if (!dto.endereco) {
      return dto.idEndereco;
    }

    const municipioId =
      dto.idMunicipioOcorrencia ?? Number(before.id_municipio_ocorrencia);

    await this.assertMunicipioExists(municipioId);

    const payload = {
      logradouro: dto.endereco.logradouro,
      numero: dto.endereco.numero ?? null,
      complemento: dto.endereco.complemento ?? null,
      bairro: dto.endereco.bairro ?? null,
      cep: dto.endereco.cep?.replace(/\D/g, '') || null,
      id_municipio: municipioId,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      updated_at: new Date().toISOString(),
    };

    const currentEnderecoId = dto.idEndereco ?? before.id_endereco;

    if (currentEnderecoId) {
      const { error } = await this.supabase
        .from('enderecos')
        .update(payload)
        .eq('id', currentEnderecoId);

      if (error) {
        throwSupabaseError(error, 'Erro ao atualizar endereco da ocorrencia.');
      }

      return Number(currentEnderecoId);
    }

    const { data, error } = await this.supabase
      .from('enderecos')
      .insert({
        ...payload,
        created_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error) {
      throwSupabaseError(error, 'Erro ao criar endereco da ocorrencia.');
    }

    return Number(data.id);
  }

  private async assertMunicipioExists(municipioId: number) {
    if (!Number.isInteger(municipioId) || municipioId <= 0) {
      throw new BadRequestException('Municipio da ocorrencia invalido.');
    }

    const { data, error } = await this.supabase
      .from('municipios')
      .select('id')
      .eq('id', municipioId)
      .maybeSingle();

    if (error) {
      throwSupabaseError(error, 'Erro ao validar municipio da ocorrencia.');
    }

    if (!data) {
      throw new BadRequestException('Municipio da ocorrencia nao encontrado.');
    }
  }
}
