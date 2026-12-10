export declare const COMMAND_HANDLER_METADATA = "command_handler";
export declare const QUERY_HANDLER_METADATA = "query_handler";
/** Class decorator marking a provider as the handler for a command type. */
export declare const CommandHandler: (commandTypeOrCtor: unknown) => import("@nestjs/common").CustomDecorator<string>;
/** Class decorator marking a provider as the handler for a query type. */
export declare const QueryHandler: (queryTypeOrCtor: unknown) => import("@nestjs/common").CustomDecorator<string>;
