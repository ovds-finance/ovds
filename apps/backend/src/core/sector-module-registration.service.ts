import { Injectable, OnModuleInit } from '@nestjs/common';

import { ModuleBootstrap } from '@ovds/core';
import { createSectorModules } from '@ovds/core';

@Injectable()
export class SectorModuleRegistrationService implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    const sectorModules = createSectorModules();

    for (const sectorModule of sectorModules) {
      ModuleBootstrap.getInstance().registerModule(
        sectorModule.info.name,
        () => sectorModule,
        true,
      );
    }
  }
}