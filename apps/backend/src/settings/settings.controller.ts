import { Controller, Get, Post, Body, Patch, Put, Delete, Param, UseGuards, HttpCode, HttpStatus, Query, Request , ValidationPipe } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { THROTTLE_TTL_MS } from '@ovds/shared';

import { AccessPolicyService } from '../auth/access-policy/access-policy.service';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Throttle } from '../common/throttle.decorator';


import { SaveSecurityPolicyDto, TestSecurityPolicyDto } from './dto/security-policy.dto';
import { SettingsService } from './settings.service';



@ApiTags('settings')
@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly accessPolicyService: AccessPolicyService,
  ) {}

  @Get()
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get system settings' })
  async getSettings() {
    return this.settingsService.getSettings();
  }

  @Post()
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Save system settings' })
  async saveSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.saveSettings(body);
  }

  @Get('export')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Export full system backup' })
  async exportSettings() {
    return this.settingsService.exportSettings();
  }

  @Get('catalog')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get settings catalog' })
  async getCatalog() {
    return this.settingsService.getCatalog();
  }

  @Get('modules')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get module settings' })
  async getModules() {
    return this.settingsService.getModules();
  }

  @Get('roles')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get role settings' })
  async getRoles() {
    return this.settingsService.getRoles();
  }

  @Get('inputs')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get setting inputs' })
  async getInputs() {
    return this.settingsService.getInputs();
  }

  @Get('templates')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get setting templates' })
  async getTemplates() {
    return this.settingsService.getTemplates();
  }

  @Get('profile')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get company profile settings (default company)' })
  async getProfile() {
    return this.settingsService.getProfile();
  }

  @Get('profile/:companyId')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get structured profile for a specific company' })
  async getProfileByCompany(@Param('companyId') companyId: string) {
    return this.settingsService.getCompanySettings(companyId);
  }

  @Patch('profile/:companyId/:section')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a specific settings section for a company' })
  async updateProfileSection(
    @Param('companyId') companyId: string,
    @Param('section') section: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.settingsService.updateScopedSettings(section, { companyId, ...body });
  }

  // ── IFRS settings (alias — data lives at /ifrs, these are settings-domain proxies) ────

  @Get('ifrs')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get IFRS configuration and standards' })
  async getIfrsSettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getIfrsSettings(companyId);
  }

  @Patch('ifrs')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update IFRS configuration' })
  async updateIfrsSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('ifrs', body);
  }

  @Get('ifrs/dashboard')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'IFRS readiness dashboard' })
  async getIfrsDashboard(@Query('companyId') companyId?: string) {
    return this.settingsService.getIfrsDashboard(companyId);
  }

  @Get('ifrs/ifrs18-tasks')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get IFRS 18 task completion state' })
  async getIfrs18Tasks(@Query('companyId') companyId?: string) {
    return this.settingsService.getIfrs18Tasks(companyId);
  }

  @Post('ifrs/ifrs18-tasks')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save IFRS 18 task completion state' })
  async saveIfrs18Tasks(@Body() body: { companyId: string; completedIds: string[] }) {
    return this.settingsService.saveIfrs18Tasks(body.companyId, body.completedIds);
  }

  @Get('central-control-panel')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get central control panel settings (no companyId — uses default company)' })
  async getCentralControlPanel() {
    return this.settingsService.getCentralControlPanel();
  }

  @Get('central-control-panel/:companyId')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get central control panel settings for a specific company' })
  async getCentralControlPanelByCompany(@Param('companyId') companyId: string) {
    return this.settingsService.getCentralControlPanelForCompany(companyId);
  }

  @Patch('central-control-panel/:companyId/:section')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a section in the central control panel' })
  async updateCentralControlPanelSection(
    @Param('companyId') companyId: string,
    @Param('section') section: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.settingsService.updateCentralControlPanelSection(companyId, section, body);
  }

  @Post('central-control-panel/:companyId/migrate')
  @Throttle(THROTTLE_TTL_MS, 3)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Migrate legacy configurations for a company' })
  async migrateCentralControlPanel(@Param('companyId') companyId: string) {
    return this.settingsService.migrateLegacySettings(companyId);
  }

  @Get('unified-control-node')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get unified control node settings' })
  async getUnifiedControlNode(@Query() query: Record<string, string>) {
    return this.settingsService.getUnifiedControlNode(query);
  }

  @Get('email')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get email settings' })
  async getEmailSettings() {
    return this.settingsService.getEmailSettings();
  }

  @Patch('email')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save email settings' })
  async saveEmailSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.saveEmailSettings(body);
  }

  @Post('email/test')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Test email settings' })
  async testEmailSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.testEmailSettings(body);
  }

  @Get('merge-sources')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get merge sources (global)' })
  async getMergeSources() {
    return this.settingsService.getMergeSources();
  }

  @Get('merge-sources/:companyId')
  @Roles('ADMIN', 'FINANCE', 'EMPLOYEE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get merge sources for a specific company' })
  async getMergeSourcesByCompany(@Param('companyId') companyId: string) {
    return this.settingsService.getMergeSourcesForCompany(companyId);
  }

  // ── Advanced Access Controls ───────────────────────────────────────────────

  @Get('advanced-access')
  @Permissions('settings:read', 'role_permissions:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get advanced access control overrides' })
  async getAdvancedAccess(@Query('companyId') companyId?: string) {
    return this.settingsService.getAdvancedAccess(companyId);
  }

  @Post('advanced-access')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write', 'role_permissions:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save advanced access control overrides' })
  async saveAdvancedAccess(@Body() body: { overrides: unknown[]; companyId?: string }) {
    return this.settingsService.saveAdvancedAccess(body.overrides, body.companyId);
  }

  // ── Audit logs (system admin) ─────────────────────────────────────────────

  @Get('audit-logs')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN', 'AUDITOR')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paginated audit log listing' })
  async getAuditLogs(
    @Query('companyId') companyId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.settingsService.getAuditLogs({ companyId, search, page: page ? parseInt(page, 10) : 1, limit: limit ? parseInt(limit, 10) : 20 });
  }

  // ── Users (system admin) ──────────────────────────────────────────────────

  @Get('users')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Paginated user listing for system admin' })
  async adminListUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.settingsService.adminListUsers({ page: page ? parseInt(page, 10) : 1, limit: limit ? parseInt(limit, 10) : 20, search });
  }

  @Post('users/invite')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Invite a user (system admin)' })
  async adminInviteUser(@Body() body: Record<string, unknown>) {
    return this.settingsService.adminInviteUser(body);
  }

  @Patch('users/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a user (system admin)' })
  async adminUpdateUser(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.settingsService.adminUpdateUser(id, body);
  }

  @Delete('users/:id')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a user (system admin)' })
  async adminRemoveUser(@Param('id') id: string) {
    return this.settingsService.adminRemoveUser(id);
  }

  // ── Security Policy (ABAC per-tenant config) ─────────────────────────────

  @Get('security-policy')
  @Permissions('settings:read', 'role_permissions:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get the tenant ABAC security policy' })
  async getSecurityPolicy(@Query('companyId') companyId?: string) {
    return this.settingsService.getSecurityPolicy(companyId);
  }

  @Patch('security-policy')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write', 'role_permissions:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update the tenant ABAC security policy' })
  async saveSecurityPolicy(
    @Body(new ValidationPipe({ transform: true, whitelist: true })) body: SaveSecurityPolicyDto,
    @Request() req: any,
  ) {
    const actor = { userId: req.user?.userId, role: req.user?.role };
    return this.settingsService.saveSecurityPolicy(body, actor);
  }

  @Get('security-policy/history')
  @Permissions('settings:read', 'role_permissions:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get policy change history and recent access-denial events' })
  async getSecurityPolicyHistory(
    @Query('companyId') companyId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.settingsService.getSecurityPolicyHistory(companyId, limit ? parseInt(limit, 10) : 20);
  }

  @Post('security-policy/test')
  @Throttle(THROTTLE_TTL_MS, 20)
  @Permissions('settings:read', 'role_permissions:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Simulate ABAC policy enforcement against a test payload' })
  async testSecurityPolicy(
    @Body(new ValidationPipe({ transform: true, whitelist: true })) body: TestSecurityPolicyDto,
  ) {
    return this.settingsService.testSecurityPolicy(body);
  }

  @Get('security-policy/all')
  @Roles('SPURADMIN', 'SUPERADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Super-admin: list all companies with their policy summary and denial counts' })
  async getAllSecurityPolicies() {
    return this.settingsService.getAllSecurityPolicies();
  }

  @Delete('security-policy')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write', 'role_permissions:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset (clear) the entire security policy for a company' })
  async resetSecurityPolicy(
    @Query('companyId') companyId?: string,
    @Request() req: any = {},
  ) {
    const actor = { userId: req.user?.userId, role: req.user?.role };
    return this.settingsService.resetSecurityPolicy(companyId, actor);
  }

  @Post('security-policy/check-role')
  @Throttle(THROTTLE_TTL_MS, 30)
  @Permissions('settings:read', 'role_permissions:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Full ABAC enforcement decision chain for a (role, permissions, context) triple',
  })
  async checkRoleAccess(
    @Body() body: {
      role: string;
      permissions?: string[];
      companyId?: string | null;
      ipAddress?: string;
      requestTime?: string;
      mfaVerified?: boolean;
      mfaEnrolled?: boolean;
      resourceOwnerId?: string;
      requestorUserId?: string;
    },
  ) {
    const result = await this.accessPolicyService.checkRoleAccess({ ...body, permissions: body.permissions ?? [] });
    return { success: true, data: result };
  }

  // ── Company settings ──────────────────────────────────────────────────────

  @Get('company')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get company-scoped settings' })
  async getCompanySettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getCompanySettings(companyId);
  }

  @Patch('company')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update company-scoped settings' })
  async updateCompanySettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateCompanySettings(body);
  }

  @Post('company/bulk')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk-update company-scoped settings' })
  async bulkUpdateCompanySettings(@Body() body: { companyId: string; values: Record<string, string> }) {
    return this.settingsService.bulkUpdateCompanySettings(body.companyId, body.values);
  }

  // ── Localization settings ─────────────────────────────────────────────────

  @Get('localization')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get localization settings (timezone, locale)' })
  async getLocalizationSettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('localization', companyId);
  }

  @Patch('localization')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update localization settings' })
  async updateLocalizationSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('localization', body);
  }

  // ── Defaults settings ─────────────────────────────────────────────────────

  @Get('defaults')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get defaults settings (bank account, tax, currency)' })
  async getDefaultsSettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('defaults', companyId);
  }

  @Patch('defaults')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update defaults settings' })
  async updateDefaultsSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('defaults', body);
  }

  // ── System settings ───────────────────────────────────────────────────────

  @Get('system')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get system-level settings' })
  async getSystemSettings() {
    return this.settingsService.getScopedSettings('system');
  }

  @Patch('system')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update system-level settings' })
  async updateSystemSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('system', body);
  }

  @Get('system-info')
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get system runtime info' })
  async getSystemInfo() {
    return this.settingsService.getSystemInfo();
  }

  @Post('maintenance')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Roles('ADMIN', 'SUPERADMIN', 'SPURADMIN')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle maintenance mode' })
  async setMaintenanceMode(@Body() body: { enabled: boolean }) {
    return this.settingsService.setMaintenanceMode(body.enabled);
  }

  // ── Integrations settings ─────────────────────────────────────────────────

  @Get('integrations')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get integrations settings' })
  async getIntegrationsSettings() {
    return this.settingsService.getScopedSettings('integrations');
  }

  @Patch('integrations')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update integrations settings' })
  async updateIntegrationsSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('integrations', body);
  }

  // ── Security settings (non-ABAC, general) ────────────────────────────────

  @Get('security')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get security settings' })
  async getSecuritySettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('security', companyId);
  }

  @Patch('security')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update security settings' })
  async updateSecuritySettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('security', body);
  }

  // ── Tax settings ──────────────────────────────────────────────────────────

  @Get('taxes')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get tax settings' })
  async getTaxSettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('taxes', companyId);
  }

  @Patch('taxes')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update tax settings' })
  async updateTaxSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('taxes', body);
  }

  // ── Invoice settings ──────────────────────────────────────────────────────

  @Get('invoice')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get invoice settings' })
  async getInvoiceSettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('invoice', companyId);
  }

  @Patch('invoice')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update invoice settings' })
  async updateInvoiceSettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('invoice', body);
  }

  // ── Currency settings ─────────────────────────────────────────────────────

  @Get('currency')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get currency settings' })
  async getCurrencySettings(@Query('companyId') companyId?: string) {
    return this.settingsService.getScopedSettings('currency', companyId);
  }

  @Patch('currency')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update currency settings' })
  async updateCurrencySettings(@Body() body: Record<string, unknown>) {
    return this.settingsService.updateScopedSettings('currency', body);
  }

  // ── Module enable / disable / check ──────────────────────────────────────

  @Post('modules/enable')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enable a module for a company', deprecated: true })
  async enableModule(@Body() body: { companyId: string; moduleKey: string; defaults?: Record<string, string> }) {
    return this.settingsService.enableModule(body.companyId, body.moduleKey, body.defaults);
  }

  @Post('modules/disable')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Disable a module for a company', deprecated: true })
  async disableModule(@Body() body: { companyId: string; moduleKey: string }) {
    return this.settingsService.disableModule(body.companyId, body.moduleKey);
  }

  @Get('modules/check')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check whether a module is enabled for a company' })
  async checkModule(@Query('companyId') companyId: string, @Query('moduleKey') moduleKey: string) {
    return this.settingsService.checkModule(companyId, moduleKey);
  }

  // ── Settings catalog — categories ─────────────────────────────────────────

  @Get('catalog/categories')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List setting categories' })
  async listCatalogCategories() {
    return this.settingsService.listCatalogCategories();
  }

  @Get('catalog/categories/:key')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a single setting category' })
  async getCatalogCategory(@Param('key') key: string) {
    return this.settingsService.getCatalogCategory(key);
  }

  @Post('catalog/categories')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a setting category' })
  async createCatalogCategory(@Body() body: { key: string; name: string; description?: string; icon?: string }) {
    return this.settingsService.createCatalogCategory(body);
  }

  @Patch('catalog/categories/:key')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a setting category' })
  async updateCatalogCategory(@Param('key') key: string, @Body() body: Record<string, unknown>) {
    return this.settingsService.updateCatalogCategory(key, body);
  }

  @Delete('catalog/categories/:key')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a setting category' })
  async deleteCatalogCategory(@Param('key') key: string) {
    return this.settingsService.deleteCatalogCategory(key);
  }

  // ── Settings catalog — groups ─────────────────────────────────────────────

  @Get('catalog/groups')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List setting groups' })
  async listCatalogGroups(@Query('categoryKey') categoryKey?: string) {
    return this.settingsService.listCatalogGroups(categoryKey);
  }

  @Post('catalog/groups')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a setting group' })
  async createCatalogGroup(@Body() body: { categoryId: string; key: string; name: string; description?: string }) {
    return this.settingsService.createCatalogGroup(body);
  }

  @Patch('catalog/groups/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a setting group' })
  async updateCatalogGroup(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.settingsService.updateCatalogGroup(id, body);
  }

  @Delete('catalog/groups/:id')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a setting group' })
  async deleteCatalogGroup(@Param('id') id: string) {
    return this.settingsService.deleteCatalogGroup(id);
  }

  // ── Settings catalog — definitions ────────────────────────────────────────

  @Get('catalog/definitions')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List setting definitions' })
  async listCatalogDefinitions(@Query('module') module?: string) {
    return this.settingsService.listCatalogDefinitions(module);
  }

  @Get('catalog/definitions/category/:categoryKey')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List definitions by category' })
  async listCatalogDefinitionsByCategory(@Param('categoryKey') categoryKey: string) {
    return this.settingsService.listCatalogDefinitions(undefined, categoryKey);
  }

  @Post('catalog/definitions')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a setting definition' })
  async createCatalogDefinition(@Body() body: Record<string, unknown>) {
    return this.settingsService.createCatalogDefinition(body);
  }

  @Patch('catalog/definitions/:id')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a setting definition' })
  async updateCatalogDefinition(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.settingsService.updateCatalogDefinition(id, body);
  }

  @Delete('catalog/definitions/:id')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a setting definition' })
  async deleteCatalogDefinition(@Param('id') id: string) {
    return this.settingsService.deleteCatalogDefinition(id);
  }

  // ── Settings catalog — values ─────────────────────────────────────────────

  @Get('catalog/values')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all setting values (key→value map)' })
  async getCatalogValues(@Query('companyId') companyId?: string) {
    return this.settingsService.getCatalogValues(companyId);
  }

  @Get('catalog/values/:key')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a single setting value' })
  async getCatalogValue(@Param('key') key: string, @Query('companyId') companyId?: string) {
    return this.settingsService.getCatalogValue(key, companyId);
  }

  @Patch('catalog/values')
  @Throttle(THROTTLE_TTL_MS, 20)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a single setting value' })
  async updateCatalogValue(
    @Query('companyId') companyId: string | undefined,
    @Body() body: { key: string; value: string; companyId?: string },
  ) {
    return this.settingsService.upsertCatalogValue(body.key, body.value, body.companyId ?? companyId);
  }

  @Put('catalog/values/bulk')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk-update setting values' })
  async bulkUpdateCatalogValues(@Body() body: { values: Record<string, string>; companyId?: string }) {
    return this.settingsService.bulkUpdateCatalogValues(body.values, body.companyId);
  }

  @Post('catalog/reset')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset setting values to defaults for a company' })
  async resetCatalogValues(@Query('companyId') companyId?: string) {
    return this.settingsService.resetCatalogValues(companyId);
  }

  // ── Settings catalog — options ────────────────────────────────────────────

  @Get('catalog/options')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get options for a specific setting' })
  async getCatalogOptions(@Query('key') key: string) {
    return this.settingsService.getCatalogOptions(key);
  }

  // ── Settings catalog — single definition by key ───────────────────────────

  @Get('catalog/:key')
  @Permissions('settings:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a single setting definition by key' })
  async getCatalogSetting(@Param('key') key: string, @Query('companyId') companyId?: string) {
    return this.settingsService.getCatalogSetting(key, companyId);
  }

  @Patch('catalog/:key')
  @Throttle(THROTTLE_TTL_MS, 20)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a setting definition by key' })
  async updateCatalogSetting(
    @Param('key') key: string,
    @Body() body: { value: string; companyId?: string },
  ) {
    return this.settingsService.upsertCatalogValue(key, body.value, body.companyId);
  }

  @Post('catalog')
  @Throttle(THROTTLE_TTL_MS, 10)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a setting definition' })
  async createCatalogSetting(@Body() body: Record<string, unknown>) {
    return this.settingsService.createCatalogDefinition(body);
  }

  @Delete('catalog/:key')
  @Throttle(THROTTLE_TTL_MS, 5)
  @Permissions('settings:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a setting definition by key' })
  async deleteCatalogSetting(@Param('key') key: string) {
    return this.settingsService.deleteCatalogDefinitionByKey(key);
  }
}
