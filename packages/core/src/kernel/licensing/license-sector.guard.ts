import { Injectable, CanActivate, ExecutionContext, ForbiddenException, UnauthorizedException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LicenseCryptoService, LicenseCertificate } from './license-crypto.service';

export const SECTORS_KEY = 'requiredSectors';
export const FEATURES_KEY = 'requiredFeatures';

export function RequireSectors(...sectors: string[]) {
  return SetMetadata(SECTORS_KEY, sectors);
}

export function RequireFeatures(...features: string[]) {
  return SetMetadata(FEATURES_KEY, features);
}

@Injectable()
export class LicenseAndSectorGuard implements CanActivate {
  constructor(
    private readonly licenseCrypto: LicenseCryptoService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Get license from header or request
    const licenseHeader = request.headers['x-ovds-license'] || request.headers['authorization']?.replace('Bearer ', '');
    
    if (!licenseHeader) {
      throw new UnauthorizedException('License required');
    }

    let license: LicenseCertificate;
    try {
      license = this.licenseCrypto.parseLicense(licenseHeader);
    } catch {
      throw new UnauthorizedException('Invalid license format');
    }

    // Validate license
    const validation = this.licenseCrypto.isLicenseValid(license);
    if (!validation.valid) {
      throw new ForbiddenException(validation.reason);
    }

    // Check required sectors
    const requiredSectors = this.reflector.getAllAndOverride<string[]>(SECTORS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredSectors?.length) {
      for (const sector of requiredSectors) {
        if (!this.licenseCrypto.hasSectorAccess(license, sector)) {
          throw new ForbiddenException(`License does not include sector: ${sector}`);
        }
      }
    }

    // Check required features
    const requiredFeatures = this.reflector.getAllAndOverride<string[]>(FEATURES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredFeatures?.length) {
      for (const feature of requiredFeatures) {
        if (!this.licenseCrypto.hasFeatureAccess(license, feature)) {
          throw new ForbiddenException(`License does not include feature: ${feature}`);
        }
      }
    }

    // Attach license to request for downstream use
    request.license = license;

    return true;
  }
}