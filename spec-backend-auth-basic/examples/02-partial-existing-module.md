# Example 02 - Module partially implemented

## Request

> Finish the basic authentication of the backend. The `auth` module already has the `user` aggregate.

## Preflight

`check-catalog.mjs`: every skill found.

`inspect-project.mjs --module auth --aggregate user --entity User --identifier email`:

```
Step 3 - Module
  modules/auth                       @acme/auth
  test/mock naming                   *.mock.ts
Step 6 - Entity
  modules/auth/src/user/model/user.entity.ts implemented
  state fields                       name, email, password
Step 7 - Repository contract
  declares findByEmail               no
Step 8 - Provider contracts and use cases
  .../provider/crypto.provider.ts    CryptoProvider [encrypt, compare]
  .../usecase/register-user.usecase.ts RegisterUser (implemented; test: ...)
Step 9 - Prisma model
  "email" is unique                  no
Step 10 - Prisma repository
  implements UserRepository          apps/backend/src/modules/auth/user.prisma.ts
  implements findByEmail             no
Step 11 - Provider implementations
  implements CryptoProvider          apps/backend/src/modules/auth/crypto.bcrypt.ts
Step 12 - Shared Nest layer
  apps/backend/src/shared            missing
Step 13 - Controller
  routes                             POST /auth/register
  local error handling               yes
  imports packages/shared/dist       yes
```

Reading the existing `RegisterUser`: it validates and hashes the password and creates the user, but does not check for an existing e-mail. Its input contract is named `RegisterUserInput`.

## Plan

The aggregate, the entity and its attributes are not asked for: the code is the specification.

```
Steps
   1 base              verify
   2 shared package    skip: exists
   3 module            skip: exists
   4 shared rules      skip: none missing
   5 aggregate         skip: exists
   6 entity            skip: implemented
   7 repository        evolve: add findByEmail (contract, UserRepositoryMock, its test)
   8 use cases         contracts: create token.provider.ts (crypto.provider.ts kept as is);
                       RegisterUser: evolve: add the already-exists check, keep RegisterUserInput;
                       LoginUser: run
   9 prisma sync       run: email becomes unique (migration auth-add-user-email-unique)
  10 prisma repository evolve: implement findByEmail in PrismaUserRepository
  11 providers         crypto: skip: BcryptCryptoProvider exists; token: run
  12 nest config       run (also removes handleDomainError and the dist import from AuthController)
  13 controllers       register: skip: POST /auth/register exists; login: run; chain spec: write
  14 validation        run

Assumptions: login by e-mail; default JWT contract; route POST /auth/login
```

What this run does **not** do, because the project already decided otherwise:

- rename `RegisterUserInput` to `RegisterUserIn`;
- rename `user.repository.mock.ts` to the `fake-*` convention;
- change the existing `register` handler or its response;
- rewrite the requests already in `auth.integration.http`.

## Notes on the evolved steps

- Step 7 and step 8 use the update mode of their skills: hand-written files are edited by hand in the same pattern, and their tests are extended until the 100% coverage demanded by each skill is back.
- Step 9 adds a unique index to a table that may already hold rows. The generated SQL is reviewed before it is applied; duplicated e-mails make the migration fail, and that is reported instead of being worked around.
- Step 12 changes the error status and payload of `POST /auth/register` to the centralized contract. The report says so, because existing clients see the difference.

## Report (excerpt)

```
Authentication base: done

Skipped
   2 config-package-shared: packages/shared already exists
   3 config-new-module: modules/auth already exists
   5 module-aggregate: modules/auth/src/user already exists
   6 config-module-entity: User is implemented with the planned fields
  11 backend-provider-implementation (crypto): BcryptCryptoProvider already implements CryptoProvider
  13 backend-nest-controller (register): POST /auth/register already exposes RegisterUser

Written by the orchestrator
  modules/auth/src/user/provider/token.provider.ts
  no example use case to remove
  apps/backend/src/modules/auth/auth.auth-chain.spec.ts

Pending and next steps
  set a real JWT_SECRET in each environment
  POST /auth/register now answers validation failures with the centralized error payload
  RegisterUserInput keeps its legacy name; rename it only on request
```
