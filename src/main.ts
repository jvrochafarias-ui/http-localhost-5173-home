import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { join } from 'path';
import { existsSync } from 'fs';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          connectSrc: [
            "'self'",
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:4173',
            'http://127.0.0.1:4173',
            'ws://localhost:4173',
            'ws://127.0.0.1:4173',
          ],
        },
      },
    }),
  );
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

  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port);
  Logger.log(`Servidor iniciado em http://localhost:${port}`, 'Bootstrap');
}

void bootstrap();
