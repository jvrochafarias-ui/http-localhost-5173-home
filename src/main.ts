import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { join } from 'path';
import { existsSync } from 'fs';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.use(helmet());
  app.enableCors();

  const frontendIndex = join(process.cwd(), 'frontend', 'dist', 'index.html');
  if (existsSync(frontendIndex)) {
    app.use((request: Request, response: Response, next: NextFunction) => {
      const wantsHtml =
        request.method === 'GET' &&
        !request.path.startsWith('/api') &&
        !request.path.startsWith('/docs') &&
        !request.path.includes('.') &&
        request.accepts('html');

      if (wantsHtml) {
        return response.sendFile(frontendIndex);
      }

      return next();
    });
  }

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Acionamento de Patios API')
    .setDescription('API corporativa para acionamentos auditaveis de patios.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000);
}

void bootstrap();
