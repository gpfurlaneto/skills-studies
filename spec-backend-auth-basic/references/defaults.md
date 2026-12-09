# Default specification

Values used when the user does not give one. Precedence, highest first:

1. what the user asked for in this request;
2. what is already implemented in the repository (names, contracts, routes, conventions);
3. this file.

`<Entity>` is the entity in PascalCase, `<entity>` in camelCase, `<aggregate>` in kebab-case, `<identifier>` the login field, `<Identifier>` the same in PascalCase.

## 1. Names

| Item | Default | Example |
| --- | --- | --- |
| Module | `auth` | `modules/auth`, `apps/backend/src/modules/auth` |
| Aggregate | given by the user | `user` |
| Entity | given by the user | `User` |
| Login identifier | `email` | `email` |
| Password attribute | `password` | `password` |
| Repository contract | `<Entity>Repository` | `UserRepository` |
| Lookup method | `findBy<Identifier>` | `findByEmail` |
| Registration use case | `Register<Entity>` | `RegisterUser` |
| Login use case | `Login<Entity>` | `LoginUser` |
| Crypto contract | `CryptoProvider` in `crypto.provider.ts` | |
| Token contract | `TokenProvider` and `TokenPayload` in `token.provider.ts` | |
| Registration route | `POST /<module>/register` | `POST /auth/register` |
| Login route | `POST /<module>/login` | `POST /auth/login` |

## 2. Entity

- The attributes are the ones the user listed. `id`, `createdAt`, `updatedAt` and `deletedAt` come from the base entity and are never declared.
- One attribute is the login identifier and one holds the password. Both are required.
- The password attribute stores the **hash**. Its entity rule validates the hash format of the hashing mechanism (with bcrypt, the shared bcrypt hash rule). Strength rules for the plain password never go in the entity, because the entity never sees the plain value.
- Rules of the other attributes are inferred by the entity skill from the field name and type, unless the user gave explicit rules.

## 3. Registration use case

| Item | Default |
| --- | --- |
| Scenario | `custom` |
| Dependencies | `<Entity>Repository`, `CryptoProvider` |
| Input | every required attribute of the entity; the password field carries the plain password |
| Output | none (`void`) |

Behaviour, in this order:

1. Validate the plain password: required and strong (the shared strong password rule), or the password rules the user gave.
2. Look the identifier up with `findBy<Identifier>`. When a user exists, fail with a `ValidationError` coded `<entity>.<identifier>.already.exists`.
3. Hash the password with `CryptoProvider.encrypt`.
4. Build the entity with the hash, call `validate()`, persist with `create`.

## 4. Login use case

| Item | Default |
| --- | --- |
| Scenario | `custom` |
| Dependencies | `<Entity>Repository`, `CryptoProvider`, `TokenProvider` |
| Input | `<identifier>: string`, `password: string` |
| Output | `token: string` |

Behaviour, in this order:

1. Validate that the identifier and the password are present.
2. Look the user up with `findBy<Identifier>`.
3. Compare the password with `CryptoProvider.compare`.
4. When the user does not exist **or** the password does not match, fail with an `UnauthorizedError` coded `<entity>.invalid.credentials`. Both cases use the same error, so the response does not reveal which identifiers are registered.
5. Generate the token with `TokenProvider.generate({ sub: <user id>, ...claims })` and return it.

The login use case never returns the password hash and never applies the strong password rule (an old password may predate the current rule).

## 5. JWT contract

The token provider (step 11) and the guard (step 12) must agree on all of these. They are passed to both steps.

| Item | Default |
| --- | --- |
| Subject | claim `sub` = the user id. The guard requires it and exposes it as `id` |
| Other claims | none. Add only the ones the user asks for; never the password, its hash or other secrets |
| Algorithm | `HS256` |
| Secret | environment variable `JWT_SECRET`, read through `ConfigService`; startup fails when it is missing |
| Expiration | environment variable `JWT_EXPIRES_IN`, default `1h` |
| Transport | header `Authorization: Bearer <token>` |

Default domain contracts are in `owned-glue.md`, section 1.

## 6. Password hashing

`bcrypt`, through the `CryptoProvider` contract (`encrypt`, `compare`). Another mechanism is used only when the user names it; the entity rule of section 2 changes with it.

## 7. Persistence

- One Prisma model per entity, in `apps/backend/prisma/models/<module>.model.prisma`.
- The login identifier column is unique.
- The repository contract is CRUD plus `findBy<Identifier>(<identifier>: string): Promise<<Entity> | null>`.

## 8. HTTP

| Endpoint | Access | Body | Success |
| --- | --- | --- | --- |
| `POST /<module>/register` | public | the registration input | what the use case returns |
| `POST /<module>/login` | public | the login input | `{ "token": "..." }` |

- The guard is opt-in: routes are public unless marked with the auth decorator of the shared layer. A global guard is used only when the user asks.
- Errors are converted only by the global exception filter of the shared layer. Controllers have no `try/catch`.
- No protected endpoint is created by default. The project is left ready to protect endpoints of any module with the auth decorator and to read the caller with the current-user decorator.

## 9. Off by default

Refresh token, roles and permissions, password recovery, e-mail confirmation, logout or token revocation, social login, rate limiting, frontend.
