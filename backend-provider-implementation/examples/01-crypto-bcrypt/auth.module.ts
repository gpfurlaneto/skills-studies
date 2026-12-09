// apps/backend/src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { DbModule } from '../../db/db.module.js';
import { AuthController } from './auth.controller.js';
import { BcryptCryptoProvider } from './crypto.bcrypt.js';
import { PrismaUserRepository } from './user.prisma.js';

// The concrete class is registered as it is: no token, no useClass.
@Module({
  imports: [DbModule],
  controllers: [AuthController],
  providers: [PrismaUserRepository, BcryptCryptoProvider],
  exports: [PrismaUserRepository, BcryptCryptoProvider],
})
export class AuthModule {}
