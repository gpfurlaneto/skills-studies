---
name: backend-provider-implementation
description: Implementa no backend NestJS os providers técnicos definidos nos módulos de negócio, criando classes concretas simples, integrando dependências externas quando necessário e registrando essas implementações para uso pelos controllers e casos de uso.
---

# Backend Provider Implementation

## Goal

Implement one provider interface of a business module (`modules/<module>/src/**/provider/*.provider.ts`) as one concrete class in the NestJS backend, and register it so controllers and other Nest components can inject it.

One execution handles one interface and always produces or updates these files:

| File | Role |
| --- | --- |
| `apps/backend/src/modules/<module>/<contract>.<technology>.ts` | The concrete class that implements the interface |
| `apps/backend/src/modules/<module>/<contract>.<technology>.spec.ts` | Unit tests of the concrete class |
| `apps/backend/src/modules/<module>/<module>.module.ts` | Registers the class in `providers` and `exports` |
| `apps/backend/package.json` (and the root lockfile) | Only when a new library is installed |

The domain interface is the contract and is never edited. The backend injects the concrete class directly: no injection token, no symbol, no factory, no adapter layer on top of the class.

This skill does not implement repository interfaces (`*.repository.ts`); those belong to `backend-prisma-repository`. It does not create controllers, endpoints, use cases, guards or the provider interface itself.

Everything this skill needs is in this folder:

- `examples/README.md`: what each example demonstrates.
- `examples/01-crypto-bcrypt/`: provider backed by an external library (the real one in this project).
- `examples/02-token-jwt/`: provider that needs a new library and a secret from the environment.
- `examples/03-id-uuid/`: provider that needs no dependency at all.

The examples show the expected shape. Interfaces, names and libraries in them are illustrative; the generated code must come from the real interface and the real project.

## Inputs

Required:

1. The provider interface to implement: the explicit file path, or the interface name when exactly one file declares it.
2. The module name, when it cannot be read from the path.
3. The kind of provider or the intent of the implementation, when the interface alone does not settle the library, the strategy or the name (for example "hash passwords with bcrypt", "send e-mail through SMTP").

Optional:

4. The preferred library.
5. Implementation constraints: no new dependency, reuse an installed library, synchronous or asynchronous internals, compatibility with a specific API or format.

## Mandatory lock

Stop and ask the user, without editing or installing anything, when:

- no interface was given, or the name matches no file or more than one file in `modules/*/src/**/provider/*.provider.ts`;
- the file declares more than one interface and the request does not say which one;
- the target is a repository interface;
- the interface does not give enough information to choose a safe behavior and the request does not fill the gap. Typical cases: which external service to call, which algorithm or format an existing consumer expects, where a credential comes from, what a method must do on failure.

Never pick an interface by similarity, and never guess a behavior that touches security, money or an external service.

The interface file and everything else in `modules/<module>/src/**` is read-only for this skill. If the contract looks wrong or incomplete, report it and stop; do not change it, extend it or work around it with extra public methods.

## Step 1 - Read before writing

Read all of these. The generated code follows what they show, even when it differs from the examples of this skill.

1. The target interface, plus every type it references (parameters, return types, entities, error classes).
2. The reference trio of the project:
   - `modules/auth/src/user/provider/crypto.provider.ts` (the contract);
   - `apps/backend/src/modules/auth/crypto.bcrypt.ts` (the concrete class);
   - `apps/backend/src/modules/auth/auth.module.ts` (the registration).
3. `apps/backend/src/modules/<module>/<module>.module.ts` and the other files of that folder, to see what already exists and which naming the module uses.
4. The consumers, to learn what the implementation must satisfy:
   - use cases that receive the interface: `grep -rn "<Interface>" modules/<module>/src`;
   - the domain mock, when there is one, in `modules/<module>/test/**` (it often reveals an expected output format, such as a hash prefix);
   - the backend controller or service that builds those use cases.
5. `apps/backend/package.json`, for the libraries already installed and the test and lint scripts.
6. `modules/<module>/package.json`, for the package name (for example `@poupig/auth`), and the `index.ts` chain that exports the interface.
7. `apps/backend/src/app.module.ts`, to confirm `ConfigModule` is global when the implementation needs configuration.

Then check two things:

- **Already implemented?** Run `grep -rn "implements <Interface>" apps/backend/src`. If a class exists, do not create a second one silently: report it and ask whether to replace it or add an alternative.
- **Importable?** The backend imports the interface from the module package, never by relative path. If the interface is not exported through the provider `index.ts`, the aggregate `index.ts` and the module `index.ts`, stop and report it. If it is exported but the package build is stale, run `npm run build` in `modules/<module>`.

## Step 2 - Choose the strategy and the library

Decide how each method of the interface will be fulfilled, in this order of preference:

1. The Node.js standard library or the platform (`node:crypto`, `Date`, `fetch`), when it does the job properly.
2. A library already listed in `apps/backend/package.json` or already used elsewhere in the backend.
3. The library the user asked for.
4. A new library: mature, widely used, actively maintained, with TypeScript types, compatible with the backend (ESM, `nodenext`). Between reasonable options, take the simplest and most stable one.

Do not hand-write cryptography, token signing, e-mail protocols or similar when a standard library exists. Do not add a library for something a few lines of platform code do well.

Starting points, to be confirmed against the project and the interface:

| Provider kind | Default choice |
| --- | --- |
| Password hashing | `bcrypt` (already installed) |
| JWT | `@nestjs/jwt` if already installed and configured, otherwise `jsonwebtoken` |
| Random token, UUID | `node:crypto` (`randomBytes`, `randomUUID`) |
| Clock / date | `Date` |
| E-mail | `nodemailer` |
| File storage | `node:fs/promises` for local disk; the vendor SDK for a named cloud service |
| Simple HTTP integration | the global `fetch` |

Configuration and secrets:

- Read them through `ConfigService` from `@nestjs/config`, injected in the constructor, using `getOrThrow` so a missing value fails at startup. Never hardcode a secret and never read `process.env` inside a method.
- Add each new variable to `apps/backend/.env.example` with a placeholder value, and to the local `apps/backend/.env` when that file exists and lacks it. Do not print existing secret values.
- A tuning value that is not a secret and is not expected to vary by environment (such as `SALT_ROUNDS`) is a module-level constant in the implementation file.

## Step 3 - Install dependencies

Only when Step 2 selected a library that is not installed.

- Install from the repository root into the backend workspace, using the workspace name from `apps/backend/package.json`:
  `npm install <package> -w <backend-package-name>`
- When the library ships no types, add them as a dev dependency:
  `npm install -D @types/<package> -w <backend-package-name>`
- Never install into `modules/<module>` or `packages/shared`: the domain stays free of technical libraries.
- Do not upgrade or remove unrelated dependencies.

Keep a note of each package added and the reason, for the final report.

## Step 4 - Write the concrete class

Location: `apps/backend/src/modules/<module>/`, at the root of the folder. Use a subfolder only when the module already keeps its concrete implementations in one.

Names:

| Item | Rule | Example |
| --- | --- | --- |
| `<contract>` | the interface file name without `.provider.ts` | `crypto.provider.ts` -> `crypto` |
| `<technology>` | the library or mechanism, lowercase kebab-case | `bcrypt`, `jwt`, `nodemailer`, `uuid`, `system`, `local` |
| File | `<contract>.<technology>.ts` | `crypto.bcrypt.ts` |
| Class | `<Technology><Interface>` in PascalCase | `BcryptCryptoProvider` |

The same inputs always give the same file name, class name and location.

Shape of the file, following `crypto.bcrypt.ts`:

```ts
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
```

Rules:

- `@Injectable()` class with `implements <Interface>`, the interface imported from the module package.
- Implement every member of the interface with exactly its signature: same names, parameters, return types, and `Promise` where the interface declares one. Do not widen or narrow a type.
- No public member beyond the interface. Private helpers are allowed only when a method would otherwise repeat itself or become hard to read.
- Constructor parameters are other Nest injectables only (`ConfigService`, `PrismaService`, another concrete class), declared `private readonly`. No constructor at all when nothing is needed.
- Follow the failure behavior the contract states or its consumers rely on (return `null`, return `false`, throw a domain error). When nothing is stated, let the library error propagate; do not swallow errors and do not log.
- No business rule, no validation that belongs to the domain, no caching, no retry logic, no feature that was not asked for.
- Keep the backend import style: `.js` suffix on relative imports, single quotes, no suffix on package imports.

## Step 5 - Register in the Nest module

In `apps/backend/src/modules/<module>/<module>.module.ts`:

- add the import of the class, with the `.js` suffix, keeping the existing import order;
- append the class to `providers`;
- append the class to `exports`, as the module already does for its other concrete classes, so another Nest module can inject it. Leave it out only when the user asks for a module-private provider;
- add to `imports` only what the class constructor needs and is not global (`DbModule` for `PrismaService`; nothing for `ConfigService`, which is global here).

Register the class itself. Do not write `{ provide: ..., useClass: ... }`, `useFactory`, a `Symbol` or a string token, unless the module already registers its other providers that way.

If the Nest module does not exist, stop and report that `config-new-module` has to create it. Preserve every existing import, controller, provider and export.

## Step 6 - Adjust the consumers

Change backend consumers only as far as needed for them to use the new class:

- A controller or service that already builds a use case depending on this interface receives the concrete class in its constructor and passes it to the use case:

  ```ts
  constructor(
    private readonly userRepository: PrismaUserRepository,
    private readonly cryptoProvider: BcryptCryptoProvider,
  ) {}

  @Post('register')
  async register(@Body() input: RegisterUserInput) {
    const useCase = new RegisterUser(this.userRepository, this.cryptoProvider);
    return useCase.execute(input);
  }
  ```

- When this run replaces an older implementation, switch the injected type and the import in each consumer, then remove the old class from the module and delete its file only if the user asked for a replacement.
- When no backend code consumes the interface yet, change nothing else. Creating the endpoint is the job of `backend-nest-controller`.

Do not refactor consumers beyond this, and do not touch their error handling, routes or other dependencies.

## Step 7 - Write the tests

The backend runs Vitest with globals over `**/*.spec.ts`. Create `<contract>.<technology>.spec.ts` beside the implementation.

- Instantiate the class directly with `new`. Use `Test.createTestingModule` only when the constructor wiring itself is worth testing.
- Test the behavior the contract promises, through the public methods only: one `describe` per class, one nested `describe` per method.
- Pure or local libraries (hashing, tokens, ids, dates): run the real library and assert on observable properties, such as round trip, rejection of a wrong input, uniqueness, and the output format a consumer depends on.
- Time-dependent behavior: use `vi.useFakeTimers()` and restore real timers afterwards.
- Network or external services (SMTP, HTTP APIs, cloud storage): never reach the real service. Replace the library with `vi.mock` or the client with a stub, and assert that the provider calls it with the right arguments and maps its result and its failure as the contract requires.
- Configuration: build `new ConfigService({ KEY: 'value' })` with test values.

When part of the behavior cannot be covered without the real service, write the tests that are possible and state the gap in the report. Do not write tests that only assert a mock was called with what the test itself passed in, with nothing of the provider's own logic in between.

## Step 8 - Verify

From `apps/backend`:

1. `npm run build`. Fix every type error introduced by the change.
2. `npx vitest run src/modules/<module>/<contract>.<technology>.spec.ts`, then `npm test`.
3. `npm run lint`, when the script exists.

Confirm with `git status` that nothing under `modules/` or `packages/` was modified.

## Step 9 - Report

State, in this order:

- the interface implemented and its path;
- the class created, its file, and the strategy behind each method in one line;
- dependencies added (package, version, runtime or dev) and why each one was needed, or that none was added;
- environment variables added, and that real values must be set;
- what changed in the Nest module and in each consumer;
- the tests written, what they cover and what they do not;
- the result of build, tests and lint;
- anything pending and the skill that resolves it (no endpoint consumes the provider yet, interface not exported, Nest module missing).

## Rules

- One interface per execution, one concrete class per interface.
- The domain interface is immutable. Never edit any file inside `modules/<module>/src/**` or `packages/shared/**`.
- The implementation lives in the backend, at `apps/backend/src/modules/<module>/`.
- Fulfil the contract exactly; add no public method to it.
- Inject the concrete class directly. No tokens, symbols, factories, adapters or wrappers without practical value.
- Prefer the platform, then an installed library, then a new mature one.
- Ask instead of inventing when the contract leaves a risky decision open.
- Preserve existing providers, exports, controllers and endpoints.
- All generated code, comments and test titles are written in English.
