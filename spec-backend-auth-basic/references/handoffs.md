# Handoffs

What the orchestrator passes to each child skill. A handoff is only the **input** of the child: how the child reads the project, writes, tests and verifies is in its own `SKILL.md`, which is followed completely.

Every value comes from the plan of Step 0. Paths and class names produced by earlier steps are read from the repository before they are passed on.

Placeholders: `<module>`, `<aggregate>`, `<Entity>`, `<entity>` (camelCase), `<identifier>`, `<Identifier>`, `<namespace>`.

## Step 2 - `config-package-shared`

Runs only when `packages/shared` does not exist.

| Input | Value |
| --- | --- |
| Scope | none; the child detects it. Pass `--scope` only when the user gave one or the child reports an ambiguity |
| `--force` | never |

## Step 3 - `config-new-module`

Runs only when `modules/<module>` does not exist.

| Input | Value |
| --- | --- |
| Module name | `<module>` |
| Namespace | `<namespace>`, given by the user. Missing: ask and stop |

The child also creates frontend placeholder files and a default `GET /<module>` endpoint. Keep both.

## Step 4 - `shared-validation-rule`

One run per rule of the plan that is not in `packages/shared/src/validation/rules`.

| Input | Value |
| --- | --- |
| Rule name | from the plan |
| Validation goal | from the user's rule, in one sentence |
| Main value type | from the field type |
| Error code | from the user, or the kebab name with dots (`has-emoji` -> `has.emoji`) |
| Parameters, examples, empty handling | only when the user gave them |

When the goal or the error code of a missing rule is not clear from the request, ask before running.

## Step 5 - `module-aggregate`

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate name | `<aggregate>` |
| Use case scenario | `example` |

## Step 6 - `config-module-entity` (`module-entity`)

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Entity name | `<Entity>` |
| Fields | the attributes of the plan, with types; `?` marks an optional one |
| Explicit rules | the user's rules, plus: the password attribute holds a hash and is validated with the hash-format rule of the hashing mechanism |

Do not pass `id`, `createdAt`, `updatedAt` or `deletedAt`.

## Step 7 - `module-repository`

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Type | `crud` |
| Entity | `<Entity>` |
| Custom method | `findBy<Identifier>(<identifier>: string): Promise<<Entity> \| null>`; resolves to `null` when no user has that identifier |
| Create and update input | the entity itself (the project pattern) |

Existing contract without the method: add it in the child's update mode, with the fake body and its test.

## Step 8 - `module-use-case` (registration)

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Use case name | the registration name of the plan (`Register<Entity>`) |
| Scenario | `custom` |
| Output | `no` |
| Dependencies | `<Entity>Repository`, `CryptoProvider` |
| Input fields | the registration fields of the plan |
| What it does and its rules | `defaults.md`, section 3, with the user's changes applied |
| Entity | `<Entity>` |

## Step 8 - `module-use-case` (login)

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Use case name | the login name of the plan (`Login<Entity>`) |
| Scenario | `custom` |
| Output | `yes` |
| Dependencies | `<Entity>Repository`, `CryptoProvider`, `TokenProvider` |
| Input fields | `<identifier>: string`, `password: string` |
| Output fields | `token: string`, plus any field the user asked for |
| What it does and its rules | `defaults.md`, section 4, with the user's changes applied |
| Entity | `<Entity>` |

For both use cases: the child reuses the fakes of the module and creates one only for a dependency that has none (`TokenProvider` on a first run). An existing use case is handled in the child's update mode: keep its names and its contract names, add only the planned behaviour that is missing, and extend its test.

## Step 9 - `backend-prisma-sync-module`

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Extra context | the `<identifier>` column of `<Entity>` is unique |

The child names the migration (`<module>` on the first synchronization, `<module>-<short-suffix>` afterwards).

## Step 10 - `backend-prisma-repository`

| Input | Value |
| --- | --- |
| Repository interface | the path of the contract from step 7, for example `modules/<module>/src/<aggregate>/provider/<aggregate>.repository.ts` |

Existing Prisma class that lacks a method of the contract: complete that class, following the implementation rules of the child.

## Step 11 - `backend-provider-implementation` (crypto)

| Input | Value |
| --- | --- |
| Provider interface | the path of `crypto.provider.ts` |
| Intent | hash and compare passwords with the mechanism of the plan (`bcrypt` by default) |
| Preferred library | only when the user named one |

## Step 11 - `backend-provider-implementation` (token)

| Input | Value |
| --- | --- |
| Provider interface | the path of `token.provider.ts` |
| Intent | sign and verify the JWT of the application |
| Constraints | the JWT contract of the plan (`defaults.md`, section 5): subject in `sub`, algorithm, secret from `JWT_SECRET` through `ConfigService`, expiration from `JWT_EXPIRES_IN` with its default, failure behaviour stated by the contract |
| Preferred library | only when the user named one; otherwise the child chooses by its own order of preference |

## Step 12 - `backend-nest-config`

The child takes no required input. Pass as context:

| Input | Value |
| --- | --- |
| Claims | the claims of the plan, so `AuthenticatedUser` matches what the token provider signs |
| Guard mode | opt-in (the child's default); global only when the user asked for it |
| Environment | `JWT_SECRET` and `JWT_EXPIRES_IN`, the same variables the token provider reads |

## Step 13 - `backend-nest-controller` (registration)

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Use case | the registration use case |
| HTTP method | `post` |
| Route path | `register`, or the path of the plan |
| Access | public |
| Binding | the use case input reused as `@Body()` |

## Step 13 - `backend-nest-controller` (login)

| Input | Value |
| --- | --- |
| Module | `<module>` |
| Aggregate | `<aggregate>` |
| Use case | the login use case |
| HTTP method | `post` |
| Route path | `login`, or the path of the plan |
| Access | public |
| Binding | the use case input reused as `@Body()` |

An endpoint that already exposes the use case is kept as it is. The child still creates or extends the integration file with the scenarios that are missing.
