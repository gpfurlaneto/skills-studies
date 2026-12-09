import { Body, Controller, Post } from '@nestjs/common';
import { RegisterUser, type RegisterUserInput } from '@poupig/auth';
import { BcryptCryptoProvider } from './crypto.bcrypt.js';
import { PrismaUserRepository } from './user.prisma.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly userRepository: PrismaUserRepository,
    private readonly cryptoProvider: BcryptCryptoProvider,
  ) {}

  // Public route: the body is the use case input, errors go to the global filter.
  @Post('users')
  async registerUser(@Body() input: RegisterUserInput): Promise<void> {
    const useCase = new RegisterUser(this.userRepository, this.cryptoProvider);
    await useCase.execute(input);
  }
}
