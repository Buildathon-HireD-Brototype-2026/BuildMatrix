import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './shared/filters/http-exception.filter';
import { TransformInterceptor } from './shared/interceptors/transform.interceptor';
import { runMigration } from './shared/database/migrate';

import { appConfig } from './config';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  // Run Database Schema Migrations on Startup
  await runMigration();

  const app = await NestFactory.create(AppModule);
  const config = appConfig();

  // Global API Prefix
  app.setGlobalPrefix(config.apiPrefix);

  // Cookie Parser Middleware
  app.use(cookieParser());

  // CORS enablement with credentials support
  app.enableCors({
    origin: config.cors.origin,
    credentials: config.cors.credentials,
  });

  // Global DTO Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Global Exception Filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global Response Envelope Interceptor
  app.useGlobalInterceptors(new TransformInterceptor());

  // OpenAPI Swagger Setup
  const swaggerConfig = new DocumentBuilder()
    .setTitle(config.swagger.title)
    .setDescription(config.swagger.description)
    .setVersion(config.swagger.version)
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'Authorization',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(config.swagger.path, app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = config.port;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 HireD Backend NestJS API Server running on http://localhost:${port}/${config.apiPrefix} (listening on 0.0.0.0)`);
  console.log(`📚 Interactive Swagger API Documentation running on http://localhost:${port}/${config.swagger.path}`);
}

bootstrap();
