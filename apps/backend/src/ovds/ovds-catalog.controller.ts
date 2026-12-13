/**
 * OvdsCatalogController — Items, Inventory, Customers, Vendors, Companies
 *
 * Split from ovds.controller.ts (was 193 KB god controller).
 */
import {
  Controller, Get, Post, Body, Patch, Delete, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PAGINATION_DEFAULT_LIMIT } from '@ovds/shared';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaService } from '../common/prisma.service';
import { CrmService } from '../crm/crm.service';
import { ItemsService } from '../items/items.service';

function paginated(data: unknown[], total: number, page = 1, take = PAGINATION_DEFAULT_LIMIT) {
  return { data, pagination: { total, page, take, pages: Math.ceil(total / take) } };
}

@ApiTags('ovds-catalog')
@Controller('ovds')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OvdsCatalogController {
  constructor(
    private readonly itemsService: ItemsService,
    private readonly crmService: CrmService,
    private readonly prisma: PrismaService,
  ) {}

  // ─── Items ────────────────────────────────────────────────────────────────

  @Get('items')
  @Roles('ADMIN', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List items' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getItems(@Query() query: Record<string, unknown>, @Request() req: any) {
    const result = await this.itemsService.findItems({
      ...query,
      companies: [((query.companyId as string) ?? req.user?.companyId) as string].filter(Boolean),
    } as any);
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('items')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an item' })
  async createItem(@Body() body: Record<string, unknown>) {
    const data = await this.itemsService.createItem(body);
    return { success: true, data };
  }

  @Patch('items/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update an item' })
  async updateItem(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.itemsService.updateItem(id, body);
    return { success: true, data };
  }

  @Delete('items/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an item' })
  async deleteItem(@Param('id') id: string) {
    await this.itemsService.removeItem(id);
    return { success: true };
  }

  @Get('inventory')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inventory overview — total SKUs and valuation' })
  async getInventory() {
    const items = await this.prisma.item.findMany();
    const totalValue = items.reduce((sum, item) => sum + (Number(item.costPrice ?? 0) * (item.stock ?? 0)), 0);
    return { success: true, data: { items: items.length, totalValue } };
  }

  @Get('inventory/items')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List inventory items with stock' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getInventoryItems(@Query() query: Record<string, unknown>) {
    const page  = Number(query.page  ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip  = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.item.findMany({ skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.item.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Patch('inventory/items/:id')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update inventory item (stock adjustment)' })
  async updateInventoryItem(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.item.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  // ─── Customers ───────────────────────────────────────────────────────────

  @Get('customers/registry')
  @Roles('ADMIN', 'SALES', 'CRM')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List customer registry' })
  async getCustomers(@Query() query: Record<string, unknown>) {
    const result = await this.crmService.findCustomerRegistry(query as any);
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('customers/registry')
  @Roles('ADMIN', 'SALES', 'CRM')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create customer' })
  async createCustomer(@Body() body: Record<string, unknown>) {
    const data = await this.crmService.createCustomer(body);
    return { success: true, data };
  }

  @Patch('customers/registry/:id')
  @Roles('ADMIN', 'SALES', 'CRM')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update customer' })
  async updateCustomer(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.crmService.updateCustomer(id, body);
    return { success: true, data };
  }

  @Delete('customers/registry/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete customer' })
  async deleteCustomer(@Param('id') id: string) {
    await this.crmService.deleteCustomer(id);
    return { success: true };
  }

  // ─── Vendors ─────────────────────────────────────────────────────────────

  @Get('vendors')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List vendors' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getVendors(@Query() query: Record<string, unknown>) {
    const result = await this.crmService.findCompanies(query as any);
    return { success: true, data: paginated(result.data, result.total, result.page, result.limit) };
  }

  @Post('vendors')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create vendor' })
  async createVendor(@Body() body: Record<string, unknown>) {
    const data = await this.crmService.createCompany(body);
    return { success: true, data };
  }

  @Patch('vendors/:id')
  @Roles('ADMIN', 'PURCHASES')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update vendor' })
  async updateVendor(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.crmService.updateCompany(id, body);
    return { success: true, data };
  }

  @Delete('vendors/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete vendor' })
  async deleteVendor(@Param('id') id: string) {
    await this.crmService.deleteCompany(id);
    return { success: true };
  }

  @Get('vendors/:id/bills')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get bills for a vendor' })
  async getVendorBills(@Param('id') vendorId: string, @Query() query: Record<string, unknown>) {
    const result = await this.crmService.findCompanies({ ...query, companyId: vendorId } as any);
    return { success: true, data: result };
  }

  // ─── Companies ───────────────────────────────────────────────────────────

  @Get('companies')
  @Roles('ADMIN', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List companies' })
  async getCompanies(@Query() query: Record<string, unknown>) {
    const page  = Number(query.page  ?? 1);
    const limit = Number(query.limit ?? PAGINATION_DEFAULT_LIMIT);
    const skip  = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.company.findMany({ skip, take: limit, orderBy: { name: 'asc' } }),
      this.prisma.company.count(),
    ]);
    return { success: true, data: paginated(data, total, page, limit) };
  }

  @Post('companies')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a company' })
  async createCompany(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.company.create({ data: body as any });
    return { success: true, data };
  }

  @Patch('companies/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a company' })
  async updateCompany(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.company.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('companies/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a company' })
  async deleteCompany(@Param('id') id: string) {
    await this.prisma.company.delete({ where: { id } });
    return { success: true };
  }

  // ─── Warehouses ───────────────────────────────────────────────────────────

  @Get('warehouses')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List warehouses' })
  async getWarehouses(@Query('companyId') companyId?: string) {
    const where = companyId ? { companyId } : {};
    const data  = await this.prisma.warehouse.findMany({ where, orderBy: { name: 'asc' } });
    return { success: true, data };
  }

  @Get('warehouses/:id')
  @Roles('ADMIN', 'PURCHASES', 'FINANCE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get warehouse by ID' })
  async getWarehouse(@Param('id') id: string) {
    const data = await this.prisma.warehouse.findUnique({ where: { id } });
    return { success: true, data };
  }

  @Post('warehouses')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a warehouse' })
  async createWarehouse(@Body() body: Record<string, unknown>) {
    const data = await this.prisma.warehouse.create({ data: body as any });
    return { success: true, data };
  }

  @Patch('warehouses/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a warehouse' })
  async updateWarehouse(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    const data = await this.prisma.warehouse.update({ where: { id }, data: body as any });
    return { success: true, data };
  }

  @Delete('warehouses/:id')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a warehouse' })
  async deleteWarehouse(@Param('id') id: string) {
    await this.prisma.warehouse.delete({ where: { id } });
    return { success: true };
  }
}
