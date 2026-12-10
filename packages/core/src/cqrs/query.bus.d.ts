import { Query, QueryHandler, IQueryBus } from './query.interface';
import { EventBus } from '../events/event.bus';
export declare class QueryBus implements IQueryBus {
    private readonly handlers;
    private readonly eventBus;
    constructor(eventBus?: EventBus);
    register<Q extends Query, R>(handler: QueryHandler<Q, R>): void;
    dispatch<Q extends Query, R>(query: Q): Promise<R>;
    private enrichQuery;
    getRegisteredQueries(): string[];
    hasHandler(queryType: string): boolean;
}
export declare const queryBus: QueryBus;
