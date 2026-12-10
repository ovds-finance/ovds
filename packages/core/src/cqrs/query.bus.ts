import { Query, QueryHandler, IQueryBus } from './query.interface';
import { EventBus } from '../events/event.bus';

export class QueryBus implements IQueryBus {
  private readonly handlers = new Map<string, QueryHandler>();
  private readonly eventBus: EventBus;

  constructor(eventBus?: EventBus) {
    this.eventBus = eventBus || EventBus.getInstance();
  }

  register<Q extends Query, R>(handler: QueryHandler<Q, R>): void {
    if (this.handlers.has(handler.queryType)) {
      throw new Error(`Query handler for ${handler.queryType} already registered`);
    }
    this.handlers.set(handler.queryType, handler as QueryHandler);
  }

  async dispatch<Q extends Query, R>(query: Q): Promise<R> {
    const handler = this.handlers.get(query.type);
    if (!handler) {
      throw new Error(`No handler registered for query: ${query.type}`);
    }
    const enrichedQuery = this.enrichQuery(query);
    const result = await handler.execute(enrichedQuery);
    await this.eventBus.dispatch({
      name: 'query.executed',
      payload: { queryType: query.type, payload: query.payload },
      source: 'query-bus',
      timestamp: new Date(),
    });
    return result as R;
  }

  private enrichQuery<Q extends Query>(query: Q): Q {
    if (!query.metadata) {
      return { ...query, metadata: { timestamp: new Date() } };
    }
    return query;
  }

  getRegisteredQueries(): string[] {
    return Array.from(this.handlers.keys());
  }

  hasHandler(queryType: string): boolean {
    return this.handlers.has(queryType);
  }
}

export const queryBus = new QueryBus();
