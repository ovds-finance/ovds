import { forwardRef, Module } from '@nestjs/common';
import { SectorRuleRegistry } from '@ovds/core';

import { AuthModule } from '../auth/auth.module';
import { CommonModule } from '../common/common.module';
import { CrmModule } from '../crm/crm.module';
import { OrpcModule } from '../orpc/orpc.module';
import { SettingsModule } from '../settings/settings.module';

import { DynamicFormEngineService } from './dynamic-form-engine.service';
import { DynamicNavigationService } from './dynamic-navigation.service';
import { ExchangeTransformerService } from './exchange-transformer.service';
import { AirGappedLicenseService } from './licensing/air-gapped-license.service';
import { ModuleActivationService } from './module-activation.service';
import { ModuleBootstrapService } from './module-bootstrap.service';
import { NavigationController } from './navigation.controller';
import { SectorController } from './navigation.controller';
import { PipelineInterceptorService } from './pipeline-interceptor.service';
import { SectorConfigurationService } from './sector-configuration.service';
import { SectorModuleRegistrationService } from './sector-module-registration.service';

@Module({
  imports: [CommonModule, AuthModule, forwardRef(() => SettingsModule), OrpcModule, CrmModule],
  controllers: [NavigationController, SectorController],
  providers: [
    ExchangeTransformerService,
    ModuleBootstrapService,
    ModuleActivationService,
    PipelineInterceptorService,
    AirGappedLicenseService,
    SectorConfigurationService,
    // Singleton registry: LedgerObserverService reads SectorRuleRegistry.getInstance()
    // directly, so DI must hand out that same instance, not a fresh one.
    { provide: SectorRuleRegistry, useFactory: () => SectorRuleRegistry.getInstance() },
    SectorModuleRegistrationService,
    DynamicFormEngineService,
    DynamicNavigationService,
  ],
  exports: [
    CommonModule,
    AuthModule,
    SettingsModule,
    OrpcModule,
    CrmModule,
    ExchangeTransformerService,
    ModuleBootstrapService,
    ModuleActivationService,
    PipelineInterceptorService,
    AirGappedLicenseService,
    SectorConfigurationService,
    SectorRuleRegistry,
    SectorModuleRegistrationService,
    DynamicFormEngineService,
    DynamicNavigationService,
  ],
})
export class CoreModule {}
