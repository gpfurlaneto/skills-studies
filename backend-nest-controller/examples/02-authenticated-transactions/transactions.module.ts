import { Module } from '@nestjs/common';
import { DbModule } from '../../db/db.module.js';
import { PrismaTransactionRepository } from './transaction.prisma.js';
import { TransactionsController } from './transactions.controller.js';

// The guard behind @Auth() comes from the global SharedAuthModule imported in AppModule,
// so nothing related to authentication is registered here.
@Module({
  imports: [DbModule],
  controllers: [TransactionsController],
  providers: [PrismaTransactionRepository],
})
export class TransactionsModule {}
