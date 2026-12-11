import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module';
import { CorsService } from './common/cors.service';

async function bootstrapSovereignVatSystem() {
  const logger = new Logger('OVDS_BOOTSTRAP_CORE');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.disable('x-powered-by');

  const trustProxy = process.env['TRUST_PROXY'];
  if (trustProxy !== undefined && trustProxy !== '') {
    app.set('trust proxy', /^\d+$/.test(trustProxy) ? parseInt(trustProxy, 10) : trustProxy === 'true');
  }

  const corsService = app.get(CorsService);
  app.enableCors(corsService.getCorsConfig());

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  // Global filters are registered via APP_FILTER in AppModule so they
  // participate in NestJS dependency injection.  Do NOT add useGlobalFilters
  // here — it creates a second filter chain outside DI that cannot inject
  // services and can fire in place of the DI-managed HttpExceptionFilter,
  // potentially leaking raw stack traces on unhandled errors.

  app.setGlobalPrefix('api');

  const runtimePort = process.env.PORT || 3000;
  await app.listen(runtimePort);

  logger.log(`====================================================================`);
  logger.log(`ONLINE VAT DECLARATION SYSTEM (OVDS) KERNEL SUCCESSFULLY INITIALIZED`);
  logger.log(`Active Execution Port Node Scope: http://localhost:${runtimePort}/api/v1`);
  logger.log(`====================================================================`);
}

bootstrapSovereignVatSystem();
