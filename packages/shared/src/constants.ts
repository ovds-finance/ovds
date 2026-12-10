/**
 * System-wide constants for the OVDS monorepo.
 * Shared between frontend (React) and backend (NestJS).
 */

// -- App Identity --------------------------------------------------------------
export const APP_NAME    = 'OVDS';
export const APP_VERSION = '2.1.0';
export const APP_BUILD   = '2026.09.01';
export const API_VERSION = 'v1';
export const API_PREFIX  = '/api';

// -- Brand Colors (mirrors design-system tokens for non-Tailwind contexts) -----
export const BRAND = {
  primary:      '#00E784',
  primaryDark:  '#00C96E',
  primaryLight: '#6EFFC0',
  sidebar:      '#1e293b',
  danger:       '#dc2626',
  warning:      '#d97706',
  info:         '#0284c7',
  success:      '#00C96E',
  textMain:     '#333333',
  textMuted:    '#64748b',
  surface:      '#ffffff',
  border:       '#e2e8f0',
} as const;

// ── Ethiopian Tax Constants & PAYE — SINGLE SOURCE OF TRUTH ─────────────────
// All tax rates, thresholds, brackets and the PAYE calculation now live in
// @ovds/tax-engine (packages/tax-engine). This module re-exports them so the
// existing `@ovds/shared` import surface is unchanged. Do NOT add tax rates
// here — add them to @ovds/tax-engine/src/constants.
export { ETH_TAX } from '@ovds/tax-engine';
export {
  PIT_BRACKETS_2025,
  PIT_BRACKETS_2016,
  PIT_BRACKETS,
  calculatePIT,
} from '@ovds/tax-engine';
export type { PitBracketSet, PITResult, PitResult } from '@ovds/tax-engine';

// -- Pagination Defaults -------------------------------------------------------
export const PAGINATION = {
  DEFAULT_PAGE:  1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT:     200,
} as const;

// -- Business Type → Allowed Modules mapping -----------------------------------
export const BUSINESS_MODULE_MAP: Record<string, string[]> = {
  MANUFACTURING:     ['hr', 'payroll', 'inventory', 'ovds', 'tax', 'reports'],
  LARGE_ENTERPRISE:  ['hr', 'payroll', 'inventory', 'ovds', 'tax', 'crm', 'reports', 'audit', 'ifrs'],
  MEDIUM_ENTERPRISE: ['hr', 'payroll', 'ovds', 'tax', 'crm', 'reports'],
  SMALL_BUSINESS:    ['hr', 'ovds', 'tax', 'reports'],
  FREELANCER:        ['ovds', 'tax', 'reports'],
  GOVERNMENT:        ['hr', 'payroll', 'ovds', 'tax', 'reports', 'audit'],
  RETAIL:            ['hr', 'inventory', 'ovds', 'tax', 'crm', 'reports'],
  WHOLESALE:         ['hr', 'inventory', 'ovds', 'tax', 'crm', 'reports'],
  SERVICE:           ['hr', 'payroll', 'ovds', 'tax', 'crm', 'reports'],
  NGO:               ['hr', 'payroll', 'ovds', 'reports'],
};

// -- Date / Time ---------------------------------------------------------------
export const DATE_FORMAT    = 'yyyy-MM-dd';
export const DATETIME_FORMAT = 'yyyy-MM-dd HH:mm:ss';
export const DISPLAY_DATE   = 'dd MMM yyyy';

// -- File Upload ---------------------------------------------------------------
export const UPLOAD = {
  MAX_SIZE_MB:    10,
  ALLOWED_IMAGES: ['image/jpeg', 'image/png', 'image/webp'],
  ALLOWED_DOCS:   ['application/pdf', 'text/csv', 'application/vnd.ms-excel',
                   'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
} as const;

// -- Cache TTLs (seconds) ------------------------------------------------------
export const CACHE_TTL = {
  SHORT:   30,
  MEDIUM:  300,
  LONG:    3_600,
  DAY:     86_400,
} as const;

// -- WebSocket Events ----------------------------------------------------------
export const WS_EVENTS = {
  ATTENDANCE_UPDATE:  'attendance:update',
  NOTIFICATION_NEW:      'notification:new',
  NOTIFICATION_UPDATED:  'notification:updated',
  NOTIFICATION_DELETED:  'notification:deleted',
  PAYROLL_GENERATED:  'payroll:generated',
  INVOICE_PAID:       'invoice:paid',
  DASHBOARD_REFRESH:  'dashboard:refresh',
  PRESENCE_UPDATE:    'presence:update',
} as const;

// ── Ethiopian Ministry of Revenues (MoR) — Portal URLs & Authority Info ───────
// ERCA was officially restructured as the Ministry of Revenues (MoR).
// All domestic tax and customs obligations are administered under MoR.

export const MOR_PORTALS = {
  /** Ministry of Revenue Online e-Tax — domestic tax filings and taxpayer accounts */
  ETAX: {
    label:       'MoR Online e-Tax',
    url:         'https://etax.erca.gov.et',
    api:         'https://api.etax.erca.gov.et',
    description: 'VAT, PAYE, WHT, BIT, TOT, DRRF — all domestic tax declarations',
  },
  /** Tax Administration Support System — SRM management, vehicle verification, declarations */
  TASS: {
    label:       'Tax Administration Support System (TASS)',
    url:         'https://tass.mor.gov.et',
    description: 'Sales device (SRM/EFD) registration, vehicle tax verification, declaration submission',
  },
  /** Ethiopia Customs Trade Portal — e-SADs, e-Manifests, tariff engine, tax simulator */
  CUSTOMS: {
    label:       'Ethiopia Customs Trade Portal',
    url:         'https://trade.gov.et',
    api:         'https://api.trade.gov.et',
    description: 'e-SADs, e-Manifests, HS Tariff search, Import Tax Simulator, ASYCUDA World',
  },
  /** Ministry of Revenue Official Site */
  MOR_OFFICIAL: {
    label:       'Ministry of Revenue Official Site',
    url:         'https://www.mor.gov.et',
    contact:     '+251 116 62 64 35',
    email:       'info@mor.gov.et',
    description: 'Tax legislation, forms, regional office locator',
  },
  /** Ethiopian Customs Commission */
  ECC_OFFICIAL: {
    label:       'Ethiopian Customs Commission',
    url:         'https://customs.gov.et',
    description: 'Customs procedures, tariff schedules, trade statistics',
  },
  /** ASYCUDA World Ethiopia */
  ASYCUDA: {
    label:       'ASYCUDA World Ethiopia',
    url:         'https://asycuda.et',
    description: 'Customs declaration status and clearance tracking',
  },
  /** Regional Tax Centre Locator */
  REGIONAL: {
    label:       'Find Your Regional Tax Centre',
    url:         'https://www.mor.gov.et/branches',
    description: 'Locate your assigned MoR branch for in-person inquiries and account issues',
  },
  /** ESLSE — Ethiopian Shipping and Logistics Services Enterprise */
  ESLSE: {
    label:       'ESLSE Sea-Freight Tracking',
    url:         'https://www.eslse.et',
    description: 'Track sea-freight shipments via Ethiopian Shipping and Logistics',
  },
  /** Ethiopian Airlines Cargo */
  EAL_CARGO: {
    label:       'Ethiopian Airlines Cargo Tracking',
    url:         'https://www.ethiopianairlines.com/aa/cargo/track-shipment',
    description: 'Air-freight AWB tracking',
  },
} as const;

export type MorPortalKey = keyof typeof MOR_PORTALS;

// ── MoR Filing Deadlines (Gregorian calendar) ─────────────────────────────────

export const MOR_DEADLINES = {
  /** VAT / TOT / WHT — 30th of the following month (Proclamation 1341/2024) */
  MONTHLY_RETURN_DAY:          30,
  /** PAYE — last day of the following month (Proclamation 1395/2025) */
  PAYE_DUE_DAY:                30,
  /** Pension remittance → PFSA — 30th of following month */
  PENSION_DUE_DAY:             30,
  /** BIT annual declaration — November 7 of the following year */
  BIT_ANNUAL_MONTH:            11,   // November (Gregorian month 11)
  BIT_ANNUAL_DAY:               7,
  /** DRRF quarterly levy — 15th of last month of the quarter */
  DRRF_QUARTERLY_DAY:          15,
  DRRF_QUARTER_END_MONTHS:     [3, 6, 9, 12] as const,
  /** Schedule D final withholding — 30 days after month-end or 2 months after transaction */
  SCHEDULE_D_MONTHLY_DAYS:     30,
  SCHEDULE_D_TRANSACTION_MONTHS: 2,
  /** Graduate Tax (Higher Education Cost Sharing) — monthly with PAYE */
  GRADUATE_TAX_DUE_DAY:        30,
  /** Capital gains tax — within 2 months of disposal */
  CAPITAL_GAINS_DUE_MONTHS:    2,
  /** Customs duties — at time of clearance from customs area */
  CUSTOMS_DUE:                 'AT_CLEARANCE' as const,
  /** Excise tax on local production — within 30 days of production */
  EXCISE_LOCAL_DAYS:           30,
} as const;

// ── MoR Taxpayer Category Thresholds ─────────────────────────────────────────

export const MOR_THRESHOLDS = {
  /** Category A: annual gross income ≥ ETB 1,000,000 (bodies) */
  CATEGORY_A_ETB:    1_000_000,
  /** Category B: ETB 500,000 – ETB 999,999 */
  CATEGORY_B_MIN_ETB:  500_000,
  CATEGORY_B_MAX_ETB:  999_999,
  /** Category C: < ETB 500,000 */
  CATEGORY_C_MAX_ETB:  499_999,
  /** VAT mandatory registration threshold (Regulation 570/2025) */
  VAT_REGISTRATION_ETB: 2_000_000,
  /** TOT applies when annual revenue < ETB 2M (same as VAT threshold) */
  TOT_MAX_REVENUE_ETB:  2_000_000,
  /** Transfer pricing documentation required (Directive 2015) */
  TP_DOC_THRESHOLD_ETB: 500_000,
  /** WHT goods threshold (≥ ETB 10,000) */
  WHT_GOODS_THRESHOLD_ETB:   10_000,
  /** WHT services threshold (≥ ETB 500) */
  WHT_SERVICE_THRESHOLD_ETB: 500,
} as const;

// ── COMESA Member Countries (for preferential customs duty) ───────────────────
// Ethiopia is a NON-FTA member — standard COMESA rate (−10%) applies.
// FTA members (full tariff elimination): Djibouti, Kenya, Madagascar, Malawi,
// Mauritius, Sudan, Zambia, Zimbabwe, Burundi, Rwanda.

export const COMESA_MEMBERS = [
  'BI', 'KM', 'CD', 'DJ', 'EG', 'ER', 'ET', 'SZ',
  'KE', 'LY', 'MG', 'MW', 'MU', 'RW', 'SC', 'SD',
  'SO', 'TN', 'UG', 'ZM', 'ZW',
] as const;

export const COMESA_FTA_MEMBERS = [
  'DJ', 'KE', 'MG', 'MW', 'MU', 'SD', 'ZM', 'ZW', 'BI', 'RW',
] as const;

export type ComesaMember = typeof COMESA_MEMBERS[number];
