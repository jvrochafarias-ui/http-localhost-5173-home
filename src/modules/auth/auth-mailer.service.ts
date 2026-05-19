import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class AuthMailerService {
  private readonly logger = new Logger(AuthMailerService.name);

  constructor(private readonly configService: ConfigService) {}

  async sendLoginCode(input: { email: string; code: string; expiresInMinutes: number }) {
    const host = this.configService.get<string>('SMTP_HOST');
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const from =
      this.configService.get<string>('SMTP_FROM') ??
      'Acionamentos Detran-SP <no-reply@detran.sp.gov.br>';

    if (!host || !user || !pass) {
      this.logger.warn(
        `SMTP nao configurado. Codigo de desenvolvimento para ${input.email}: ${input.code}`,
      );
      return {
        delivered: false,
        mode: 'development-log' as const,
        developmentCode: input.code,
      };
    }

    const port = Number(this.configService.get<string>('SMTP_PORT') ?? 587);
    const secure = this.configService.get<string>('SMTP_SECURE') === 'true';
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });

    await transporter.sendMail({
      from,
      to: input.email,
      subject: 'Codigo de acesso ao sistema de acionamentos',
      text: [
        `Seu codigo de acesso e ${input.code}.`,
        `Ele expira em ${input.expiresInMinutes} minutos.`,
        'Se voce nao solicitou este acesso, ignore esta mensagem.',
      ].join('\n'),
      html: `
        <p>Seu codigo de acesso e <strong>${input.code}</strong>.</p>
        <p>Ele expira em ${input.expiresInMinutes} minutos.</p>
        <p>Se voce nao solicitou este acesso, ignore esta mensagem.</p>
      `,
    });

    return { delivered: true, mode: 'smtp' as const };
  }
}
