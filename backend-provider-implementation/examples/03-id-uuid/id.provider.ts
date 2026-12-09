// modules/reports/src/dashboard/provider/id.provider.ts
// Domain contract. Read-only for the skill.
export interface IdProvider {
  generate(): string;
}
