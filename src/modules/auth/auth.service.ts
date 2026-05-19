import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { UserRole } from '../../common/auth/roles.decorator';
import { AuthMailerService } from './auth-mailer.service';
import { AuthStoreService, AuthUserRecord } from './auth-store.service';
import { RequestLoginCodeDto } from './dto/request-login-code.dto';
import { VerifyLoginCodeDto } from './dto/verify-login-code.dto';

type RequestMeta = {
  ip?: string;
  userAgent?: string;
};

const PM_DOMAIN = '@policiamilitar.sp.gov.br';
const DETRAN_DOMAIN = '@detran.sp.gov.br';
const TOKEN_TTL_MINUTES = 5;
const MAX_CODE_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly store: AuthStoreService,
    private readonly mailer: AuthMailerService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async requestCode(dto: RequestLoginCodeDto, meta: RequestMeta = {}) {
    const email = this.normalizeEmail(dto.email);
    const role = this.resolveRole(email);

    await this.assertRateLimit(`login-code:ip:${meta.ip ?? 'unknown'}`, 20);
    await this.assertRateLimit(`login-code:email:${email}`, 5);

    const code = this.generateCode();
    const expiresAt = new Date(
      Date.now() + TOKEN_TTL_MINUTES * 60_000,
    ).toISOString();

    await this.store.createToken({
      email,
      codeHash: this.hashCode(email, code),
      expiresAt,
      maxAttempts: MAX_CODE_ATTEMPTS,
    });

    const delivery = await this.mailer.sendLoginCode({
      email,
      code,
      expiresInMinutes: TOKEN_TTL_MINUTES,
    });

    await this.store.addAccessLog({
      email,
      role,
      event: 'LOGIN_CODE_REQUESTED',
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: {
        deliveryMode: delivery.mode,
      },
    });

    return {
      email,
      role,
      expiresInSeconds: TOKEN_TTL_MINUTES * 60,
      message: delivery.delivered
        ? 'Codigo enviado para o e-mail informado.'
        : 'SMTP nao configurado. Em desenvolvimento, use o codigo exibido no log do backend.',
      developmentCode:
        process.env.NODE_ENV === 'development' && !delivery.delivered
          ? delivery.developmentCode
          : undefined,
    };
  }

  async verifyCode(dto: VerifyLoginCodeDto, meta: RequestMeta = {}) {
    const email = this.normalizeEmail(dto.email);
    const role = this.resolveRole(email);

    await this.assertRateLimit(`verify-code:ip:${meta.ip ?? 'unknown'}`, 30);
    await this.assertRateLimit(`verify-code:email:${email}`, 10);

    const token = await this.store.getActiveToken(email);

    if (!token || token.attempts >= token.maxAttempts) {
      await this.store.addAccessLog({
        email,
        role,
        event: 'LOGIN_CODE_EXPIRED_OR_BLOCKED',
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Codigo invalido ou expirado.');
    }

    const codeOk = this.safeEquals(token.codeHash, this.hashCode(email, dto.code));

    if (!codeOk) {
      const updatedToken = await this.store.registerTokenAttempt(token.id);
      await this.store.addAccessLog({
        email,
        role,
        event: 'LOGIN_CODE_INVALID',
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: {
          attempts: updatedToken?.attempts ?? token.attempts + 1,
        },
      });

      throw new UnauthorizedException('Codigo invalido ou expirado.');
    }

    await this.store.consumeToken(token.id);

    const now = new Date().toISOString();
    const user = await this.store.upsertUser({
      email,
      role,
      nome: this.resolveName(email),
      lastLoginAt: now,
    });
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN') ?? '1h';
    const expiresAt = new Date(
      Date.now() + this.parseDurationMs(expiresIn),
    ).toISOString();
    const session = await this.store.createSession({
      userId: user.id,
      email,
      role,
      expiresAt,
    });
    const payload = this.buildPayload(user, session.id, session.loginAt);

    await this.store.addAccessLog({
      email,
      role,
      event: 'LOGIN_SUCCESS',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return {
      accessToken: await this.jwtService.signAsync(payload),
      tokenType: 'Bearer',
      expiresIn,
      usuario: this.toResponseUser(user, session.loginAt),
    };
  }

  async getProfile(user: CurrentUser) {
    return {
      usuario: {
        email: user.email,
        role: user.role,
        nome: user.nome,
        loginAt: user.loginAt,
      },
    };
  }

  async logout(user: CurrentUser, meta: RequestMeta = {}) {
    await this.store.revokeSession(user.sessionId);
    await this.store.addAccessLog({
      email: user.email,
      role: user.role,
      event: 'LOGOUT',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { message: 'Sessao encerrada.' };
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private resolveRole(email: string): UserRole {
    if (email.endsWith(DETRAN_DOMAIN)) {
      return 'admin';
    }

    if (email.endsWith(PM_DOMAIN)) {
      return 'pm';
    }

    throw new ForbiddenException(
      'Apenas e-mails institucionais autorizados podem acessar o sistema.',
    );
  }

  private resolveName(email: string) {
    return email
      .split('@')[0]
      .split(/[._-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private generateCode() {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  private hashCode(email: string, code: string) {
    const secret = this.configService.get<string>('JWT_SECRET') ?? 'dev-secret';
    return createHmac('sha256', secret).update(`${email}:${code}`).digest('hex');
  }

  private safeEquals(left: string, right: string) {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);

    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }

  private async assertRateLimit(key: string, maxHits: number) {
    const result = await this.store.hitRateLimit(
      key,
      maxHits,
      RATE_LIMIT_WINDOW_MS,
    );

    if (!result.allowed) {
      throw new HttpException(
        'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private buildPayload(
    user: AuthUserRecord,
    sessionId: string,
    loginAt: string,
  ): CurrentUser {
    return {
      sub: user.id,
      email: user.email,
      role: user.role,
      nome: user.nome,
      loginAt,
      sessionId,
      permissoes:
        user.role === 'admin'
          ? ['*', 'dashboard:read', 'admin:all']
          : ['dashboard:read'],
    };
  }

  private toResponseUser(user: AuthUserRecord, loginAt: string) {
    return {
      email: user.email,
      role: user.role,
      nome: user.nome,
      loginAt,
    };
  }

  private parseDurationMs(value: string) {
    const match = value.trim().match(/^(\d+)([smhd])?$/i);

    if (!match) {
      return 60 * 60_000;
    }

    const amount = Number(match[1]);
    const unit = (match[2] ?? 's').toLowerCase();

    if (unit === 'm') return amount * 60_000;
    if (unit === 'h') return amount * 60 * 60_000;
    if (unit === 'd') return amount * 24 * 60 * 60_000;
    return amount * 1000;
  }
}
