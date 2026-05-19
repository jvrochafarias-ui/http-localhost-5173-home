import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';
//import { Prisma, PrismaClientInitializationError} from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    const shouldConnectOnStartup =
      process.env.PRISMA_CONNECT_ON_STARTUP === 'true' ||
      process.env.NODE_ENV === 'production';

    if (!shouldConnectOnStartup) {
      this.logger.warn(
        'Conexao inicial com Prisma ignorada em desenvolvimento. O banco sera conectado sob demanda.',
      );
      return;
    }

    try {
      await this.$connect();
    } catch (error: unknown) {
      const prismaInitError = error as Partial<
        Prisma.PrismaClientInitializationError & { errorCode?: unknown }
      >;

      if (prismaInitError?.errorCode === 'P1001') {
        throw new Error(
          [
            'Nao foi possivel conectar ao PostgreSQL/Supabase.',
            'Verifique a variavel DATABASE_URL no .env.',
            'Para desenvolvimento local em redes IPv4, use a connection string do Supabase Session Pooler.',
            'Se a senha tiver caracteres especiais, use URL encoding. Exemplo: @ vira %40.',
            `Detalhe original: ${prismaInitError?.message ?? 'Erro desconhecido'}`,
          ].join(' '),
        );
      }

      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
