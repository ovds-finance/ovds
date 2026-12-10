import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { PrecisionValidationFilter } from './common/filters/precision-validation.filter';

async function bootstrapSovereignVatSystem() {
  const logger = new Logger('OVDS_BOOTSTRAP_CORE');
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: (process.env.ALLOWED_DOMAINS || 'https://ovds.io').split(','),
      credentials: true,
    },
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  app.useGlobalFilters(new PrecisionValidationFilter());
  app.setGlobalPrefix('api');

  const runtimePort = process.env.PORT || 4000;
  await app.listen(runtimePort);

  logger.log(`====================================================================`);
  logger.log(`ONLINE VAT DECLARATION SYSTEM (OVDS) KERNEL SUCCESSFULLY INITIALIZED`);
  logger.log(`Active Execution Port Node Scope: http://localhost:${runtimePort}/api/v1`);
  logger.log(`====================================================================`);
}

bootstrapSovereignVatSystem();