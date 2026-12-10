import { Command, CommandHandler, ICommandBus } from './command.interface';
import { EventBus } from '../events/event.bus';
export declare class CommandBus implements ICommandBus {
    private readonly handlers;
    private readonly eventBus;
    constructor(eventBus?: EventBus);
    register<C extends Command>(handler: CommandHandler<C>): void;
    dispatch<C extends Command>(command: C): Promise<void>;
    private enrichCommand;
    getRegisteredCommands(): string[];
    hasHandler(commandType: string): boolean;
}
export declare const commandBus: CommandBus;
