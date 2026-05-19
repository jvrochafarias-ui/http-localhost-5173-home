import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { AppController } from './app.controller';
import { PrismaModule } from './infra/database/prisma.module';
import { SupabaseModule } from './infra/supabase/supabase.module';
import { AcionamentosModule } from './modules/acionamentos/acionamentos.module';
import { AuthModule } from './modules/auth/auth.module';
import { CadastrosModule } from './modules/cadastros/cadastros.module';
import { GeocodingModule } from './modules/geocoding/geocoding.module';
import { OcorrenciasModule } from './modules/ocorrencias/ocorrencias.module';
import { RelatoriosModule } from './modules/relatorios/relatorios.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'frontend', 'dist'),
      exclude: ['/api*', '/docs*'],
    }),
    PrismaModule,
    SupabaseModule,
    AuthModule,
    CadastrosModule,
    GeocodingModule,
    OcorrenciasModule,
    AcionamentosModule,
    RelatoriosModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
