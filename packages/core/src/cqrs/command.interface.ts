export interface Command<T = unknown> {
  readonly type: string;
  readonly payload: T;
  readonly metadata?: CommandMetadata;
}

export interface CommandMetadata {
  readonly correlationId?: string;
  readonly causationId?: string;
  readonly timestamp?: Date;
  readonly userId?: string;
  readonly tenantId?: string;
}

export interface CommandHandler<C extends Command = Command> {
  readonly commandType: string;
  execute(command: C): Promise<void>;
}

export type CommandHandlerType = CommandHandler;

export interface ICommandBus {
  dispatch<C extends Command>(command: C): Promise<void>;
  register<C extends Command>(handler: CommandHandler<C>): void;
}

export abstract class BaseCommand<T = unknown> implements Command<T> {
  constructor(
    public readonly type: string,
    public readonly payload: T,
    public readonly metadata?: CommandMetadata,
  ) {}
}
