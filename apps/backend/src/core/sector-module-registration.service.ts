import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { EventBus, ModuleBootstrap } from '@ovds/core';
import { createSectorModules } from '@ovds/core/kernel/sectors';

@Injectable()
export class SectorModuleRegistrationService implements OnModuleInit {
  private readonly logger = new Logger(SectorModuleRegistrationService.name);

  async onModuleInit(): Promise<void> {
    const sectorModules = createSectorModules();

    for (const sectorModule of sectorModules) {
      ModuleBootstrap.getInstance().registerModule(
        sectorModule.info.name,
        () => sectorModule,
        true,
      );
      // registerModule only stores the factory — sector register() is what
      // populates SectorRuleRegistry, and ModuleBootstrap.bootstrap() skips
      // register() unless an eventBus is passed (backend never passes one).
      // Call it explicitly so LedgerObserverService can resolve descriptors.
      await sectorModule.register(EventBus.getInstance());
    }

    this.logger.log(`Registered ${sectorModules.length} sector modules`);
  }
}
