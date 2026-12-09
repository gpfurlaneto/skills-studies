// apps/backend/src/modules/auth/crypto.bcrypt.ts
import { Injectable } from '@nestjs/common';
import { CryptoProvider } from '@poupig/auth';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

@Injectable()
export class BcryptCryptoProvider implements CryptoProvider {
  async encrypt(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  async compare(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }
}
