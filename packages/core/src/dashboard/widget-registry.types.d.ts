export interface WidgetDefinition {
    id: string;
    type: string;
    title: string;
    category: string;
    requiredPermissions: string[];
    requiredModules: string[];
    size: 'sm' | 'md' | 'lg' | 'xl';
    defaultPosition: {
        col: number;
        row: number;
        width: number;
        height: number;
    };
    description: string;
}
export interface WidgetConfig {
    id: string;
    widgetType: string;
    title: string;
    settings: {
        gridColumn: number;
        gridRow: number;
        width: number;
        height: number;
        [key: string]: unknown;
    };
    sortOrder: number;
    isVisible: boolean;
}
export interface DashboardConfig {
    id: string;
    name: string;
    description?: string;
    isDefault: boolean;
    sortOrder: number;
    isPersonal: boolean;
    widgets: WidgetConfig[];
}
export interface DashboardSummary {
    id: string;
    name: string;
    description: string | null;
    isDefault: boolean;
    sortOrder: number;
    widgetCount: number;
    isPersonal: boolean;
}
export type WidgetSize = 'sm' | 'md' | 'lg' | 'xl';
export declare const WIDGET_SIZE_COLUMNS: Record<WidgetSize, number>;
export declare const GRID_COLUMNS = 12;
