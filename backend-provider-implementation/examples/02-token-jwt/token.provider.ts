// modules/auth/src/user/provider/token.provider.ts
// Domain contract. Read-only for the skill.
export interface TokenPayload {
  userId: string;
  email: string;
}

export interface TokenProvider {
  generate(payload: TokenPayload): Promise<string>;
  // Resolves to null when the token is invalid or expired.
  verify(token: string): Promise<TokenPayload | null>;
}
