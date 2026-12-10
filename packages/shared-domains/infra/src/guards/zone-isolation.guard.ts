import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export enum NetworkZone {
  PUBLIC   = 'PUBLIC',
  INTERNAL = 'INTERNAL',
  M2M      = 'M2M',
  MOR      = 'MOR',
  OVDS     = 'OVDS',
}

const ZONE_KEY = 'network_zones';

export const Zone = (...zones: NetworkZone[]) => SetMetadata(ZONE_KEY, zones);

@Injectable()
export class ZoneIsolationGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const zones = this.reflector.getAllAndOverride<NetworkZone[]>(ZONE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!zones || zones.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const zone = (request.headers['x-network-zone'] as NetworkZone) ?? NetworkZone.PUBLIC;

    if (!zones.includes(zone)) {
      throw new ForbiddenException(`Access from zone '${zone}' is not permitted.`);
    }
    return true;
  }
}
