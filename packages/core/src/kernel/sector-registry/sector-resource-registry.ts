import { SectorModuleApp } from '../sector-plugin';

export interface SectorResource {
  sector: string;
  routes: SectorRoute[];
  menus: SectorMenuItem[];
  permissions: SectorPermission[];
  settings: SectorSetting[];
  components: Record<string, string>; // componentName -> import path
}

export interface SectorRoute {
  path: string;
  component: string;
  permissions?: string[];
  meta?: {
    layoutMode?: 'inline' | 'wizard' | 'slider' | 'modal';
    title?: string;
    icon?: string;
  };
}

export interface SectorMenuItem {
  key: string;
  label: string;
  icon: string;
  order: number;
  group: string;
  path?: string;
  children?: SectorMenuItem[];
  requiredPermissions?: string[];
}

export interface SectorPermission {
  key: string;
  label: string;
  description: string;
  roles: string[];
}

export interface SectorSetting {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select' | 'json';
  defaultValue: unknown;
  group: string;
  options?: { label: string; value: string }[];
}

export class SectorResourceRegistry {
  private static instance: SectorResourceRegistry;
  private resources: Map<string, SectorResource> = new Map();
  private sectorModules: Map<string, SectorModuleApp> = new Map();

  static getInstance(): SectorResourceRegistry {
    if (!SectorResourceRegistry.instance) {
      SectorResourceRegistry.instance = new SectorResourceRegistry();
    }
    return SectorResourceRegistry.instance;
  }

  registerSector(module: SectorModuleApp): void {
    this.sectorModules.set(module.sector, module);

    // Extract frontend resources from module
    const resource: SectorResource = {
      sector: module.sector,
      routes: this.extractRoutes(module),
      menus: this.extractMenus(module),
      permissions: this.extractPermissions(module),
      settings: this.extractSettings(module),
      components: this.extractComponents(module),
    };

    this.resources.set(module.sector, resource);
  }

  private extractRoutes(module: SectorModuleApp): SectorRoute[] {
    try {
      const routes = module.routes?.() || [];
      return routes.map(r => ({
        path: r.path,
        component: r.component,
        permissions: r.permissions,
        meta: r.meta,
      }));
    } catch {
      return [];
    }
  }

  private extractMenus(module: SectorModuleApp): SectorMenuItem[] {
    try {
      return (module.menus?.() || []).map((m) => ({
        key: m.key,
        label: m.label,
        icon: m.icon ?? '',
        order: m.order,
        group: m.group ?? '',
        path: m.path,
        children: m.children?.map((c) => ({ key: c.key, label: c.label, icon: c.icon ?? '', order: c.order, group: c.group ?? '', path: c.path, requiredPermissions: c.requiredPermissions })),
        requiredPermissions: m.requiredPermissions,
      }));
    } catch {
      return [];
    }
  }

  private extractPermissions(module: SectorModuleApp): SectorPermission[] {
    try {
      return (module.permissions?.() || []).map((p) => ({
        key: p.key,
        label: p.label,
        description: p.description,
        roles: p.roles ?? [],
      }));
    } catch {
      return [];
    }
  }

  private extractSettings(module: SectorModuleApp): SectorSetting[] {
    try {
      return (module.settings?.() || []).map((s) => ({
        key: s.key,
        label: s.label,
        type: s.type,
        defaultValue: s.defaultValue,
        group: s.group ?? '',
        options: s.options,
      }));
    } catch {
      return [];
    }
  }
  private extractComponents(_module: SectorModuleApp): Record<string, string> {
    const components: Record<string, string> = {};

    // These would be dynamically discovered in a real implementation
    // For now, we define the mapping convention
    return components;
  }

  getSectorResource(sector: string): SectorResource | undefined {
    return this.resources.get(sector);
  }

  getAllResources(): SectorResource[] {
    return Array.from(this.resources.values());
  }

  getSectorModule(sector: string): SectorModuleApp | undefined {
    return this.sectorModules.get(sector);
  }

  getEnabledSectors(): string[] {
    return Array.from(this.resources.keys());
  }

  // Frontend component import path resolver
  resolveComponentPath(sector: string, componentName: string): string | null {
    const resource = this.resources.get(sector);
    if (!resource) return null;

    const importPath = resource.components[componentName];
    if (importPath) return importPath;

    // Convention-based resolution
    return `@ovds/modules/${sector}/pages/${componentName}`;
  }

  // Generate routes for React Router
  generateRoutes(): SectorRoute[] {
    const allRoutes: SectorRoute[] = [];
    for (const resource of this.resources.values()) {
      allRoutes.push(...resource.routes);
    }
    return allRoutes;
  }

  // Generate menu tree for sidebar
  generateMenuTree(): SectorMenuItem[] {
    const allMenus: SectorMenuItem[] = [];
    for (const resource of this.resources.values()) {
      allMenus.push(...resource.menus);
    }
    return allMenus.sort((a, b) => a.order - b.order);
  }

  // Clear all (for testing)
  clear(): void {
    this.resources.clear();
    this.sectorModules.clear();
  }
}