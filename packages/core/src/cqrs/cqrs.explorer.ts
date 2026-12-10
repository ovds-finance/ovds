import { Injectable, OnModuleInit } from '@nestjs/common';
import { DiscoveryService, Reflector } from '@nestjs/core';
import { CommandBus } from './command.bus';
import { QueryBus } from './query.bus';
import { COMMAND_HANDLER_METADATA, QUERY_HANDLER_METADATA } from './decorators';

/**
 * Walks the DI container at boot and registers every
 * @CommandHandler / @QueryHandler provider with the buses.
 */
@Injectable()
export class CqrsExplorer implements OnModuleInit {
  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly reflector: Reflector,
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.explore();
  }

  async explore(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const providers = (this.discoveryService as any).getProviders?.() ?? [];
    this.exploreProviders(providers);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private exploreProviders(providers: any[]): void {
    for (const wrapper of providers) {
      const { instance } = wrapper;
      if (!instance || typeof instance !== 'object') continue;

      const commandType = this.reflector.get(COMMAND_HANDLER_METADATA, instance.constructor);
      if (commandType) {
        this.commandBus.register({
          commandType,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          execute: (instance as any).execute.bind(instance),
        });
      }

      const queryType = this.reflector.get(QUERY_HANDLER_METADATA, instance.constructor);
      if (queryType) {
        this.queryBus.register({
          queryType,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          execute: (instance as any).execute.bind(instance),
        });
      }
    }
  }
}
