// apps/backend/src/modules/reports/id.uuid.ts
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { IdProvider } from '@poupig/reports';

@Injectable()
export class UuidIdProvider implements IdProvider {
  // Synchronous, because the contract is synchronous.
  generate(): string {
    return randomUUID();
  }
}
