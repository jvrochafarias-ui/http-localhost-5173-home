import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Prisma } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    try {
      await this.$connect();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientInitializationError &&
        error.errorCode === 'P1001'
      ) {
        throw new Error(
          [
            'Nao foi possivel conectar ao PostgreSQL/Supabase.',
            'Verifique a variavel DATABASE_URL no .env.',
            'Para desenvolvimento local em redes IPv4, use a connection string do Supabase Session Pooler.',
            'Se a senha tiver caracteres especiais, use URL encoding. Exemplo: @ vira %40.',
            `Detalhe original: ${error.message}`,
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
