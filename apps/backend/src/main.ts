import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
// compression must be the first middleware applied — AGENTS.md §1 middleware order.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const compression = require('compression');

import { AppModule } from './app.module';
import { CorsService } from './common/cors.service';

async function bootstrapSovereignVatSystem() {
  const logger = new Logger('OVDS_BOOTSTRAP_CORE');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.disable('x-powered-by');

  // Middleware order per AGENTS.md §1:
  // compression → CookieParserMiddleware → SecurityHeadersMiddleware →
  // SanitizeInputMiddleware → TenantSubdomainMiddleware → CsrfProtectionMiddleware
  // The remaining five are applied via AppModule.configure(); compression must
  // precede them all and is registered directly on the Express instance.
  app.use(compression());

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
  // Production binds loopback only (Plesk Nginx is the sole ingress);
  // HOST overrides, non-production keeps all-interfaces for emulator/LAN dev.
  const runtimeHost = process.env.HOST ?? (process.env.NODE_ENV === 'production' ? '127.0.0.1' : undefined);
  if (runtimeHost !== undefined) {
    await app.listen(runtimePort, runtimeHost);
  } else {
    await app.listen(runtimePort);
  }

  logger.log(`====================================================================`);
  logger.log(`ONLINE VAT DECLARATION SYSTEM (OVDS) KERNEL SUCCESSFULLY INITIALIZED`);
  logger.log(`Active Execution Port Node Scope: http://${runtimeHost ?? 'localhost'}:${runtimePort}/api`);
  logger.log(`====================================================================`);
}

bootstrapSovereignVatSystem();
