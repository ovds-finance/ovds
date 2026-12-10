import pathlib

p = pathlib.Path('apps/backend/src/items/inventory.controller.ts')
s = p.read_text(encoding='utf-8')

if 'async listReservations' in s:
    print('already has reservations')
    raise SystemExit(0)

base = s.rstrip()
if base.endswith('}'):
    base = base[:-1].rstrip() + '\n'
else:
    raise SystemExit('unexpected end')

addition = r'''
  // ── Inventory Reservations / Holds (ATP) ──────────────────────────────────

  private async computeReservedQuantity(tx: any, params: { companyId: string; itemId: string; warehouseId?: string; lotId?: string; batchId?: string; excludeReservationId?: string }) {
    const now = new Date();
    const where: any = {
      companyId: params.companyId,
      itemId: params.itemId,
      status: 'ACTIVE',
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      ...(params.excludeReservationId ? { id: { not: params.excludeReservationId } } : {}),
    };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.lotId) where.lotId = params.lotId;
    if (params.batchId) where.batchId = params.batchId;
    const agg = await (tx as any).inventoryReservation.aggregate({ where, _sum: { quantity: true } }).catch(() => null);
    return Number(agg?._sum?.quantity ?? 0);
  }

  @Get('reservations')
  @Roles('ADMIN', 'EMPLOYEE', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List inventory reservations/holds' })
  async listReservations(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Query('itemId') itemId?: string,
    @Query('status') status?: string,
    @Query('warehouseId') warehouseId?: string,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('x-company-id header is required');
    const where: any = { companyId };
    if (itemId) where.itemId = itemId;
    if (status) where.status = String(status).toUpperCase();
    if (warehouseId) where.warehouseId = warehouseId;
    const data = await (this.prisma as any).inventoryReservation.findMany({ where, orderBy: { createdAt: 'desc' }, take: 500 }).catch(() => []);
    return { success: true, data };
  }

  @Post('reservations')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'EMPLOYEE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an inventory reservation/hold (ATP)' })
  async createReservation(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Body() body: Record<string, any>,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('x-company-id header is required');
    const itemId = String(body.itemId ?? '');
    const quantity = Number(body.quantity);
    if (!itemId) throw new BadRequestException('itemId is required');
    if (!Number.isFinite(quantity) || quantity <= 0) throw new BadRequestException('quantity must be a positive number');

    return this.prisma.(async (tx) => {
      const item = await (tx as any).item.findFirst({ where: { id: itemId, companyId } });
      if (!item) throw new NotFoundException(Item  not found);
      const warehouseId = body.warehouseId ? String(body.warehouseId) : undefined;
      const lotId = body.lotId ? String(body.lotId) : undefined;
      const batchId = body.batchId ? String(body.batchId) : undefined;
      let availableBase = Number(item.stock ?? 0);
      if (lotId) {
        const lot = await (tx as any).inventoryLot.findFirst({ where: { id: lotId, companyId, itemId } });
        if (!lot) throw new NotFoundException(Lot  not found);
        availableBase = Number(lot.quantity ?? 0);
      } else if (batchId) {
        const batch = await (tx as any).inventoryBatch.findFirst({ where: { id: batchId, companyId, itemId } });
        if (!batch) throw new NotFoundException(Batch  not found);
        availableBase = Number(batch.quantity ?? 0);
      } else if (warehouseId) {
        const ws = await (tx as any).warehouseStock.findUnique({ where: { itemId_warehouseId: { itemId, warehouseId } } }).catch(() => null);
        availableBase = ws ? Number(ws.quantity ?? 0) : 0;
      }
      const reserved = await this.computeReservedQuantity(tx, { companyId, itemId, warehouseId, lotId, batchId });
      const availableToPromise = Math.max(0, availableBase - reserved);
      if (quantity > availableToPromise + 0.000001) {
        throw new BadRequestException(Insufficient available-to-promise for item : requested , available );
      }
      const data = await (tx as any).inventoryReservation.create({
        data: {
          companyId,
          itemId,
          warehouseId: warehouseId ?? null,
          lotId: lotId ?? null,
          batchId: batchId ?? null,
          quantity,
          status: 'ACTIVE',
          sourceType: body.sourceType ? String(body.sourceType) : null,
          sourceId: body.sourceId ? String(body.sourceId) : null,
          reservedBy: req?.user?.userId ?? (body.reservedBy ? String(body.reservedBy) : null),
          expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
          notes: body.notes ? String(body.notes) : null,
        },
      });
      return { success: true, data, availableToPromise: Math.max(0, availableToPromise - quantity) };
    });
  }

  @Patch('reservations/:id/release')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Release/cancel an inventory reservation' })
  async releaseReservation(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: Record<string, any>,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('x-company-id header is required');
    const existing = await (this.prisma as any).inventoryReservation.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException(Reservation  not found);
    if (['RELEASED', 'CANCELLED', 'FULFILLED', 'EXPIRED'].includes(String(existing.status))) {
      return { success: true, data: existing, message: 'Reservation already closed' };
    }
    const status = String(body.status ?? 'RELEASED').toUpperCase();
    const data = await (this.prisma as any).inventoryReservation.update({ where: { id }, data: { status: ['CANCELLED', 'RELEASED', 'EXPIRED'].includes(status) ? status : 'RELEASED' } });
    return { success: true, data };
  }

  @Patch('reservations/:id/fulfill')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark an inventory reservation as fulfilled' })
  async fulfillReservation(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
    @Param('id') id: string,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('x-company-id header is required');
    const existing = await (this.prisma as any).inventoryReservation.findFirst({ where: { id, companyId } });
    if (!existing) throw new NotFoundException(Reservation  not found);
    if (String(existing.status) === 'FULFILLED') return { success: true, data: existing };
    if (String(existing.status) !== 'ACTIVE') throw new BadRequestException(Reservation  is  and cannot be fulfilled);
    const data = await (this.prisma as any).inventoryReservation.update({ where: { id }, data: { status: 'FULFILLED' } });
    return { success: true, data };
  }

  @Post('reservations/expire')
  @Roles('ADMIN', 'FINANCE', 'ACCOUNTING')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Expire stale ACTIVE reservations past expiresAt' })
  async expireReservations(
    @Headers() headers: Record<string, string | undefined>,
    @Request() req: any,
  ) {
    const companyId = resolveCompany(headers, req);
    if (!companyId) throw new BadRequestException('x-company-id header is required');
    const now = new Date();
    const result = await (this.prisma as any).inventoryReservation.updateMany({ where: { companyId, status: 'ACTIVE', expiresAt: { lt: now } }, data: { status: 'EXPIRED' } }).catch(() => ({ count: 0 }));
    return { success: true, data: { expired: result.count ?? 0 } };
  }
}
'''

p.write_text(base + addition, encoding='utf-8')
print('appended reservations')
