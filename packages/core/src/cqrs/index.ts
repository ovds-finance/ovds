export * from './command.bus';
export * from './query.bus';
export * from './cqrs.module';
export * from './cqrs.explorer';
export * from './command.interface';
export * from './query.interface';
// decorators exports CommandHandler and QueryHandler — re-export manually
// to avoid colliding with the interfaces of the same name in command/query.interface
export {
  COMMAND_HANDLER_METADATA,
  QUERY_HANDLER_METADATA,
  CommandHandler as CommandHandlerDecorator,
  QueryHandler as QueryHandlerDecorator,
} from './decorators';
