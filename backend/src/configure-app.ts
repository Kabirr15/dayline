import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';

export function configureApp(app: INestApplication, prefix = '') {
  const basePath = prefix ? `/${prefix}` : '';
  if (prefix) app.setGlobalPrefix(prefix);
  app.enableCors({
    credentials: true,
    origin: app.get(ConfigService).getOrThrow<string[]>('CORS_ORIGINS'),
  });
  app.use(
    ['auth', 'tasks', 'workspaces'].map((route) => `${basePath}/${route}`),
    (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
  );
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  const swagger = new DocumentBuilder()
    .setTitle('Task Manager API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(`${basePath}/docs`, app, () =>
    SwaggerModule.createDocument(app, swagger),
  );
}
