import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { UPLOAD_ROOT } from './common/upload/cover-upload';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // отбрасывает лишние поля
      forbidNonWhitelisted: true, // а лишние поля — это 400
      transform: true, // приводит типы (query/params → number)
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors();

  // Загруженные обложки отдаются как статика: GET /uploads/covers/<file>
  app.useStaticAssets(UPLOAD_ROOT, { prefix: '/uploads' });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Mini Blog API')
    .setDescription('Статьи, комментарии и обложки. Авторизация: Bearer JWT.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig), {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API:     http://localhost:${port}`);
  console.log(`Swagger: http://localhost:${port}/api/docs`);
}
bootstrap();
