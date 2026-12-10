import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service';

export interface DynamicFormSchema {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string;
  sector: string | null;
  countryCode: string | null;
  version: string;
  schemaJson: Record<string, unknown>;
  uiSchemaJson: Record<string, unknown> | null;
  isActive: boolean;
  isSystem: boolean;
}

export interface FormRenderContext {
  companyId: string;
  entityType: string;
  entityId?: string;
  sector?: string;
  countryCode?: string;
  locale?: string;
}

export interface RenderedForm {
  schema: Record<string, unknown>;
  uiSchema: Record<string, unknown>;
  initialValues: Record<string, unknown>;
  customFields: Array<{
    key: string;
    label: string;
    type: string;
    required: boolean;
    options?: string[];
    placeholder?: string;
    hint?: string;
    width?: string;
  }>;
}

export interface FormSubmissionData {
  schemaKey: string;
  companyId: string;
  entityType: string;
  entityId?: string;
  data: Record<string, unknown>;
  submittedBy: string;
}

export interface FormValidationResult {
  valid: boolean;
  errors: Record<string, string[]>;
  warnings: Record<string, string[]>;
}

@Injectable()
export class DynamicFormEngineService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get a form schema by key, with optional sector/country filtering.
   */
  async getFormSchema(
    key: string,
    sector?: string,
    countryCode?: string,
  ): Promise<DynamicFormSchema | null> {
    const where: Record<string, unknown> = { key, isActive: true };

    // Try exact match first (sector + country)
    if (sector && countryCode) {
      const exact = await this.prisma.dynamicFormSchema.findFirst({
        where: { key, sector, countryCode, isActive: true },
      });
      if (exact) return this.mapSchema(exact);
    }

    // Try sector match
    if (sector) {
      const sectorMatch = await this.prisma.dynamicFormSchema.findFirst({
        where: { key, sector, countryCode: null, isActive: true },
      });
      if (sectorMatch) return this.mapSchema(sectorMatch);
    }

    // Try country match
    if (countryCode) {
      const countryMatch = await this.prisma.dynamicFormSchema.findFirst({
        where: { key, sector: null, countryCode, isActive: true },
      });
      if (countryMatch) return this.mapSchema(countryMatch);
    }

    // Fall back to global (no sector, no country)
    const global = await this.prisma.dynamicFormSchema.findFirst({
      where: { key, sector: null, countryCode: null, isActive: true },
    });
    if (global) return this.mapSchema(global);

    return null;
  }

  /**
   * Get all form schemas for a category, optionally filtered by sector/country.
   */
  async getFormSchemasByCategory(
    category: string,
    sector?: string,
    countryCode?: string,
  ): Promise<DynamicFormSchema[]> {
    const where: Record<string, unknown> = { category, isActive: true };

    const schemas = await this.prisma.dynamicFormSchema.findMany({
      where,
      orderBy: [{ sector: 'asc' }, { countryCode: 'asc' }, { version: 'desc' }],
    });

    // Filter and deduplicate by key (prefer sector+country > sector > country > global)
    const seen = new Set<string>();
    const result: DynamicFormSchema[] = [];

    for (const schema of schemas) {
      const matchSector = schema.sector === sector || schema.sector === null;
      const matchCountry = schema.countryCode === countryCode || schema.countryCode === null;

      if (matchSector && matchCountry) {
        const dedupeKey = schema.key;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          result.push(this.mapSchema(schema));
        }
      }
    }

    return result;
  }

  /**
   * Render a form for a specific context (company, entity type, etc.).
   * Merges the base schema with company-specific custom fields.
   */
  async renderForm(context: FormRenderContext): Promise<RenderedForm> {
    const { companyId, entityType, entityId, sector, countryCode, locale = 'en' } = context;

    // Get the base form schema for this entity type
    const baseSchema = await this.getFormSchema(entityType, sector, countryCode);
    if (!baseSchema) {
      throw new NotFoundException(`Form schema "${entityType}" not found`);
    }

    // Get company-specific custom fields for this feature/entity
    const customFields = await this.prisma.customField.findMany({
      where: {
        companyId,
        feature: entityType,
        isActive: true,
      },
      orderBy: { sortOrder: 'asc' },
    });

    // Build initial values from existing entity data
    let initialValues: Record<string, unknown> = {};
    if (entityId) {
      initialValues = await this.getEntityInitialValues(entityType, entityId, companyId);
    }

    // Merge custom fields into the schema
    const mergedSchema = this.mergeCustomFieldsIntoSchema(
      baseSchema.schemaJson,
      customFields,
    );

    // Build UI schema with custom fields
    const uiSchema = this.buildUiSchema(
      baseSchema.uiSchemaJson || {},
      customFields,
    );

    // Convert custom fields to render format
    const renderCustomFields = customFields.map((cf) => ({
      key: cf.id,
      label: cf.label,
      type: cf.type,
      required: cf.isRequired,
      options: cf.options ? JSON.parse(cf.options) : undefined,
      placeholder: cf.placeholder,
      hint: cf.hint,
      width: cf.width || 'full',
    }));

    return {
      schema: mergedSchema,
      uiSchema,
      initialValues,
      customFields: renderCustomFields,
    };
  }

  /**
   * Validate form data against a schema.
   */
  async validateFormData(
    schemaKey: string,
    data: Record<string, unknown>,
    sector?: string,
    countryCode?: string,
  ): Promise<FormValidationResult> {
    const schema = await this.getFormSchema(schemaKey, sector, countryCode);
    if (!schema) {
      throw new NotFoundException(`Form schema "${schemaKey}" not found`);
    }

    // Use a JSON Schema validator (e.g., AJV)
    // For now, return basic structure - in production, use AJV
    return this.basicValidate(schema.schemaJson, data);
  }

  /**
   * Save form submission data.
   */
  async saveFormSubmission(input: FormSubmissionData): Promise<void> {
    const { schemaKey, companyId, entityType, entityId, data, submittedBy } = input;

    // Validate before saving
    const validation = await this.validateFormData(schemaKey, data);
    if (!validation.valid) {
      throw new BadRequestException('Form validation failed', {
        cause: validation.errors,
      });
    }

    // Store as custom field values
    for (const [key, value] of Object.entries(data)) {
      await this.prisma.customFieldValue.upsert({
        where: { customFieldId_entityId: { customFieldId: key, entityId: entityId || 'global' } },
        create: {
          customFieldId: key,
          entityId: entityId || 'global',
          value: typeof value === 'string' ? value : JSON.stringify(value),
          companyId,
        },
        update: {
          value: typeof value === 'string' ? value : JSON.stringify(value),
        },
      });
    }

    // Also store full submission as JSON for audit trail
    await this.prisma.settingValue.upsert({
      where: {
        key_companyId: {
          key: `form_submission_${schemaKey}_${entityType}_${entityId || 'new'}`,
          companyId,
        },
      },
      create: {
        key: `form_submission_${schemaKey}_${entityType}_${entityId || 'new'}`,
        value: JSON.stringify({
          schemaKey,
          entityType,
          entityId,
          data,
          submittedBy,
          submittedAt: new Date().toISOString(),
        }),
        companyId,
        scope: 'company',
        type: 'json',
      },
      update: {
        value: JSON.stringify({
          schemaKey,
          entityType,
          entityId,
          data,
          submittedBy,
          submittedAt: new Date().toISOString(),
        }),
      },
    });
  }

  /**
   * Create or update a dynamic form schema (admin only).
   */
  async upsertFormSchema(input: {
    key: string;
    name: string;
    description?: string;
    category: string;
    sector?: string;
    countryCode?: string;
    version?: string;
    schemaJson: Record<string, unknown>;
    uiSchemaJson?: Record<string, unknown>;
    isSystem?: boolean;
  }): Promise<DynamicFormSchema> {
    const schema = await this.prisma.dynamicFormSchema.upsert({
      where: { key: input.key },
      create: {
        key: input.key,
        name: input.name,
        description: input.description,
        category: input.category,
        sector: input.sector,
        countryCode: input.countryCode,
        version: input.version || '1.0',
        schemaJson: JSON.stringify(input.schemaJson),
        uiSchemaJson: input.uiSchemaJson ? JSON.stringify(input.uiSchemaJson) : null,
        isSystem: input.isSystem || false,
        isActive: true,
      },
      update: {
        name: input.name,
        description: input.description,
        category: input.category,
        sector: input.sector,
        countryCode: input.countryCode,
        version: input.version || '1.0',
        schemaJson: JSON.stringify(input.schemaJson),
        uiSchemaJson: input.uiSchemaJson ? JSON.stringify(input.uiSchemaJson) : null,
        isSystem: input.isSystem || false,
      },
    });

    return this.mapSchema(schema);
  }

  /**
   * Seed default form schemas for common tax/compliance forms.
   */
  async seedDefaultFormSchemas(): Promise<void> {
    const defaultSchemas = [
      // VAT Return Form (Ethiopia)
      {
        key: 'vat_return_et',
        name: 'VAT Return (Ethiopia)',
        description: 'Monthly VAT return for Ethiopian taxpayers',
        category: 'TAX_FORM',
        sector: null,
        countryCode: 'ET',
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'VAT Return',
          properties: {
            period: { type: 'string', format: 'month', title: 'Tax Period' },
            outputVat: { type: 'number', title: 'Output VAT', minimum: 0 },
            inputVat: { type: 'number', title: 'Input VAT', minimum: 0 },
            netVatPayable: { type: 'number', title: 'Net VAT Payable' },
            totalSales: { type: 'number', title: 'Total Sales', minimum: 0 },
            exemptSales: { type: 'number', title: 'Exempt Sales', minimum: 0 },
            zeroRatedSales: { type: 'number', title: 'Zero-Rated Sales', minimum: 0 },
            adjustments: { type: 'number', title: 'Adjustments' },
          },
          required: ['period', 'outputVat', 'inputVat', 'totalSales'],
        },
        uiSchemaJson: {
          period: { 'ui:widget': 'monthpicker' },
          outputVat: { 'ui:widget': 'currency' },
          inputVat: { 'ui:widget': 'currency' },
          netVatPayable: { 'ui:widget': 'currency', 'ui:readonly': true },
          totalSales: { 'ui:widget': 'currency' },
          exemptSales: { 'ui:widget': 'currency' },
          zeroRatedSales: { 'ui:widget': 'currency' },
          adjustments: { 'ui:widget': 'currency' },
        },
      },
      // Schedule C Declaration
      {
        key: 'schedule_c_declaration',
        name: 'Schedule C - Business Income Tax Declaration',
        description: 'Annual business income tax declaration (Proc. 1395/2025)',
        category: 'TAX_FORM',
        sector: null,
        countryCode: 'ET',
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'Schedule C Declaration',
          properties: {
            year: { type: 'integer', title: 'Tax Year', minimum: 2020 },
            sector: { type: 'string', enum: ['GENERAL_COMMERCIAL', 'BANK', 'INSURANCE'] },
            formType: { type: 'string', enum: ['SECTOR_BASED', 'CONSOLIDATED'] },
            taxpayerInfo: { type: 'object', title: 'Taxpayer Information' },
            lines: { type: 'object', title: 'Declaration Lines' },
          },
          required: ['year', 'sector', 'formType', 'taxpayerInfo'],
        },
        uiSchemaJson: {
          year: { 'ui:widget': 'number' },
          sector: { 'ui:widget': 'select' },
          formType: { 'ui:widget': 'radio' },
        },
      },
      // Withholding Tax Certificate
      {
        key: 'wht_certificate',
        name: 'Withholding Tax Certificate',
        description: 'WHT certificate for suppliers/vendors',
        category: 'TAX_FORM',
        sector: null,
        countryCode: 'ET',
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'WHT Certificate',
          properties: {
            certificateNumber: { type: 'string', title: 'Certificate Number' },
            supplierName: { type: 'string', title: 'Supplier Name' },
            supplierTin: { type: 'string', title: 'Supplier TIN' },
            period: { type: 'string', format: 'month', title: 'Period' },
            whtType: { type: 'string', enum: ['GOODS', 'SERVICES', 'SERVICES_NR', 'RENT'] },
            grossAmount: { type: 'number', title: 'Gross Amount', minimum: 0 },
            whtRate: { type: 'number', title: 'WHT Rate (%)', minimum: 0, maximum: 100 },
            whtAmount: { type: 'number', title: 'WHT Amount', minimum: 0 },
          },
          required: ['certificateNumber', 'supplierName', 'supplierTin', 'period', 'whtType', 'grossAmount', 'whtRate', 'whtAmount'],
        },
        uiSchemaJson: {
          whtType: { 'ui:widget': 'select' },
          grossAmount: { 'ui:widget': 'currency' },
          whtRate: { 'ui:widget': 'percentage' },
          whtAmount: { 'ui:widget': 'currency' },
        },
      },
      // Customs Declaration
      {
        key: 'customs_declaration',
        name: 'Customs Declaration',
        description: 'Import/Export customs declaration form',
        category: 'COMPLIANCE',
        sector: 'import_export',
        countryCode: 'ET',
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'Customs Declaration',
          properties: {
            declarationNumber: { type: 'string', title: 'Declaration Number' },
            declarationType: { type: 'string', enum: ['IMPORT', 'EXPORT', 'TRANSIT'] },
            hsCode: { type: 'string', title: 'HS Code', pattern: '^\\d{8,10}$' },
            description: { type: 'string', title: 'Goods Description' },
            quantity: { type: 'number', title: 'Quantity', minimum: 0 },
            unitOfMeasure: { type: 'string', title: 'Unit of Measure' },
            customsValue: { type: 'number', title: 'Customs Value (ETB)', minimum: 0 },
            customsDutyRate: { type: 'number', title: 'Customs Duty Rate (%)', minimum: 0, maximum: 100 },
            customsDutyAmount: { type: 'number', title: 'Customs Duty Amount', minimum: 0 },
            vatAmount: { type: 'number', title: 'VAT Amount', minimum: 0 },
            exciseAmount: { type: 'number', title: 'Excise Amount', minimum: 0 },
            countryOfOrigin: { type: 'string', title: 'Country of Origin' },
            portOfEntry: { type: 'string', title: 'Port of Entry' },
          },
          required: ['declarationNumber', 'declarationType', 'hsCode', 'description', 'quantity', 'customsValue'],
        },
        uiSchemaJson: {
          declarationType: { 'ui:widget': 'select' },
          hsCode: { 'ui:widget': 'text', 'ui:placeholder': '8-10 digit HS code' },
          customsValue: { 'ui:widget': 'currency' },
          customsDutyRate: { 'ui:widget': 'percentage' },
          customsDutyAmount: { 'ui:widget': 'currency' },
          vatAmount: { 'ui:widget': 'currency' },
          exciseAmount: { 'ui:widget': 'currency' },
        },
      },
      // Payroll Tax Declaration (PIT)
      {
        key: 'pit_declaration',
        name: 'Personal Income Tax Declaration',
        description: 'Monthly PIT declaration for employees',
        category: 'TAX_FORM',
        sector: null,
        countryCode: 'ET',
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'PIT Declaration',
          properties: {
            period: { type: 'string', format: 'month', title: 'Period' },
            employerTin: { type: 'string', title: 'Employer TIN' },
            totalEmployees: { type: 'integer', title: 'Total Employees', minimum: 0 },
            totalGrossSalary: { type: 'number', title: 'Total Gross Salary', minimum: 0 },
            totalTaxableIncome: { type: 'number', title: 'Total Taxable Income', minimum: 0 },
            totalPit: { type: 'number', title: 'Total PIT', minimum: 0 },
            employees: {
              type: 'array',
              title: 'Employee Details',
              items: {
                type: 'object',
                properties: {
                  employeeId: { type: 'string' },
                  employeeName: { type: 'string' },
                  tin: { type: 'string' },
                  grossSalary: { type: 'number' },
                  taxableIncome: { type: 'number' },
                  pitAmount: { type: 'number' },
                },
                required: ['employeeId', 'employeeName', 'grossSalary', 'pitAmount'],
              },
            },
          },
          required: ['period', 'employerTin', 'totalEmployees', 'totalGrossSalary', 'totalPit', 'employees'],
        },
        uiSchemaJson: {
          period: { 'ui:widget': 'monthpicker' },
          totalGrossSalary: { 'ui:widget': 'currency' },
          totalTaxableIncome: { 'ui:widget': 'currency' },
          totalPit: { 'ui:widget': 'currency' },
          employees: { 'ui:widget': 'table' },
        },
      },
      // Employee Onboarding Form
      {
        key: 'employee_onboarding',
        name: 'Employee Onboarding Form',
        description: 'New hire information collection',
        category: 'ONBOARDING',
        sector: null,
        countryCode: null,
        version: '1.0',
        schemaJson: {
          type: 'object',
          title: 'Employee Onboarding',
          properties: {
            firstName: { type: 'string', title: 'First Name' },
            lastName: { type: 'string', title: 'Last Name' },
            email: { type: 'string', format: 'email', title: 'Email' },
            phone: { type: 'string', title: 'Phone' },
            nationalId: { type: 'string', title: 'National ID' },
            dateOfBirth: { type: 'string', format: 'date', title: 'Date of Birth' },
            gender: { type: 'string', enum: ['MALE', 'FEMALE', 'OTHER'] },
            maritalStatus: { type: 'string', enum: ['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'] },
            address: { type: 'string', title: 'Address' },
            bankAccount: { type: 'string', title: 'Bank Account Number' },
            bankName: { type: 'string', title: 'Bank Name' },
            emergencyContact: { type: 'string', title: 'Emergency Contact' },
            emergencyPhone: { type: 'string', title: 'Emergency Phone' },
            department: { type: 'string', title: 'Department' },
            designation: { type: 'string', title: 'Designation' },
            startDate: { type: 'string', format: 'date', title: 'Start Date' },
            baseSalary: { type: 'number', title: 'Base Salary', minimum: 0 },
          },
          required: ['firstName', 'lastName', 'email', 'nationalId', 'dateOfBirth', 'startDate', 'baseSalary'],
        },
        uiSchemaJson: {
          email: { 'ui:widget': 'email' },
          dateOfBirth: { 'ui:widget': 'datepicker' },
          startDate: { 'ui:widget': 'datepicker' },
          baseSalary: { 'ui:widget': 'currency' },
          gender: { 'ui:widget': 'radio' },
          maritalStatus: { 'ui:widget': 'select' },
        },
      },
    ];

    for (const schema of defaultSchemas) {
      await this.prisma.dynamicFormSchema.upsert({
        where: { key: schema.key },
        create: {
          ...schema,
          schemaJson: JSON.stringify(schema.schemaJson),
          uiSchemaJson: schema.uiSchemaJson ? JSON.stringify(schema.uiSchemaJson) : null,
        },
        update: {
          name: schema.name,
          description: schema.description,
          category: schema.category,
          sector: schema.sector,
          countryCode: schema.countryCode,
          version: schema.version,
          schemaJson: JSON.stringify(schema.schemaJson),
          uiSchemaJson: schema.uiSchemaJson ? JSON.stringify(schema.uiSchemaJson) : null,
        },
      });
    }
  }

  /**
   * Map Prisma schema to internal type.
   */
  private mapSchema(schema: any): DynamicFormSchema {
    return {
      id: schema.id,
      key: schema.key,
      name: schema.name,
      description: schema.description,
      category: schema.category,
      sector: schema.sector,
      countryCode: schema.countryCode,
      version: schema.version,
      schemaJson: JSON.parse(schema.schemaJson),
      uiSchemaJson: schema.uiSchemaJson ? JSON.parse(schema.uiSchemaJson) : null,
      isActive: schema.isActive,
      isSystem: schema.isSystem,
    };
  }

  /**
   * Get initial values for an entity from existing data.
   */
  private async getEntityInitialValues(
    entityType: string,
    entityId: string,
    companyId: string,
  ): Promise<Record<string, unknown>> {
    // This would fetch from the appropriate model based on entityType
    // For now, return empty - implement based on your models
    const customFieldValues = await this.prisma.customFieldValue.findMany({
      where: {
        entityId,
        companyId,
      },
    });

    const values: Record<string, unknown> = {};
    for (const cfv of customFieldValues) {
      values[cfv.customFieldId] = cfv.value;
    }

    return values;
  }

  /**
   * Merge custom fields into the base JSON schema.
   */
  private mergeCustomFieldsIntoSchema(
    baseSchema: Record<string, unknown>,
    customFields: Array<{ id: string; label: string; type: string; isRequired: boolean; options?: string | null }>,
  ): Record<string, unknown> {
    const merged = JSON.parse(JSON.stringify(baseSchema));

    if (!merged.properties) {
      merged.properties = {};
    }

    for (const cf of customFields) {
      const fieldSchema = this.customFieldTypeToJsonSchema(cf.type, cf.options);
      merged.properties[cf.id] = {
        ...fieldSchema,
        title: cf.label,
      };

      if (cf.isRequired) {
        if (!merged.required) merged.required = [];
        if (!merged.required.includes(cf.id)) {
          merged.required.push(cf.id);
        }
      }
    }

    return merged;
  }

  /**
   * Build UI schema with custom fields.
   */
  private buildUiSchema(
    baseUiSchema: Record<string, unknown>,
    customFields: Array<{ id: string; type: string; placeholder?: string | null; hint?: string | null; width?: string | null }>,
  ): Record<string, unknown> {
    const uiSchema = JSON.parse(JSON.stringify(baseUiSchema || {}));

    for (const cf of customFields) {
      uiSchema[cf.id] = {
        'ui:placeholder': cf.placeholder,
        'ui:help': cf.hint,
        'ui:options': { width: cf.width || 'full' },
      };

      // Add widget hints based on type
      switch (cf.type) {
        case 'DATE':
        case 'DATETIME':
          uiSchema[cf.id]['ui:widget'] = 'datepicker';
          break;
        case 'EMAIL':
          uiSchema[cf.id]['ui:widget'] = 'email';
          break;
        case 'SELECT':
        case 'MULTISELECT':
          uiSchema[cf.id]['ui:widget'] = cf.type === 'MULTISELECT' ? 'multiselect' : 'select';
          break;
        case 'NUMBER':
          uiSchema[cf.id]['ui:widget'] = 'number';
          break;
        case 'CHECKBOX':
        case 'TOGGLE':
          uiSchema[cf.id]['ui:widget'] = 'checkbox';
          break;
        case 'TEXTAREA':
          uiSchema[cf.id]['ui:widget'] = 'textarea';
          break;
      }
    }

    return uiSchema;
  }

  /**
   * Convert custom field type to JSON Schema.
   */
  private customFieldTypeToJsonSchema(
    type: string,
    options?: string | null,
  ): Record<string, unknown> {
    const parsedOptions = options ? JSON.parse(options) : [];

    switch (type) {
      case 'TEXT':
        return { type: 'string' };
      case 'TEXTAREA':
        return { type: 'string', maxLength: 5000 };
      case 'NUMBER':
        return { type: 'number' };
      case 'DATE':
        return { type: 'string', format: 'date' };
      case 'TIME':
        return { type: 'string', format: 'time' };
      case 'DATETIME':
        return { type: 'string', format: 'date-time' };
      case 'SELECT':
        return { type: 'string', enum: parsedOptions };
      case 'MULTISELECT':
        return { type: 'array', items: { type: 'string', enum: parsedOptions } };
      case 'CHECKBOX':
        return { type: 'boolean' };
      case 'TOGGLE':
        return { type: 'boolean' };
      case 'EMAIL':
        return { type: 'string', format: 'email' };
      case 'PHONE':
        return { type: 'string', pattern: '^\\+?[1-9]\\d{1,14}$' };
      case 'URL':
        return { type: 'string', format: 'uri' };
      default:
        return { type: 'string' };
    }
  }

  /**
   * Basic validation without AJV (fallback).
   */
  private basicValidate(
    schema: Record<string, unknown>,
    data: Record<string, unknown>,
  ): FormValidationResult {
    const errors: Record<string, string[]> = {};
    const warnings: Record<string, string[]> = {};

    const required = (schema.required as string[]) || [];
    const properties = (schema.properties as Record<string, unknown>) || {};

    // Check required fields
    for (const field of required) {
      if (!(field in data) || data[field] === '' || data[field] === null) {
        errors[field] = errors[field] || [];
        errors[field].push('This field is required');
      }
    }

    // Type checking
    for (const [key, value] of Object.entries(data)) {
      const prop = properties[key] as Record<string, unknown> | undefined;
      if (!prop) continue;

      const type = prop.type as string;
      if (type === 'number' && typeof value !== 'number') {
        errors[key] = errors[key] || [];
        errors[key].push('Must be a number');
      } else if (type === 'string' && typeof value !== 'string') {
        errors[key] = errors[key] || [];
        errors[key].push('Must be a string');
      } else if (type === 'boolean' && typeof value !== 'boolean') {
        errors[key] = errors[key] || [];
        errors[key].push('Must be a boolean');
      }

      // Format validation
      const format = prop.format as string | undefined;
      if (format === 'email' && typeof value === 'string' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        errors[key] = errors[key] || [];
        errors[key].push('Invalid email format');
      }
      if (format === 'date' && typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        errors[key] = errors[key] || [];
        errors[key].push('Invalid date format (YYYY-MM-DD)');
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      warnings,
    };
  }
}