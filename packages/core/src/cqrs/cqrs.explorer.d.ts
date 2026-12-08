import { OnModuleInit } from '@nestjs/common';
import { DiscoveryService, Reflector } from '@nestjs/core';
import { CommandBus } from './command.bus';
import { QueryBus } from './query.bus';
export declare class CqrsExplorer implements OnModuleInit {
    private readonly discoveryService;
    private readonly reflector;
    private readonly commandBus;
    private readonly queryBus;
    constructor(discoveryService: DiscoveryService, reflector: Reflector, commandBus: CommandBus, queryBus: QueryBus);
    onModuleInit(): Promise<void>;
    private explore;
    private exploreProviders;
}
