export interface Query<T = unknown, R = unknown> {
    readonly type: string;
    readonly payload: T;
    readonly metadata?: QueryMetadata;
}
export interface QueryMetadata {
    readonly correlationId?: string;
    readonly userId?: string;
    readonly tenantId?: string;
    readonly timestamp?: Date;
}
export interface QueryHandler<Q extends Query = Query, R = unknown> {
    readonly queryType: string;
    execute(query: Q): Promise<R>;
}
export type QueryHandlerType = QueryHandler;
export interface IQueryBus {
    dispatch<Q extends Query, R>(query: Q): Promise<R>;
    register<Q extends Query, R>(handler: QueryHandler<Q, R>): void;
}
export declare abstract class BaseQuery<T = unknown, R = unknown> implements Query<T, R> {
    readonly type: string;
    readonly payload: T;
    readonly metadata?: QueryMetadata | undefined;
    constructor(type: string, payload: T, metadata?: QueryMetadata | undefined);
}
