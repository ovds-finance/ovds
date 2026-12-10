import { Global, Module } from '@nestjs/common';
import { DiscoveryModule, Reflector } from '@nestjs/core';
import { EventBus } from '../events/event.bus';
import { CommandBus } from './command.bus';
import { QueryBus } from './query.bus';
import { CqrsExplorer } from './cqrs.explorer';

export const COMMAND_BUS_TOKEN = 'COMMAND_BUS';
export const QUERY_BUS_TOKEN = 'QUERY_BUS';

@Global()
@Module({})
export class CqrsModule {
  static forRoot() {
    // EventBus is a private-constructor singleton consumed through
    // `EventBus.getInstance()` everywhere else in the workspace, so it is not a
    // DI provider and cannot appear in an `inject` array.
    const commandBusProvider = {
      provide: COMMAND_BUS_TOKEN,
      useFactory: () => new CommandBus(EventBus.getInstance()),
    };
    const queryBusProvider = {
      provide: QUERY_BUS_TOKEN,
      useFactory: () => new QueryBus(EventBus.getInstance()),
    };

    return {
      module: CqrsModule,
      // CqrsExplorer walks the DI container through DiscoveryService.
      imports: [DiscoveryModule],
      providers: [
        // CqrsExplorer reads handler metadata through Reflector. It is normally
        // supplied by Nest's internal core module, but CqrsModule is declared
        // `@Global()`, so the token is not inherited through the module graph
        // here — provide it locally (Reflector holds no per-instance state).
        Reflector,
        commandBusProvider,
        queryBusProvider,
        { provide: CommandBus, useExisting: COMMAND_BUS_TOKEN },
        { provide: QueryBus, useExisting: QUERY_BUS_TOKEN },
        CqrsExplorer,
      ],
      exports: [COMMAND_BUS_TOKEN, QUERY_BUS_TOKEN, CommandBus, QueryBus],
    };
  }

  static getCommandBusToken(): string {
    return COMMAND_BUS_TOKEN;
  }

  static getQueryBusToken(): string {
    return QUERY_BUS_TOKEN;
  }
}
