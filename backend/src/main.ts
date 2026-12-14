import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { configureApp } from './configure-app';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app, process.env.VERCEL === '1' ? 'api' : '');
  await app.listen(app.get(ConfigService).getOrThrow<number>('PORT'));
}
void bootstrap();
