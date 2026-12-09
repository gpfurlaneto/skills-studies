// apps/backend/src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { DbModule } from '../../db/db.module.js';
import { AuthController } from './auth.controller.js';
import { BcryptCryptoProvider } from './crypto.bcrypt.js';
import { JwtTokenProvider } from './token.jwt.js';
import { PrismaUserRepository } from './user.prisma.js';

// ConfigModule is global (see app.module.ts), so ConfigService needs no import here.
@Module({
  imports: [DbModule],
  controllers: [AuthController],
  providers: [PrismaUserRepository, BcryptCryptoProvider, JwtTokenProvider],
  exports: [PrismaUserRepository, BcryptCryptoProvider, JwtTokenProvider],
})
export class AuthModule {}
