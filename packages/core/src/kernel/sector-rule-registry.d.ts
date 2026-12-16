import { SectorModuleApp } from './sector-plugin';
import type { SectorDescriptor } from './sector-plugin';
/**
 * SectorRuleRegistry — populated by sector ModuleApps during register().
 * Backend consumers (e.g. LedgerObserverService) resolve the active sector
 * for a company and apply its posting rules.
 */
export declare class SectorRuleRegistry {
    private readonly descriptors;
    register(descriptor: SectorDescriptor): void;
    get(sector: string): SectorDescriptor | undefined;
    has(sector: string): boolean;
    getAll(): SectorDescriptor[];
    /** Called by SectorModuleApp.register() to auto-register its descriptor. */
    static autoRegister(module: SectorModuleApp): void;
    private static instance;
    static getInstance(): SectorRuleRegistry;
}
//# sourceMappingURL=sector-rule-registry.d.ts.map