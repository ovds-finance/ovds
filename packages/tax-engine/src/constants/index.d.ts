/**
 * @ovds/tax-engine/constants — Ethiopian Tax Constants
 *
 * Single source of truth for all Ethiopian tax rates, thresholds, and regulatory
 * parameters per Proclamation No. 1395/2025, 979/2016, 285/2002, 609/2008,
 * 1186/2020, 1239/2021, 110/1998, 570/2025, and related ERCA directives.
 *
 * All monetary values in ETB unless otherwise noted.
 */
export declare const VAT_RATE = 0.15;
export declare const VAT_REGISTRATION_THRESHOLD = 2000000;
export declare const WHT_IMPORT_RATE = 0.03;
export declare const WHT_SERVICE_RATE = 0.03;
export declare const WHT_GOODS_RATE = 0.03;
export declare const WHT_GOVERNMENT_RATE = 0.3;
export declare const WHT_DIVIDEND_RATE = 0.15;
export declare const WHT_INTEREST_RATE = 0.1;
export declare const WHT_INTEREST_FI_RATE = 0.3;
export declare const WHT_ROYALTY_ARTISTIC = 0.05;
export declare const WHT_ROYALTY_TECHNICAL = 0.1;
export declare const WHT_MGMT_FEES_NR = 0.15;
export declare const WHT_TECH_FEES_NR = 0.15;
export declare const WHT_SERVICE_NR_RATE = 0.15;
export declare const WHT_SERVICE_THRESHOLD = 500;
export declare const WHT_GOODS_THRESHOLD = 10000;
export declare const CAPITAL_GAINS_RATE = 0.15;
export declare const GAMES_OF_CHANCE_RATE = 0.2;
export declare const REPATRIATED_PROFIT_RATE = 0.15;
export declare const UNDISTRIBUTED_PROFIT_RATE = 0.15;
export declare const DIGITAL_CONTENT_RATE = 0.15;
export declare const TOT_GOODS_RATE = 0.02;
export declare const TOT_CONSTRUCTION_RATE = 0.02;
export declare const TOT_SERVICES_RATE = 0.1;
export declare const TOT_THRESHOLD_ETB = 500000;
export declare const BIT_MAX_RATE = 0.3;
export declare const MAT_RATE = 0.025;
export declare const CAT_A_THRESHOLD = 1000000;
export declare const CASH_PAYMENT_DEDUCTION_CAP = 50000;
export declare const ELECTRONIC_SETTLEMENT_MODES: readonly ["CHEQUE", "CPO", "Local Bank Transfer", "SWIFT", "Wire Transfer", "Letter of Credit", "Card"];
export declare const CORPORATE_RENTAL_RATE = 0.3;
export declare const IMPORT_SURTAX_RATE = 0.1;
export declare const CUSTOMS_DUTY_MIN = 0;
export declare const CUSTOMS_DUTY_MAX = 0.35;
export declare const EXCISE_RATE_MIN = 0.05;
export declare const EXCISE_RATE_MAX = 5;
export declare const EXCISE_RATES: Record<string, number>;
export declare const STAMP_DUTY_MIN = 500;
export declare const DRRF_RATE = 0.01;
export declare const PENSION_EMPLOYEE = 0.07;
export declare const PENSION_EMPLOYER = 0.11;
export declare const PENSION_CAP_ETB = 15000;
export declare const LATE_FILING_MIN = 500;
export declare const LATE_FILING_RATE = 0.05;
export declare const UNDER_DECLARATION_RATE = 0.1;
export declare const FALSE_RETURN_RATE = 0.25;
export declare const OBSTRUCTION_PENALTY = 1000;
export declare const NON_COMPLIANCE_RATE = 0.02;
export declare const INTEREST_MONTHLY = 0.0175;
export declare const CURRENCY = "ETB";
export declare const FISCAL_YEAR_START = 7;
export declare const GRADUATE_TAX_MIN_RATE = 0.1;
export declare const GRADUATE_TAX_BOARDING_PCT = 1;
export declare const GRADUATE_TAX_TUITION_MIN = 0.15;
export declare const ADVANCE_BIT_RATE = 0.03;
export declare const COMESA_RATE_REDUCTION = 0.1;
export declare const TP_DOCUMENTATION_THRESHOLD = 500000;
export declare const TAC_DEPOSIT_PCT = 0.5;
export declare const HIGH_COURT_DEPOSIT_PCT = 0.75;
export declare const THIN_CAP_RATIO = 2;
export declare const FOREIGN_CREDIT_YEARS = 2;
export declare const LOSS_CARRY_FORWARD_YEARS = 5;
export declare const LOSS_CONSECUTIVE_MAX = 2;
export declare const BIT_BRACKETS: readonly [{
    readonly min: 0;
    readonly max: 7200;
    readonly rate: 0;
    readonly deduction: 0;
}, {
    readonly min: 7201;
    readonly max: 19800;
    readonly rate: 0.1;
    readonly deduction: 720;
}, {
    readonly min: 19801;
    readonly max: 38400;
    readonly rate: 0.15;
    readonly deduction: 1710;
}, {
    readonly min: 38401;
    readonly max: 63000;
    readonly rate: 0.2;
    readonly deduction: 3630;
}, {
    readonly min: 63001;
    readonly max: 93600;
    readonly rate: 0.25;
    readonly deduction: 6780;
}, {
    readonly min: 93601;
    readonly max: 130800;
    readonly rate: 0.3;
    readonly deduction: 11460;
}, {
    readonly min: 130801;
    readonly max: number;
    readonly rate: 0.35;
    readonly deduction: 18000;
}];
export declare const PIT_BRACKETS_2025: readonly [{
    readonly min: 0;
    readonly max: 2000;
    readonly rate: 0;
    readonly deduction: 0;
}, {
    readonly min: 2001;
    readonly max: 4000;
    readonly rate: 0.15;
    readonly deduction: 300;
}, {
    readonly min: 4001;
    readonly max: 7000;
    readonly rate: 0.2;
    readonly deduction: 500;
}, {
    readonly min: 7001;
    readonly max: 10000;
    readonly rate: 0.25;
    readonly deduction: 850;
}, {
    readonly min: 10001;
    readonly max: 14000;
    readonly rate: 0.3;
    readonly deduction: 1350;
}, {
    readonly min: 14001;
    readonly max: number;
    readonly rate: 0.35;
    readonly deduction: 2050;
}];
export declare const PIT_BRACKETS_2016: readonly [{
    readonly min: 0;
    readonly max: 600;
    readonly rate: 0;
    readonly deduction: 0;
}, {
    readonly min: 601;
    readonly max: 1650;
    readonly rate: 0.1;
    readonly deduction: 60;
}, {
    readonly min: 1651;
    readonly max: 3200;
    readonly rate: 0.15;
    readonly deduction: 142.5;
}, {
    readonly min: 3201;
    readonly max: 5250;
    readonly rate: 0.2;
    readonly deduction: 302.5;
}, {
    readonly min: 5251;
    readonly max: 7800;
    readonly rate: 0.25;
    readonly deduction: 565;
}, {
    readonly min: 7801;
    readonly max: 10900;
    readonly rate: 0.3;
    readonly deduction: 955;
}, {
    readonly min: 10901;
    readonly max: number;
    readonly rate: 0.35;
    readonly deduction: 1500;
}];
export declare const PIT_BRACKETS: readonly [{
    readonly min: 0;
    readonly max: 2000;
    readonly rate: 0;
    readonly deduction: 0;
}, {
    readonly min: 2001;
    readonly max: 4000;
    readonly rate: 0.15;
    readonly deduction: 300;
}, {
    readonly min: 4001;
    readonly max: 7000;
    readonly rate: 0.2;
    readonly deduction: 500;
}, {
    readonly min: 7001;
    readonly max: 10000;
    readonly rate: 0.25;
    readonly deduction: 850;
}, {
    readonly min: 10001;
    readonly max: 14000;
    readonly rate: 0.3;
    readonly deduction: 1350;
}, {
    readonly min: 14001;
    readonly max: number;
    readonly rate: 0.35;
    readonly deduction: 2050;
}];
export type PitBracketSet = typeof PIT_BRACKETS_2025 | typeof PIT_BRACKETS_2016;
export interface PITResult {
    grossSalary: number;
    pensionEmployee: number;
    taxableIncome: number;
    incomeTax: number;
    pensionEmployer: number;
    drrf: number;
    netSalary: number;
    effectiveRate: number;
}
/** CamelCase alias consumed by frontend / ui packages. */
export type PitResult = PITResult;
/**
 * Compute Ethiopian Pay-As-You-Earn (PAYE) for a single employee.
 * @param grossSalary           Monthly gross earnings (ETB)
 * @param pensionRate          Employee pension rate (default 7% — Proc. 1268/2023)
 * @param employerPensionRate  Employer pension rate (default 11%)
 * @param brackets             Optional bracket set (defaults to PIT_BRACKETS)
 */
export declare function calculatePIT(grossSalary: number, pensionRate?: number, employerPensionRate?: number, brackets?: PitBracketSet): PITResult;
export declare const DRRF_CATEGORIES: {
    readonly LOAN_VALUE: 0.01;
    readonly INSURANCE_PREMIUM: 0.01;
    readonly SERVICE_FEES: 0.05;
    readonly AIRTIME_SALES: 0.05;
    readonly TICKET_SALES: 0.05;
    readonly ANNUAL_SALES_REVENUE: 0.05;
    readonly FUEL_SALES: 0.05;
    readonly TOBACCO_ALCOHOL: 0.05;
    readonly GOVERNMENT_SERVICES: 0.05;
    readonly SALARY_CONTRIBUTION: 0.01;
    readonly TELECOM_DIGITAL: 0.05;
    readonly DIVIDEND: 0.01;
    readonly OTHER: 0.01;
};
export declare const ETH_TAX: {
    readonly VAT_RATE: 0.15;
    readonly VAT_REGISTRATION_THRESHOLD: 2000000;
    readonly WHT_IMPORT_RATE: 0.03;
    readonly WHT_SERVICE_RATE: 0.03;
    readonly WHT_GOODS_RATE: 0.03;
    readonly WHT_GOVERNMENT_RATE: 0.3;
    readonly WHT_DIVIDEND_RATE: 0.15;
    readonly WHT_INTEREST_RATE: 0.1;
    readonly WHT_INTEREST_FI_RATE: 0.3;
    readonly WHT_ROYALTY_ARTISTIC: 0.05;
    readonly WHT_ROYALTY_TECHNICAL: 0.1;
    readonly WHT_MGMT_FEES_NR: 0.15;
    readonly WHT_TECH_FEES_NR: 0.15;
    readonly WHT_SERVICE_NR_RATE: 0.15;
    readonly WHT_SERVICE_THRESHOLD: 500;
    readonly WHT_GOODS_THRESHOLD: 10000;
    readonly CAPITAL_GAINS_RATE: 0.15;
    readonly GAMES_OF_CHANCE_RATE: 0.2;
    readonly REPATRIATED_PROFIT_RATE: 0.15;
    readonly UNDISTRIBUTED_PROFIT_RATE: 0.15;
    readonly DIGITAL_CONTENT_RATE: 0.15;
    readonly TOT_GOODS_RATE: 0.02;
    readonly TOT_CONSTRUCTION_RATE: 0.02;
    readonly TOT_SERVICES_RATE: 0.1;
    readonly TOT_THRESHOLD_ETB: 500000;
    readonly BIT_MAX_RATE: 0.3;
    readonly MAT_RATE: 0.025;
    readonly CAT_A_THRESHOLD: 1000000;
    readonly CASH_PAYMENT_DEDUCTION_CAP: 50000;
    readonly ELECTRONIC_SETTLEMENT_MODES: readonly ["CHEQUE", "CPO", "Local Bank Transfer", "SWIFT", "Wire Transfer", "Letter of Credit", "Card"];
    readonly CORPORATE_RENTAL_RATE: 0.3;
    readonly IMPORT_SURTAX_RATE: 0.1;
    readonly CUSTOMS_DUTY_MIN: 0;
    readonly CUSTOMS_DUTY_MAX: 0.35;
    readonly EXCISE_RATE_MIN: 0.05;
    readonly EXCISE_RATE_MAX: 5;
    readonly EXCISE_RATES: Record<string, number>;
    readonly STAMP_DUTY_MIN: 500;
    readonly DRRF_RATE: 0.01;
    readonly PENSION_EMPLOYEE: 0.07;
    readonly PENSION_EMPLOYER: 0.11;
    readonly PENSION_CAP_ETB: 15000;
    readonly CURRENCY: "ETB";
    readonly FISCAL_YEAR_START: 7;
    readonly GRADUATE_TAX_MIN_RATE: 0.1;
    readonly GRADUATE_TAX_BOARDING_PCT: 1;
    readonly GRADUATE_TAX_TUITION_MIN: 0.15;
    readonly ADVANCE_BIT_RATE: 0.03;
    readonly COMESA_RATE_REDUCTION: 0.1;
    readonly TP_DOCUMENTATION_THRESHOLD: 500000;
    readonly TAC_DEPOSIT_PCT: 0.5;
    readonly HIGH_COURT_DEPOSIT_PCT: 0.75;
    readonly THIN_CAP_RATIO: 2;
    readonly FOREIGN_CREDIT_YEARS: 2;
    readonly LOSS_CARRY_FORWARD_YEARS: 5;
    readonly LOSS_CONSECUTIVE_MAX: 2;
    readonly PIT_BRACKETS_2025: readonly [{
        readonly min: 0;
        readonly max: 2000;
        readonly rate: 0;
        readonly deduction: 0;
    }, {
        readonly min: 2001;
        readonly max: 4000;
        readonly rate: 0.15;
        readonly deduction: 300;
    }, {
        readonly min: 4001;
        readonly max: 7000;
        readonly rate: 0.2;
        readonly deduction: 500;
    }, {
        readonly min: 7001;
        readonly max: 10000;
        readonly rate: 0.25;
        readonly deduction: 850;
    }, {
        readonly min: 10001;
        readonly max: 14000;
        readonly rate: 0.3;
        readonly deduction: 1350;
    }, {
        readonly min: 14001;
        readonly max: number;
        readonly rate: 0.35;
        readonly deduction: 2050;
    }];
    readonly PIT_BRACKETS_2016: readonly [{
        readonly min: 0;
        readonly max: 600;
        readonly rate: 0;
        readonly deduction: 0;
    }, {
        readonly min: 601;
        readonly max: 1650;
        readonly rate: 0.1;
        readonly deduction: 60;
    }, {
        readonly min: 1651;
        readonly max: 3200;
        readonly rate: 0.15;
        readonly deduction: 142.5;
    }, {
        readonly min: 3201;
        readonly max: 5250;
        readonly rate: 0.2;
        readonly deduction: 302.5;
    }, {
        readonly min: 5251;
        readonly max: 7800;
        readonly rate: 0.25;
        readonly deduction: 565;
    }, {
        readonly min: 7801;
        readonly max: 10900;
        readonly rate: 0.3;
        readonly deduction: 955;
    }, {
        readonly min: 10901;
        readonly max: number;
        readonly rate: 0.35;
        readonly deduction: 1500;
    }];
    readonly PIT_BRACKETS: readonly [{
        readonly min: 0;
        readonly max: 2000;
        readonly rate: 0;
        readonly deduction: 0;
    }, {
        readonly min: 2001;
        readonly max: 4000;
        readonly rate: 0.15;
        readonly deduction: 300;
    }, {
        readonly min: 4001;
        readonly max: 7000;
        readonly rate: 0.2;
        readonly deduction: 500;
    }, {
        readonly min: 7001;
        readonly max: 10000;
        readonly rate: 0.25;
        readonly deduction: 850;
    }, {
        readonly min: 10001;
        readonly max: 14000;
        readonly rate: 0.3;
        readonly deduction: 1350;
    }, {
        readonly min: 14001;
        readonly max: number;
        readonly rate: 0.35;
        readonly deduction: 2050;
    }];
    readonly LATE_FILING_MIN: 500;
    readonly LATE_FILING_RATE: 0.05;
    readonly UNDER_DECLARATION_RATE: 0.1;
    readonly FALSE_RETURN_RATE: 0.25;
    readonly OBSTRUCTION_PENALTY: 1000;
    readonly NON_COMPLIANCE_RATE: 0.02;
    readonly INTEREST_MONTHLY: 0.0175;
    readonly BIT_BRACKETS: readonly [{
        readonly min: 0;
        readonly max: 7200;
        readonly rate: 0;
        readonly deduction: 0;
    }, {
        readonly min: 7201;
        readonly max: 19800;
        readonly rate: 0.1;
        readonly deduction: 720;
    }, {
        readonly min: 19801;
        readonly max: 38400;
        readonly rate: 0.15;
        readonly deduction: 1710;
    }, {
        readonly min: 38401;
        readonly max: 63000;
        readonly rate: 0.2;
        readonly deduction: 3630;
    }, {
        readonly min: 63001;
        readonly max: 93600;
        readonly rate: 0.25;
        readonly deduction: 6780;
    }, {
        readonly min: 93601;
        readonly max: 130800;
        readonly rate: 0.3;
        readonly deduction: 11460;
    }, {
        readonly min: 130801;
        readonly max: number;
        readonly rate: 0.35;
        readonly deduction: 18000;
    }];
    readonly DRRF_CATEGORIES: {
        readonly LOAN_VALUE: 0.01;
        readonly INSURANCE_PREMIUM: 0.01;
        readonly SERVICE_FEES: 0.05;
        readonly AIRTIME_SALES: 0.05;
        readonly TICKET_SALES: 0.05;
        readonly ANNUAL_SALES_REVENUE: 0.05;
        readonly FUEL_SALES: 0.05;
        readonly TOBACCO_ALCOHOL: 0.05;
        readonly GOVERNMENT_SERVICES: 0.05;
        readonly SALARY_CONTRIBUTION: 0.01;
        readonly TELECOM_DIGITAL: 0.05;
        readonly DIVIDEND: 0.01;
        readonly OTHER: 0.01;
    };
};
export type EthTax = typeof ETH_TAX;
