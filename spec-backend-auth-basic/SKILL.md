---
name: spec-backend-auth-basic
description: Orquestra a criação da base de autenticação do backend, incluindo módulo de domínio, agregados, entidades, repositórios, casos de uso, persistência, autenticação JWT e integração com o NestJS, reaproveitando as skills especializadas do projeto.
---

# Spec Backend Auth Basic

## Goal

Deliver the basic authentication of the application, backend and database only, from a short specification: a user aggregate in the domain module, user registration and login use cases, Prisma persistence, password hashing, JWT generation, the shared NestJS layer (centralized errors, guard, authenticated-user decorator) and the two HTTP endpoints.

This skill is an **orchestrator**. It decides what runs, in which order and with which inputs, and it checks each result before moving on. The detailed work belongs to the specialized skills of the catalog: each one is run by following its own `SKILL.md` completely, including its locks, scripts, tests and report. Never re-implement, shorten or paraphrase from memory what a child skill does.

The orchestrator writes code itself in exactly three places, because no catalog skill covers them (see `references/owned-glue.md`):

1. the provider contracts of the domain (`crypto.provider.ts`, `token.provider.ts`);
2. the removal of the untouched `example-<aggregate>` use case left by `module-aggregate`;
3. one backend spec that proves a token issued at login is accepted by the guard.

Everything this skill needs is in this folder:

- `scripts/check-catalog.mjs`: verifies the orchestrated skills exist and resolves their paths.
- `scripts/inspect-project.mjs`: reports what each step already finds in the repository.
- `references/defaults.md`: the default specification applied when the user gives no detail.
- `references/handoffs.md`: the exact inputs passed to each child skill.
- `references/owned-glue.md`: the three pieces the orchestrator writes itself.
- `references/checklists.md`: the checkpoint of each step, the final validation and the report templates.
- `examples/`: resolved plans and reports for typical runs (`examples/README.md`).

## Scope

Included: registration endpoint, login endpoint, user persistence, hashed password, JWT generation, the infrastructure to protect authenticated endpoints, access to the authenticated user through the shared decorator, and centralized error handling based on `packages/shared`.

Not included unless the user asks for it explicitly: frontend, refresh token, role or permission based authorization, password recovery, e-mail confirmation, logout or token revocation, social login. When one of these is requested, add it as extra use cases and endpoints through the same child skills, after the basic flow is green, and keep the rest of the flow unchanged.

## Inputs

Required:

1. **Module name.** Defaults to `auth` when not given.
2. **Aggregate name** of the user (for example `user`).
3. **Entity name** (for example `User`).
4. **User attributes** with their types (for example `name: string`, `email: string`, `password: string`).
5. **Flows.** Registration and login are always included; the user only confirms or extends them.

Optional:

6. Use case names, endpoint paths, JWT payload, login fields, additional authentication rules.
7. Login by e-mail (the default), or by username, phone or another identifier.
8. Required registration fields.
9. Password rules.
10. JWT claims.
11. Token expiration.
12. Refresh token in this first version (off by default; see "Scope").
13. Forced file, class or route names.

Conditional:

14. **Namespace** (for example `@acme`), only when the module does not exist yet: `config-new-module` requires it and forbids inferring it.

Anything not given takes its value from `references/defaults.md`.

## Mandatory lock

Stop and ask the user, without editing anything, when:

- the aggregate or the entity name is missing and `modules/<module>/src` does not already hold exactly one aggregate with a user-like entity that the request clearly refers to;
- the attributes are missing and the entity is not implemented yet;
- no attribute can serve as the login identifier, or no attribute holds the password;
- the module has to be created and the namespace was not given;
- a requested name collides with an existing file that does something else.

When the aggregate and the entity already exist and are implemented, the code is the specification: read the attributes from it and do not ask again.

Never guess a value that touches security: the secret, the hashing mechanism, what a claim contains.

## Step 0 - Preflight (always, before any change)

Run from the monorepo root. `<skill>` is the folder of this skill.

1. **Catalog.**

   ```bash
   node <skill>/scripts/check-catalog.mjs
   ```

   It looks for each skill in `.agents/skills` and then `.claude/skills` (add another root with `--root <dir>`). Exit code `1` means a required skill is missing: **stop** and report with the "missing skill" template of `references/checklists.md`. Do not write a replacement for a missing skill, do not continue with the remaining steps and do not create the skill.

   Keep the printed path of each skill. That path is the skill root for the whole run: when a child `SKILL.md` shows a command under another root (`.claude/skills/...` or `.agents/skills/...`), run the same command under the resolved path.

   The catalog entry `config-module-entity` is also accepted under the folder name `module-entity`.

2. **Project state.**

   ```bash
   node <skill>/scripts/inspect-project.mjs --module <module> --aggregate <aggregate> --entity <entity> --identifier <login field>
   ```

   It only reads files. Its output decides, per step, between *run the child skill*, *evolve what exists* and *skip*.

3. **Plan.** Resolve every input against `references/defaults.md` and write the plan in the format of `references/checklists.md` ("Plan"): the resolved names, the specification of the entity, both use cases, the JWT contract and the action of each step. Show it to the user and continue; wait for an answer only when the "Mandatory lock" applies.

4. **Conditional skills.** `config-package-shared`, `config-new-module` and `shared-validation-rule` are needed only in some runs. When the plan needs one, run the catalog check again with `--require <name>[,<name>]` and stop if it is missing.

## Orchestration

The order is fixed. Each step runs one child skill (or one owned piece), then passes its checkpoint from `references/checklists.md` before the next step starts. The inputs of each child are in `references/handoffs.md`.

| # | Step | Skill | Skipped when |
| --- | --- | --- | --- |
| 1 | Project base | none (verification only) | never |
| 2 | Shared package | `config-package-shared` | `packages/shared` exists and exports its errors |
| 3 | Module | `config-new-module` | `modules/<module>` and its Nest module exist |
| 4 | Shared validation rules | `shared-validation-rule`, once per missing rule | every rule of the plan already exists |
| 5 | Aggregate | `module-aggregate` | the aggregate folder exists |
| 6 | Entity | `config-module-entity` (`module-entity`) | the entity is implemented with the planned fields and rules |
| 7 | Repository contract | `module-repository` | the contract declares CRUD and the lookup by login identifier |
| 8 | Provider contracts and use cases | owned glue, then `module-use-case` twice | contracts and both use cases are implemented as planned |
| 9 | Prisma schema and migration | `backend-prisma-sync-module` | the model matches the entity and the identifier is unique |
| 10 | Prisma repository | `backend-prisma-repository` | a class implements the whole contract |
| 11 | Provider implementations | `backend-provider-implementation`, once per contract | each contract has a concrete class |
| 12 | Shared Nest layer | `backend-nest-config` | filter, guard and decorator exist and are wired |
| 13 | Controllers and chain spec | `backend-nest-controller` twice, then owned glue | both endpoints, their scenarios and the chain spec exist |
| 14 | Final validation and report | none | never |

Shared validation rules run at step 4, before the entity and the use cases that consume them. Everything else follows the sequence of the specification.

### Step 1 - Project base

Verification only. The preflight must show the root `package.json`, `apps/backend` with `app.module.ts` and `main.ts`, the Prisma schema, `DbModule` and `PrismaService`. When one is missing, stop and name the skill that provides it: `config-project-fullstack` for the monorepo and the backend, `config-prisma` for the Prisma infrastructure. They are prerequisites and are not run by this skill.

### Step 2 - Shared package

Run `config-package-shared` only when `packages/shared` does not exist. Never pass `--force`: an existing package is kept as it is. When the package exists but its entry does not export the error classes, leave it; `backend-nest-config` handles that at step 12.

### Step 3 - Module

Run `config-new-module` only when the module does not exist, with the module name and the namespace. That skill also creates placeholder frontend files for the module; they are part of its fixed output, so leave them untouched and list them in the report. Never run it over an existing module.

### Step 4 - Shared validation rules

Compare every rule of the plan (entity fields and use case inputs) with `packages/shared/src/validation/rules`. Run `shared-validation-rule` once per rule that does not exist. The defaults need none.

### Step 5 - Aggregate

Run `module-aggregate` with the `example` scenario. The single example use case it creates is removed at step 8.

### Step 6 - Entity

Run the entity skill with the attributes and rules of the plan. The password attribute holds the stored hash, never the plain password. When the entity exists, change it only to add what the plan requires and the entity lacks, following the update guidance of the child skill.

### Step 7 - Repository contract

Run `module-repository` with type `crud` and one custom method, the lookup by login identifier (`findBy<Identifier>`). When the contract already exists without that method, add it in the update mode of the child skill, together with its fake and test.

### Step 8 - Provider contracts and use cases

1. Create the provider contracts that are missing, following `references/owned-glue.md`, section 1.
2. Run `module-use-case` for registration.
3. Run `module-use-case` for login.
4. Remove the untouched example use case, following `references/owned-glue.md`, section 2.

An existing use case is evolved in the update mode of the child skill, keeping its names and contracts.

### Step 9 - Prisma schema and migration

Run `backend-prisma-sync-module` for the module, stating that the login identifier column is unique. The migration needs the database: when it cannot be started, stop here and report; do not continue with an unsynchronized schema. Review the generated SQL before applying when the table already holds data.

### Step 10 - Prisma repository

Run `backend-prisma-repository` for the repository contract. When a Prisma class exists and lacks a method of the contract, complete that class instead of creating another one.

### Step 11 - Provider implementations

Run `backend-provider-implementation` once per provider contract, crypto first and token second, passing the JWT contract of the plan as constraints of the token provider.

### Step 12 - Shared Nest layer

Run `backend-nest-config`. The guard stays opt-in, so registration and login remain public. After it, confirm the guard and the token provider agree on the JWT contract: same secret variable, same algorithm, subject in `sub`.

### Step 13 - Controllers and chain spec

1. Run `backend-nest-controller` for registration (public).
2. Run `backend-nest-controller` for login (public).
3. Write the chain spec, following `references/owned-glue.md`, section 3.

An endpoint that already exists is kept; the child skill still adds what is missing in the integration file.

### Step 14 - Final validation and report

Run the final validation of `references/checklists.md` and write the final report with its template.

## Orchestration rules

1. **Delegate.** Open the child `SKILL.md` at its resolved path, or invoke it through the skill mechanism of the agent, and follow all of it. Pass the inputs of `references/handoffs.md`; the child reads the rest from the project.
2. **One name, everywhere.** The module, aggregate, entity, identifier, use case, provider and route names of the plan are passed unchanged to every step. A name is decided once, in Step 0.
3. **Build on the previous step.** Each handoff uses the files the earlier steps produced (the interface path, the use case class, the concrete class names), read from the repository, not assumed.
4. **Evolve, do not recreate.** When part of the structure exists, keep it and add what is missing. Never delete, rename or overwrite working code to match a default of this skill; the project wins over `references/defaults.md`.
5. **Respect the project.** Follow the conventions found in the repository (mock naming, import style, legacy contract names). Do not introduce a second architecture, an abstraction layer or a pattern the project does not use.
6. **Checkpoint before advancing.** A step is done only when the child's own verification passed and the step checkpoint passed. On failure, fix the cause inside the rules of the child skill and repeat the checkpoint. When it cannot be fixed, stop and report the step, the error and what is already in place.
7. **Child locks are real.** When a child skill says to stop and ask, answer from the plan if the plan holds the answer; otherwise relay the question to the user. Never bypass a lock.
8. **Tests belong to the children.** Each child creates its tests under its own contract, including 100% coverage where it demands it. Never lower a threshold, delete a test or add a coverage exclusion to get past a checkpoint.
9. **Simple by default.** No feature outside "Scope", no optional variant of a child skill unless the user asked for it.
10. **English only.** Every file created or changed by this run is written in English, including comments, test titles and request titles. Existing text in another language is left as it is.

## Report

End with the final report of `references/checklists.md`: skills used (with their paths), main files created or changed, tests executed and their results, what was not verified, and pending items or next steps. State plainly any step that was skipped and why.
