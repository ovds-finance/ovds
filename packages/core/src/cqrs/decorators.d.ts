import type { Command } from './command.interface';
import type { Query } from './query.interface';
export declare const COMMAND_HANDLER_METADATA = "command_handler";
export declare const QUERY_HANDLER_METADATA = "query_handler";
export interface CommandHandler<C extends Command = Command> {
    readonly commandType: string;
    execute(command: C): Promise<void>;
}
export declare const CommandHandler: (commandTypeOrCtor: any) => import("@nestjs/common", { with: { "resolution-mode": "import" } }).CustomDecorator<string>;
export interface QueryHandler<Q extends Query = Query, R = unknown> {
    readonly queryType: string;
    execute(query: Q): Promise<R>;
}
export declare const QueryHandler: (queryTypeOrCtor: any) => import("@nestjs/common", { with: { "resolution-mode": "import" } }).CustomDecorator<string>;
