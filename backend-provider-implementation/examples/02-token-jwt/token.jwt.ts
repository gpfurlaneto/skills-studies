// apps/backend/src/modules/auth/token.jwt.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TokenPayload, TokenProvider } from '@poupig/auth';
import jwt from 'jsonwebtoken';

const ALGORITHM = 'HS256';
const EXPIRES_IN = '1d';

@Injectable()
export class JwtTokenProvider implements TokenProvider {
  private readonly secret: string;

  constructor(config: ConfigService) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
  }

  async generate(payload: TokenPayload): Promise<string> {
    return jwt.sign(
      { userId: payload.userId, email: payload.email },
      this.secret,
      { algorithm: ALGORITHM, expiresIn: EXPIRES_IN },
    );
  }

  async verify(token: string): Promise<TokenPayload | null> {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: [ALGORITHM],
      });

      if (typeof decoded === 'string') {
        return null;
      }

      return { userId: decoded.userId, email: decoded.email };
    } catch {
      // The contract maps every invalid or expired token to null.
      return null;
    }
  }
}
