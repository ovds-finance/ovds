import { Command, CommandHandler, ICommandBus } from './command.interface';
import { EventBus } from '../events/event.bus';

export class CommandBus implements ICommandBus {
  private readonly handlers = new Map<string, CommandHandler>();
  private readonly eventBus: EventBus;

  constructor(eventBus?: EventBus) {
    this.eventBus = eventBus || EventBus.getInstance();
  }

  register<C extends Command>(handler: CommandHandler<C>): void {
    if (this.handlers.has(handler.commandType)) {
      throw new Error(`Command handler for ${handler.commandType} already registered`);
    }
    this.handlers.set(handler.commandType, handler);
  }

  async dispatch<C extends Command>(command: C): Promise<void> {
    const handler = this.handlers.get(command.type);
    if (!handler) {
      throw new Error(`No handler registered for command: ${command.type}`);
    }
    const enrichedCommand = this.enrichCommand(command);
    await handler.execute(enrichedCommand);
    await this.eventBus.dispatch({
      name: 'command.executed',
      payload: { commandType: command.type, payload: command.payload },
      source: 'command-bus',
      timestamp: new Date(),
    });
  }

  private enrichCommand<C extends Command>(command: C): C {
    if (!command.metadata) {
      return { ...command, metadata: { timestamp: new Date() } };
    }
    return command;
  }

  getRegisteredCommands(): string[] {
    return Array.from(this.handlers.keys());
  }

  hasHandler(commandType: string): boolean {
    return this.handlers.has(commandType);
  }
}

export const commandBus = new CommandBus();
