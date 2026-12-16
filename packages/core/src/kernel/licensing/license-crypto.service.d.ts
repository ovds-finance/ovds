export interface LicenseCertificate {
    version: string;
    issuedAt: string;
    expiresAt: string;
    tenantId: string;
    companyId: string;
    deploymentMode: 'saas' | 'onprem';
    enabledSectors: string[];
    maxUsers: number;
    features: string[];
    signature: string;
}
export interface LicensePublicKey {
    publicKey: string;
    algorithm: 'Ed25519';
}
export declare class LicenseCryptoService {
    private publicKey;
    private privateKey;
    constructor();
    private loadKeys;
    generateKeyPair(): {
        publicKey: string;
        privateKey: string;
    };
    signLicense(license: Omit<LicenseCertificate, 'signature'>): LicenseCertificate;
    verifyLicense(license: LicenseCertificate): boolean;
    parseLicense(licenseString: string): LicenseCertificate;
    isLicenseValid(license: LicenseCertificate): {
        valid: boolean;
        reason?: string;
    };
    getPublicKeyPem(): string | null;
    hasSectorAccess(license: LicenseCertificate, sector: string): boolean;
    hasFeatureAccess(license: LicenseCertificate, feature: string): boolean;
}
//# sourceMappingURL=license-crypto.service.d.ts.map