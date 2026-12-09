// apps/backend/src/modules/reports/reports.module.ts
import { Module } from '@nestjs/common';
import { UuidIdProvider } from './id.uuid.js';
import { ReportsController } from './reports.controller.js';

@Module({
  controllers: [ReportsController],
  providers: [UuidIdProvider],
  exports: [UuidIdProvider],
})
export class ReportsModule {}
