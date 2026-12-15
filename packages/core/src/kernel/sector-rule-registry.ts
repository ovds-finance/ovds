import { SectorModuleApp } from './sector-plugin';
import type { SectorDescriptor } from './sector-plugin';

/**
 * SectorRuleRegistry — populated by sector ModuleApps during register().
 * Backend consumers (e.g. LedgerObserverService) resolve the active sector
 * for a company and apply its posting rules.
 */
export class SectorRuleRegistry {
  private readonly descriptors = new Map<string, SectorDescriptor>();

  register(descriptor: SectorDescriptor): void {
    this.descriptors.set(descriptor.sector, descriptor);
  }

  get(sector: string): SectorDescriptor | undefined {
    return this.descriptors.get(sector);
  }

  has(sector: string): boolean {
    return this.descriptors.has(sector);
  }

  getAll(): SectorDescriptor[] {
    return Array.from(this.descriptors.values());
  }

  /** Called by SectorModuleApp.register() to auto-register its descriptor. */
  static autoRegister(module: SectorModuleApp): void {
    const registry = SectorRuleRegistry.getInstance();
    registry.register(module.descriptor());
  }

  private static instance: SectorRuleRegistry;
  static getInstance(): SectorRuleRegistry {
    if (!SectorRuleRegistry.instance) {
      SectorRuleRegistry.instance = new SectorRuleRegistry();
    }
    return SectorRuleRegistry.instance;
  }
}
