import { SetMetadata } from '@nestjs/common';

export const COMMAND_HANDLER_METADATA = 'command_handler';
export const QUERY_HANDLER_METADATA = 'query_handler';

/** Class decorator marking a provider as the handler for a command type. */
export const CommandHandler = (commandTypeOrCtor: unknown) =>
  SetMetadata(COMMAND_HANDLER_METADATA, commandTypeOrCtor);

/** Class decorator marking a provider as the handler for a query type. */
export const QueryHandler = (queryTypeOrCtor: unknown) =>
  SetMetadata(QUERY_HANDLER_METADATA, queryTypeOrCtor);
