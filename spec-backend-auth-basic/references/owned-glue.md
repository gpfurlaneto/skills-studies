# Owned glue

The three pieces the orchestrator writes itself, because no skill of the catalog covers them. Keep each one as small as shown here. Anything beyond these three belongs to a child skill.

Report all three in the final report, under "Written by the orchestrator".

## 1. Provider contracts (step 8)

`module-use-case` refuses a dependency whose interface does not exist, and `backend-provider-implementation` only implements an interface that already exists. The interfaces themselves are therefore created here.

Location: `modules/<module>/src/<aggregate>/provider/`, one file per contract, named `<contract>.provider.ts`.

Create a contract only when the file does not exist. An existing contract is never edited: it is the project's decision and its consumers depend on it. If an existing contract cannot support the plan (for example a token contract with no way to carry the subject), stop and report it.

Default `crypto.provider.ts`:

```ts
export interface CryptoProvider {
  encrypt(password: string): Promise<string>;
  compare(password: string, hashedPassword: string): Promise<boolean>;
}
```

Default `token.provider.ts`:

```ts
export interface TokenPayload {
  sub: string;
}

export interface TokenProvider {
  generate(payload: TokenPayload): Promise<string>;
  // Resolves to null when the token is invalid or expired.
  verify(token: string): Promise<TokenPayload | null>;
}
```

Rules:

- Signatures only. No class, no default implementation, no decorator, no import from `apps/`, NestJS or a technical library.
- `TokenPayload` declares `sub` plus one typed field per claim of the plan. Never a password, a hash or a secret.
- Follow the formatting of the module (double quotes, semicolons, 2-space indent).
- Add `export * from "./<contract>.provider";` to `provider/index.ts`, keeping the existing lines and their order. The aggregate `index.ts` already re-exports `./provider`.
- Do not write a fake here. `module-use-case` creates the fake of a dependency that has none, in the mock convention of the module, and tests it.

Check: `npx tsc --noEmit -p modules/<module>/tsconfig.json` passes and both interfaces are reachable from `modules/<module>/src/index.ts`.

## 2. Example use case removal (step 8)

`module-aggregate` with the `example` scenario creates `usecase/example-<aggregate>.usecase.ts`, a placeholder meant to be renamed or deleted. Once the registration and login use cases exist, it has no purpose and would be exported by the module as an API that only throws.

Remove it only when **all** of these hold:

- the file was created by step 5 of this run, or it still is the untouched placeholder (its `execute()` only throws `"Example<Entity> is not implemented yet."`);
- nothing imports `Example<Entity>`: `grep -rn "Example<Entity>" modules apps` returns only the file itself and its export line;
- both real use cases passed their verification.

Then delete the file and remove the line `export * from "./example-<aggregate>.usecase";` from `usecase/index.ts`. Change nothing else.

When any condition fails, leave the file and mention it in the report. Never remove another use case.

Check: `npx tsc --noEmit -p modules/<module>/tsconfig.json` and the module test suite pass.

## 3. Chain spec (step 13)

The token provider (step 11) and the guard (step 12) are created by two different skills. Each is tested alone, so nothing proves that a token issued at login is accepted by the guard. This single spec closes that gap and protects the JWT contract from later changes on either side.

Location: `apps/backend/src/modules/<module>/<module>.auth-chain.spec.ts`.

It uses the real concrete classes and no database:

- the concrete token provider of step 11, built the way its own spec builds it;
- the guard of the shared layer, built with a `JwtService` configured from the same secret;
- a minimal fake of `ExecutionContext` that returns a request object.

Required cases, and nothing else:

1. A token generated for a subject is accepted by the guard, and the request receives the authenticated user with `id` equal to that subject.
2. Each extra claim of the plan is available on the authenticated user (only when the plan has extra claims).
3. A request with no `Authorization` header is rejected with `UnauthorizedError`.
4. A token signed with another secret is rejected with `UnauthorizedError`.

Shape, to be adapted to the real class names, constructors and import paths found in the repository:

```ts
import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedError } from '@acme/shared';
import { JwtAuthGuard, type AuthenticatedRequest } from '../../shared/index.js';
import { JwtTokenProvider } from './token.jwt.js';

const SECRET = 'chain-spec-secret';

function contextFor(authorization?: string) {
  const request = { headers: { authorization } } as AuthenticatedRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;

  return { request, context };
}

describe('auth chain: token provider and guard', () => {
  const tokenProvider = new JwtTokenProvider(new ConfigService({ JWT_SECRET: SECRET }));
  const guard = new JwtAuthGuard(new JwtService({ secret: SECRET }));

  it('accepts a token issued by the token provider and exposes its subject as the user id', async () => {
    const token = await tokenProvider.generate({ sub: 'user-1' });
    const { request, context } = contextFor(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user.id).toBe('user-1');
  });

  it('rejects a request without a token', async () => {
    const { context } = contextFor();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('rejects a token signed with another secret', async () => {
    const other = new JwtTokenProvider(new ConfigService({ JWT_SECRET: 'another-secret' }));
    const token = await other.generate({ sub: 'user-1' });
    const { context } = contextFor(`Bearer ${token}`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
```

Rules:

- Import the shared package by its real name and the guard from the real index of the shared layer.
- Do not mock the token library, the guard or `JwtService`.
- Do not test the use cases, the controller or the database here; their own skills cover them.
- When this spec fails, the JWT contract is broken. Fix the side that departs from the plan (`defaults.md`, section 5), inside the rules of the skill that owns it. Never adjust the spec to match a mismatch.

Check: `npx vitest run src/modules/<module>/<module>.auth-chain.spec.ts` in `apps/backend` passes.
