export declare const STATIC_SECTIONS: Array<{
    key: string;
    label: string;
    icon: string;
    sectionLabel: true;
    colorToken: string;
}>;
export declare const ROLE_SECTION_ACCESS: Record<string, string[]>;
export declare function allowedSectionsForRole(role: string): string[];
export declare function isSuperUser(role: string): boolean;
/**
 * Returns true when `role` belongs to a service-account / machine identity.
 * Machine tokens have no UI redirect and should be treated as API tokens.
 */
export declare function isMachineRole(role: string): boolean;
/**
 * Returns the initial frontend route the user should land on after login,
 * based on their role.  Returns `null` for machine roles (no UI).
 */
export declare function getLoginRedirectForRole(role: string): string | null;
