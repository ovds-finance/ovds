import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { SvcCoreLedgerModule } from './app.module';
import { ProblemDetailsFilter } from './common/problem-details.filter';

async function bootstrap(): Promise<void> {
  const logger = new Logger('svc-core-ledger');
  const app = await NestFactory.create<NestExpressApplication>(SvcCoreLedgerModule);

  app.disable('x-powered-by');
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ProblemDetailsFilter());

  const port = Number(process.env.SVC_LEDGER_PORT ?? process.env.PORT ?? 3011);
  await app.listen(port);
  logger.log(`svc-core-ledger listening on http://localhost:${port}/api/v1`);
}

bootstrap();
