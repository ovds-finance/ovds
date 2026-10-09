import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, TreeRepository, Like, In } from 'typeorm';
import { Account } from '../entities/account.entity';
import { CreateAccountDto, UpdateAccountDto, AccountQueryDto } from '../dtos';

@Injectable()
export class AccountService {
  constructor(
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  async create(dto: CreateAccountDto): Promise<Account> {
    // Validate parent exists if provided
    if (dto.parentId) {
      const parent = await this.accountRepository.findOne({ where: { id: dto.parentId } });
      if (!parent) {
        throw new NotFoundException(`Parent account with ID ${dto.parentId} not found`);
      }
    }

    const account = this.accountRepository.create(dto);
    return this.accountRepository.save(account);
  }

  async findAll(query: AccountQueryDto): Promise<{ data: Account[]; total: number; page: number; limit: number }> {
    const { page = 1, limit = 20, sortBy = 'code', sortOrder = 'ASC', ...filters } = query;
    
    const qb = this.accountRepository.createQueryBuilder('account')
      .leftJoinAndSelect('account.parent', 'parent')
      .leftJoinAndSelect('account.subAccounts', 'subAccounts');

    if (filters.search) {
      qb.andWhere('(account.code LIKE :search OR account.name LIKE :search)', { search: `%${filters.search}%` });
    }
    if (filters.type) {
      qb.andWhere('account.type = :type', { type: filters.type });
    }
    if (filters.category) {
      qb.andWhere('account.category = :category', { category: filters.category });
    }
    if (filters.isActive !== undefined) {
      qb.andWhere('account.isActive = :isActive', { isActive: filters.isActive });
    }
    if (filters.isLeaf !== undefined) {
      qb.andWhere('account.isLeaf = :isLeaf', { isLeaf: filters.isLeaf });
    }
    if (filters.parentId) {
      qb.andWhere('account.parentId = :parentId', { parentId: filters.parentId });
    }

    qb.orderBy(`account.${sortBy}`, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async getTree(): Promise<Account[]> {
    return this.accountRepository.find({
      where: { isActive: true },
      relations: { subAccounts: true },
      order: { code: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Account> {
    const account = await this.accountRepository.findOne({
      where: { id },
      relations: { parent: true, subAccounts: true },
    });
    if (!account) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
    return account;
  }

  async update(id: string, dto: UpdateAccountDto): Promise<Account> {
    const account = await this.findOne(id);
    
    if (dto.parentId && dto.parentId !== id) {
      const parent = await this.accountRepository.findOne({ where: { id: dto.parentId } });
      if (!parent) {
        throw new NotFoundException(`Parent account with ID ${dto.parentId} not found`);
      }
      // Prevent circular reference
      if (await this.isDescendant(id, dto.parentId)) {
        throw new BadRequestException('Cannot set a descendant as parent');
      }
    }

    Object.assign(account, dto);
    return this.accountRepository.save(account);
  }

  async remove(id: string): Promise<void> {
    const account = await this.findOne(id);
    
    // Check if account has children
    const children = await this.accountRepository.count({ where: { parentId: id } });
    if (children > 0) {
      throw new BadRequestException('Cannot delete account with child accounts');
    }

    // Check if account has journal lines
    // This would require a query to JournalLine entity

    await this.accountRepository.softRemove(account);
  }

  private async isDescendant(ancestorId: string, descendantId: string): Promise<boolean> {
    let currentId = descendantId;
    while (currentId) {
      if (currentId === ancestorId) return true;
      const account = await this.accountRepository.findOne({ where: { id: currentId }, select: { parentId: true } });
      currentId = account?.parentId || '';
    }
    return false;
  }
}