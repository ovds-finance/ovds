import { WidgetDefinition } from './widget-registry.types';
export declare const WIDGET_REGISTRY: WidgetDefinition[];
export declare function getWidgetById(id: string): WidgetDefinition | undefined;
export declare function getWidgetsByCategory(category: string): WidgetDefinition[];
export declare function getCategories(): string[];
export declare function getWidgetsForRole(role: string, enabledModules: Set<string>): WidgetDefinition[];
