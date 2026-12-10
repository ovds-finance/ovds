import { SetMetadata } from '@nestjs/common';

export const REQUIRED_MODULE_KEY = 'required_module';

/**
 * Marks a handler/controller as requiring one (or more) system modules
 * to be enabled for the active company. Enforced by ModuleGuard.
 *
 * Usage:
 *   @Controller('inventory')
 *   @UseGuards(JwtAuthGuard, ModuleGuard)
 *   @RequireModule('items')
 *   export class InventoryController { ... }
 */
export const RequireModule = (alias: string | string[]) =>
  SetMetadata(REQUIRED_MODULE_KEY, alias);
