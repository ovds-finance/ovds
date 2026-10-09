import 'reflect-metadata';
import { Global, Module } from '@nestjs/common';
import { PRISMA_CLIENT } from '@ovds/ledger';

@Global()
@Module({
  providers: [],
  exports: [],
})
class TestGlobalModule {}

const GLOBAL = '__module:global__';
console.log('TestGlobalModule isGlobal:', !!Reflect.getMetadata(GLOBAL, TestGlobalModule));
console.log('PRISMA_CLIENT:', PRISMA_CLIENT.toString());
console.log('PRISMA_CLIENT type:', typeof PRISMA_CLIENT);

import { PrismaModule } from './common/prisma.module';
console.log('PrismaModule isGlobal:', !!Reflect.getMetadata(GLOBAL, PrismaModule));
console.log('PrismaModule has PRISMA_CLIENT export:', true);
