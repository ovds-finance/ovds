import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChartOfAccounts, ChartOfAccountsAccount } from '../entities/chart-of-accounts.entity.js';
import { ChartOfAccountsDto } from '../dtos/index.js';

@Injectable()
export class ChartOfAccountsService {
  constructor(
    @InjectRepository(ChartOfAccounts)
    private readonly coaRepository: Repository<ChartOfAccounts>,
    @InjectRepository(ChartOfAccountsAccount)
    private readonly coaAccountRepository: Repository<ChartOfAccountsAccount>,
  ) {}

  async create(dto: ChartOfAccountsDto): Promise<ChartOfAccounts> {
    // Deactivate current default if this is set as default
    if (dto.isDefault) {
      await this.coaRepository.update({ isDefault: true, companyId: dto.companyId }, { isDefault: false });
    }

    const coa = this.coaRepository.create({
      name: dto.name,
      description: dto.description,
      isDefault: dto.isDefault || false,
      companyId: dto.companyId,
    });
    const savedCoa = await this.coaRepository.save(coa);

    // Create accounts
    const accounts = dto.accounts.map((acc) => this.coaAccountRepository.create({
      ...acc,
      chartOfAccountsId: savedCoa.id,
    }));
    await this.coaAccountRepository.save(accounts);

    return this.findOne(savedCoa.id);
  }

  async findAll(): Promise<ChartOfAccounts[]> {
    return this.coaRepository.find({
      relations: { accounts: true },
      order: { createdAt: 'DESC' },
    });
  }

  async getActive(): Promise<ChartOfAccounts | null> {
    return this.coaRepository.findOne({
      where: { isActive: true },
      relations: { accounts: true },
    });
  }

  async findOne(id: string): Promise<ChartOfAccounts> {
    const coa = await this.coaRepository.findOne({
      where: { id },
      relations: { accounts: true },
    });
    if (!coa) {
      throw new NotFoundException(`Chart of accounts with ID ${id} not found`);
    }
    return coa;
  }

  async update(id: string, dto: ChartOfAccountsDto): Promise<ChartOfAccounts> {
    const coa = await this.findOne(id);

    if (dto.isDefault) {
      await this.coaRepository.update({ isDefault: true, companyId: coa.companyId }, { isDefault: false });
    }

    Object.assign(coa, {
      name: dto.name,
      description: dto.description,
      isDefault: dto.isDefault || false,
    });
    await this.coaRepository.save(coa);

    // Update accounts - for simplicity, replace all
    if (dto.accounts && dto.accounts.length > 0) {
      await this.coaAccountRepository.delete({ chartOfAccountsId: id });
      const accounts = dto.accounts.map((acc) => this.coaAccountRepository.create({
        ...acc,
        chartOfAccountsId: id,
      }));
      await this.coaAccountRepository.save(accounts);
    }

    return this.findOne(id);
  }

  async activate(id: string): Promise<ChartOfAccounts> {
    const coa = await this.findOne(id);
    
    // Deactivate all others for this company
    await this.coaRepository.update({ companyId: coa.companyId, isActive: true }, { isActive: false });
    
    coa.isActive = true;
    return this.coaRepository.save(coa);
  }

  async remove(id: string): Promise<void> {
    const coa = await this.findOne(id);
    
    if (coa.isActive) {
      throw new BadRequestException('Cannot delete active chart of accounts');
    }

    await this.coaAccountRepository.delete({ chartOfAccountsId: id });
    await this.coaRepository.softRemove(coa);
  }
}