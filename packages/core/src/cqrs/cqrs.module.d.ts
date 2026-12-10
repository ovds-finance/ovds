import { DiscoveryModule, Reflector } from '@nestjs/core';
import { CommandBus } from './command.bus';
import { QueryBus } from './query.bus';
import { CqrsExplorer } from './cqrs.explorer';
export declare const COMMAND_BUS_TOKEN = "COMMAND_BUS";
export declare const QUERY_BUS_TOKEN = "QUERY_BUS";
export declare class CqrsModule {
    static forRoot(): {
        module: typeof CqrsModule;
        imports: (typeof DiscoveryModule)[];
        providers: (typeof CqrsExplorer | {
            provide: string;
            useFactory: () => CommandBus;
        } | {
            provide: string;
            useFactory: () => QueryBus;
        } | typeof Reflector | {
            provide: typeof CommandBus;
            useExisting: string;
        } | {
            provide: typeof QueryBus;
            useExisting: string;
        })[];
        exports: (string | typeof CommandBus | typeof QueryBus)[];
    };
    static getCommandBusToken(): string;
    static getQueryBusToken(): string;
}
