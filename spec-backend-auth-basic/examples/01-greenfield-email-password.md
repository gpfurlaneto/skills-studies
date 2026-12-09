# Example 01 - Greenfield, e-mail and password

## Request

> Build the basic backend authentication. Aggregate `user`, entity `User` with `name: string`, `email: string` and `password: string`. Registration and login by e-mail. Namespace `@acme`.

## Preflight

`check-catalog.mjs --require config-new-module`: every skill found.

`inspect-project.mjs --module auth --aggregate user --entity User --identifier email`:

- base: complete; `packages/shared` exists as `@acme/shared` and exports its errors;
- `modules/auth`: missing;
- everything from step 5 on: missing.

## Plan

```
Authentication plan

Names
  module:            auth                (package @acme/auth, to be created)
  aggregate:         user
  entity:            User
  login identifier:  email
  use cases:         RegisterUser, LoginUser
  routes:            POST /auth/register, POST /auth/login

Entity User
  name: string       rules: inferred by the entity skill
  email: string      rules: required, e-mail                  (inferred)
  password: string   rules: bcrypt hash                       (default: stores the hash)

Registration
  input:      name, email, password
  behaviour:  1. validate password: required, strong
              2. fail with user.email.already.exists when findByEmail finds a user
              3. hash the password
              4. build User, validate, create

Login
  input:      email, password
  output:     token
  behaviour:  1. validate email and password are present
              2. findByEmail
              3. compare the password
              4. fail with user.invalid.credentials when the user is missing or the password is wrong
              5. generate the token with sub = user id

JWT
  subject: sub = user id | claims: none | algorithm: HS256
  secret: JWT_SECRET | expiration: JWT_EXPIRES_IN (default 1h)

Steps
   1 base              verify
   2 shared package    skip: exists
   3 module            run config-new-module (auth, @acme)
   4 shared rules      skip: none missing
   5 aggregate         run (example scenario)
   6 entity            run
   7 repository        run (crud + findByEmail)
   8 use cases         contracts: create crypto.provider.ts, token.provider.ts; RegisterUser: run; LoginUser: run
   9 prisma sync       run
  10 prisma repository run
  11 providers         crypto: run; token: run
  12 nest config       run
  13 controllers       register: run; login: run; chain spec: write
  14 validation        run

Out of scope in this run: frontend, refresh token, roles, password recovery, e-mail confirmation
Assumptions: module name auth; bcrypt; default JWT contract; default routes
```

## Report

```
Authentication base: done

Skills used
   3 config-new-module (.claude/skills/config-new-module): created modules/auth, the Nest module and GET /auth
   5 module-aggregate (.claude/skills/module-aggregate): created modules/auth/src/user with the example use case
   6 config-module-entity (.claude/skills/module-entity): User entity and test, 100% coverage
   7 module-repository (.claude/skills/module-repository): UserRepository (crud + findByEmail), in-memory fake and test
   8 module-use-case (.claude/skills/module-use-case): RegisterUser, LoginUser, fakes for CryptoProvider and TokenProvider, 100% coverage each
   9 backend-prisma-sync-module (.claude/skills/backend-prisma-sync-module): auth.model.prisma, migration "auth"
  10 backend-prisma-repository (.claude/skills/backend-prisma-repository): PrismaUserRepository
  11 backend-provider-implementation (.agents/skills/backend-provider-implementation): BcryptCryptoProvider, JwtTokenProvider and their specs
  12 backend-nest-config (.claude/skills/backend-nest-config): apps/backend/src/shared, filter in main.ts, SharedAuthModule in AppModule
  13 backend-nest-controller (.agents/skills/backend-nest-controller): POST /auth/register, POST /auth/login, auth.integration.http
Skipped
   2 config-package-shared: packages/shared already exists
   4 shared-validation-rule: every rule of the plan exists

Written by the orchestrator
  modules/auth/src/user/provider/crypto.provider.ts, token.provider.ts
  example-user.usecase.ts removed (untouched placeholder, no consumer)
  apps/backend/src/modules/auth/auth.auth-chain.spec.ts

Main files
  domain:       user.entity.ts, user.repository.ts, crypto.provider.ts, token.provider.ts, register-user.usecase.ts, login-user.usecase.ts
  persistence:  auth.model.prisma, migration auth, user.prisma.ts
  backend:      crypto.bcrypt.ts, token.jwt.ts, src/shared/**, auth.controller.ts, auth.integration.http
  config:       bcrypt, jsonwebtoken, @nestjs/jwt added to the backend; JWT_SECRET, JWT_EXPIRES_IN added to .env.example

Endpoints
  POST /auth/register   public
  POST /auth/login      public   -> { token }

Tests executed
  npm run build: passed
  npm test -w @acme/auth: passed, entity, fake and both use cases at 100%
  npm test -w @acme/backend: passed, including both provider specs and the chain spec
  npm run lint -w @acme/backend: passed
  live check: register, duplicate register, login, wrong password and unknown e-mail answered as expected

How to protect an endpoint of another module
  @Auth() on the handler or the controller, @CurrentUser() to read the caller, both from apps/backend/src/shared/index.js

Pending and next steps
  set a real JWT_SECRET in each environment
  apps/frontend placeholder files for the auth module were created by config-new-module and are not wired to the endpoints
  not included: refresh token, roles, password recovery, e-mail confirmation, frontend integration
```
