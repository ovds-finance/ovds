import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LicenseCryptoService } from './license-crypto.service';
export declare const SECTORS_KEY = "requiredSectors";
export declare const FEATURES_KEY = "requiredFeatures";
export declare function RequireSectors(...sectors: string[]): (target: object, propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => PropertyDescriptor | undefined;
export declare function RequireFeatures(...features: string[]): (target: object, propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => PropertyDescriptor | undefined;
export declare class LicenseAndSectorGuard implements CanActivate {
    private readonly licenseCrypto;
    private readonly reflector;
    constructor(licenseCrypto: LicenseCryptoService, reflector: Reflector);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
//# sourceMappingURL=license-sector.guard.d.ts.map