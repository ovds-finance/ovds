/**
 * OvdsController — empty shell
 *
 * All route handlers have been extracted to dedicated controllers:
 *   • OvdsSalesController     → /ovds/invoices/*, /ovds/estimates/*, /ovds/bills/*
 *   • OvdsCatalogController   → /ovds/items/*, /ovds/inventory/*, /ovds/customers/*, /ovds/vendors/*, /ovds/companies/*, /ovds/warehouses/*
 *   • OvdsAccountingController→ /ovds/accounts/*, /ovds/journal-entries/*, /ovds/bank-accounts, /ovds/gl/*, /ovds/sub-ledger/*, /ovds/accruals/*, /ovds/expenses, /ovds/categories, /ovds/cost-centers
 *   • OvdsReportsController   → /ovds/reports/*, /ovds/tax-rates/*, /ovds/double-entry/*
 *   • OvdsOperationsController→ /ovds/leases/*, /ovds/wht-certificates/*, /ovds/stamp-duty/*, /ovds/fixed-assets/*, /ovds/budgets/*, /ovds/sales-orders/*, /ovds/payments/*, /ovds/currency-rates/*, /ovds/workflow/*, /ovds/pipeline/*, /ovds/inventory/*, /ovds/summary, /ovds/control
 *
 * Kept as a named export so OvdsFacadeModule.controllers[] does not need a
 * breaking change to consumers that reference OvdsController by name.
 */
import { Controller, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@ApiTags('ovds')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsController {}
