// modules/auth/src/user/provider/crypto.provider.ts
// Domain contract. Read-only for the skill.
export interface CryptoProvider {
  encrypt(password: string): Promise<string>;
  compare(password: string, hashedPassword: string): Promise<boolean>;
}
