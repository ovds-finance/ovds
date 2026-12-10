import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';

export interface M2mPrincipal {
  clientId: string;
  scopes: string[];
  /** Tenant the machine key is scoped to (populated by the auth guard). */
  tenantId?: string;
}

@Injectable()
export class M2mApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'];
    if (!apiKey) throw new UnauthorizedException('M2M API key required');
    return true;
  }
}

export function createM2mAuthModule(
  _options?: { prismaToken?: string | symbol },
// eslint-disable-next-line @typescript-eslint/no-explicit-any
): { module: any } {
  return {
    module: class M2mAuthModule {},
  };
}
