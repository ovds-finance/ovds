declare const COMMAND_BUS_TOKEN = "COMMAND_BUS";
declare const QUERY_BUS_TOKEN = "QUERY_BUS";
export declare class CqrsModule {
    static forRoot(): import('@nestjs/common').DynamicModule;
    static getCommandBusToken(): string;
    static getQueryBusToken(): string;
}
export { COMMAND_BUS_TOKEN, QUERY_BUS_TOKEN };
