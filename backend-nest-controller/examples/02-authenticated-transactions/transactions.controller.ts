import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  CreateTransaction,
  DeleteTransaction,
  FindTransactionById,
  FindTransactionPage,
  type CreateTransactionIn,
  type CreateTransactionOut,
  type FindTransactionByIdOut,
  type FindTransactionPageOut,
} from '@poupig/transactions';
import { Auth, CurrentUser } from '../../shared/index.js';
import { PrismaTransactionRepository } from './transaction.prisma.js';

// Every endpoint is protected, so the guard decorator sits on the class.
@Auth()
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionRepository: PrismaTransactionRepository) {}

  // Body + authenticated user: the caller id never comes from the client.
  @Post('transactions')
  async createTransaction(
    @CurrentUser('id') userId: string,
    @Body() body: Omit<CreateTransactionIn, 'userId'>,
  ): Promise<CreateTransactionOut> {
    const useCase = new CreateTransaction(this.transactionRepository);
    return useCase.execute({ ...body, userId });
  }

  // Query values arrive as strings: convert only what the In declares as number.
  @Get('transactions')
  async findTransactionPage(
    @CurrentUser('id') userId: string,
    @Query() query: Record<string, string>,
  ): Promise<FindTransactionPageOut> {
    const useCase = new FindTransactionPage(this.transactionRepository);
    return useCase.execute({
      userId,
      page: query.page ? Number(query.page) : undefined,
      pageSize: query.pageSize ? Number(query.pageSize) : undefined,
      description: query.description,
    });
  }

  @Get('transactions/:id')
  async findTransactionById(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ): Promise<FindTransactionByIdOut> {
    const useCase = new FindTransactionById(this.transactionRepository);
    return useCase.execute({ id, userId });
  }

  // void use case on DELETE: 204 and no body.
  @Delete('transactions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTransaction(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ): Promise<void> {
    const useCase = new DeleteTransaction(this.transactionRepository);
    await useCase.execute({ id, userId });
  }
}
