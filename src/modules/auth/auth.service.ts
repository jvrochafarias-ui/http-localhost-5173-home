import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { SupabaseService } from '../../infra/supabase/supabase.service';
import { throwSupabaseError } from '../../common/supabase-error.util';
import { LoginDto } from './dto/login.dto';

type UsuarioRecord = {
  id: number;
  nome_usuario: string;
  matricula: string;
  password_hash: string;
  id_tipo_usuario: number;
  ativo: boolean;
  tentativas_login: number;
  bloqueado_ate: string | null;
};

@Injectable()
export class AuthService {
  private readonly maxLoginAttempts = 5;
  private readonly lockMinutes = 15;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const usuario = await this.findUsuarioByMatricula(dto.matricula);

    if (!usuario.ativo) {
      throw new ForbiddenException('Usuario inativo.');
    }

    if (
      usuario.bloqueado_ate &&
      new Date(usuario.bloqueado_ate).getTime() > Date.now()
    ) {
      throw new ForbiddenException('Usuario temporariamente bloqueado.');
    }

    const passwordOk = await bcrypt.compare(dto.senha, usuario.password_hash);

    if (!passwordOk) {
      await this.registerFailedLogin(usuario);
      throw new UnauthorizedException('Matricula ou senha invalidos.');
    }

    const permissoes = await this.getPermissions(usuario.id_tipo_usuario);
    const payload = {
      sub: usuario.id,
      matricula: usuario.matricula,
      nomeUsuario: usuario.nome_usuario,
      tipoUsuarioId: usuario.id_tipo_usuario,
      permissoes,
    };

    await this.supabase
      .from('usuarios')
      .update({
        ultimo_login: new Date().toISOString(),
        tentativas_login: 0,
        bloqueado_ate: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', usuario.id);

    return {
      accessToken: await this.jwtService.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN') ?? '1h',
      usuario: payload,
    };
  }

  private async findUsuarioByMatricula(matricula: string): Promise<UsuarioRecord> {
    const { data, error } = await this.supabase
      .from('usuarios')
      .select(
        'id,nome_usuario,matricula,password_hash,id_tipo_usuario,ativo,tentativas_login,bloqueado_ate',
      )
      .eq('matricula', matricula)
      .maybeSingle();

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar usuario.');
    }

    if (!data) {
      throw new UnauthorizedException('Matricula ou senha invalidos.');
    }

    return data as UsuarioRecord;
  }

  private async registerFailedLogin(usuario: UsuarioRecord) {
    const tentativas = usuario.tentativas_login + 1;
    const bloqueadoAte =
      tentativas >= this.maxLoginAttempts
        ? new Date(Date.now() + this.lockMinutes * 60_000).toISOString()
        : null;

    await this.supabase
      .from('usuarios')
      .update({
        tentativas_login: tentativas,
        bloqueado_ate: bloqueadoAte,
        updated_at: new Date().toISOString(),
      })
      .eq('id', usuario.id);
  }

  private async getPermissions(tipoUsuarioId: number): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('tipos_usuario_permissoes')
      .select('permissoes(codigo)')
      .eq('id_tipo_usuario', tipoUsuarioId);

    if (error) {
      throwSupabaseError(error, 'Erro ao buscar permissoes do usuario.');
    }

    return (data ?? [])
      .map((row: any) => row.permissoes?.codigo)
      .filter(Boolean);
  }
}
