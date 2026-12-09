# Checklists and templates

## 1. Plan (Step 0)

Written once, before any change, and shown to the user.

```
Authentication plan

Names
  module:            <module>            (package <package name | to be created>)
  aggregate:         <aggregate>
  entity:            <Entity>
  login identifier:  <identifier>
  use cases:         <Register>, <Login>
  routes:            POST /<module>/<register path>, POST /<module>/<login path>

Entity <Entity>
  <field>: <type>    rules: <rules>      (<from the user | inferred | existing>)
  ...

Registration
  input:      <fields>
  behaviour:  <numbered steps>

Login
  input:      <fields>
  output:     <fields>
  behaviour:  <numbered steps>

JWT
  subject: sub = <entity> id | claims: <none | list> | algorithm: <alg>
  secret: JWT_SECRET | expiration: JWT_EXPIRES_IN (default <value>)

Steps
   1 base              verify
   2 shared package    <run config-package-shared | skip: exists>
   3 module            <run config-new-module | skip: exists>
   4 shared rules      <run shared-validation-rule for <rules> | skip: none missing>
   5 aggregate         <run | skip: exists>
   6 entity            <run | evolve: <what> | skip: implemented>
   7 repository        <run | evolve: add findBy<Identifier> | skip>
   8 use cases         contracts: <create <list> | skip>; <Register>: <run | evolve: <what> | skip>; <Login>: <run | evolve | skip>
   9 prisma sync       <run | skip: in sync>
  10 prisma repository <run | evolve: <what> | skip>
  11 providers         crypto: <run | skip>; token: <run | skip>
  12 nest config       <run | skip>
  13 controllers       register: <run | skip>; login: <run | skip>; chain spec: <write | skip>
  14 validation        run

Out of scope in this run: <list from "Scope", minus what the user asked for>
Assumptions: <every default that replaced a missing input>
```

Decide each action from the output of `scripts/inspect-project.mjs`:

| Step | Skip when the inspection shows | Evolve when |
| --- | --- | --- |
| 2 | `packages/shared` exists | never (an existing package is not rebuilt) |
| 3 | module exists, Nest module exists and is registered in `AppModule` | the domain module exists without its Nest module: stop and report, `config-new-module` cannot run over an existing module |
| 5 | aggregate folder exists | never |
| 6 | entity implemented, every planned field present | a planned field or rule is missing |
| 7 | contract exists and declares the lookup method | the contract exists without the lookup method |
| 8 | both contracts exist, both use cases implemented with the planned behaviour | a use case exists but lacks a planned step (read it; the inspection only tells that it exists) |
| 9 | model exists, matches the entity, identifier unique | fields differ or the identifier is not unique |
| 10 | a class implements the contract, including the lookup method | the class lacks a method |
| 11 | each provider contract has an implementation | never (a second implementation is not created) |
| 12 | filter registered, guard and param decorator present, `SharedAuthModule` imported | part of the layer exists: the child merges |
| 13 | both use cases exposed, integration file present, chain spec present | one endpoint or the chain spec is missing |

## 2. Checkpoint of each step

Common to every step that ran:

- the child skill's own verification passed, and its report was read;
- `scripts/inspect-project.mjs` now shows the fact the step was meant to produce;
- `git status --short` lists only paths the step is allowed to touch.

Then the specific checks:

| Step | Checks | Allowed paths |
| --- | --- | --- |
| 1 | every base item of the inspection is `yes` | none |
| 2 | the shared package builds and its tests pass (done by the child) | `packages/shared/**`, `package.json` files, lockfile |
| 3 | `modules/<module>` builds, its tests pass, `GET /<module>` answered (done by the child) | `modules/<module>/**`, `apps/backend/src/modules/<module>/**`, `apps/backend/src/app.module.ts`, `apps/frontend/**` (placeholders of the child), `package.json` files, lockfile |
| 4 | each new rule is exported and at 100% coverage; shared tests pass | `packages/shared/src/validation/**`, `packages/shared/test/**` |
| 5 | `tsc --noEmit` on the module passes | `modules/<module>/src/<aggregate>/**`, `modules/<module>/src/index.ts` |
| 6 | child verification: 100% coverage of the entity file; the password rule validates a hash, not a plain password | the entity file, its test, export lines |
| 7 | child verification: 100% coverage of the fake; the lookup method is declared, implemented in the fake and tested | the contract, the fake, its test, export lines |
| 8 | contracts compile and are exported; each use case at 100% coverage by its own test; login fails with the same error for an unknown identifier and for a wrong password; the example use case is gone or reported | `modules/<module>/src/<aggregate>/provider/**`, `.../usecase/**`, `modules/<module>/test/**` |
| 9 | a migration was created and applied, or the child reported the module was already in sync; the Prisma client was generated; the identifier is unique in the model | `apps/backend/prisma/models/<module>.model.prisma`, `apps/backend/prisma/migrations/**` |
| 10 | the class implements every method of the contract; the backend builds; nothing under `modules/` changed | `apps/backend/src/modules/<module>/**` |
| 11 | one concrete class and one spec per contract, both registered in the Nest module; backend tests pass; `JWT_SECRET` is in `.env.example`; nothing under `modules/` or `packages/` changed | `apps/backend/src/modules/<module>/**`, `apps/backend/package.json`, lockfile, `apps/backend/.env.example`, `apps/backend/.env` |
| 12 | filter registered in `main.ts`; `SharedAuthModule` imported in `AppModule`; the guard is not global (unless asked); controllers have no local error handling and no import from `packages/shared/dist`; the guard reads the same secret variable and algorithm as the token provider | `apps/backend/src/shared/**`, `apps/backend/src/main.ts`, `apps/backend/src/app.module.ts`, existing controllers, `apps/backend/package.json`, lockfile, `.env.example`, `.env`, and `packages/shared/src/index.ts` only when the child had to export the errors |
| 13 | both routes exist and are public; no `try/catch` in the handlers; the integration file has the success and failure scenarios of both endpoints; the chain spec passes | `apps/backend/src/modules/<module>/**` |

A checkpoint that fails is fixed inside the rules of the skill that owns the step, then checked again. Two failed attempts on the same checkpoint: stop and report.

## 3. Final validation (Step 14)

Run from the monorepo root, in this order. Package names come from the `package.json` files.

1. `npm run build` (the whole monorepo).
2. `npm test -w <shared package>`, only when `packages/shared` changed in this run.
3. `npm test -w <module package>`: the full domain suite, with coverage.
4. `npm test -w <backend package>`: every backend spec, including the provider specs and the chain spec.
5. `npm run lint -w <backend package>`, when the script exists.
6. `node <skill>/scripts/inspect-project.mjs ...`: every step shows its result.
7. `git status --short`: every changed path belongs to a step that ran; nothing under `apps/frontend` except the placeholders of `config-new-module`, when step 3 ran.
8. Live check, only when the database of step 9 is running: start the built backend on a free port, then
   - register a new user: success;
   - register the same identifier again: the already-exists error, in the standard error payload;
   - log in with the right password: a token is returned;
   - log in with a wrong password and with an unknown identifier: the same `401` payload;
   then stop the backend. When the database is not running, do not start containers for this; state that the live check was not executed.

Consistency review, by reading the final files:

- one name per concept across domain, Prisma, backend and routes;
- the plain password is never stored, logged or returned, and no output contract carries the hash;
- the secret is read from the environment and appears in no source file; `.env.example` holds a placeholder only;
- no file was left with a `TODO(module-...)` marker of a child skill.

Anything that fails here goes back to the step that owns it.

## 4. Final report

```
Authentication base: <done | stopped at step N>

Skills used
  <step> <skill> (<resolved path>): <one line of what it did>
  ...
Skipped
  <step> <skill>: <reason>

Written by the orchestrator
  <provider contracts created | none>
  <example use case removed | kept: reason>
  <chain spec path>

Main files
  domain:       <entity, repository contract, provider contracts, use cases>
  persistence:  <prisma model, migration name, prisma repository>
  backend:      <provider implementations, shared layer, controller, integration file>
  config:       <dependencies added, environment variables added>

Endpoints
  POST /<module>/<register path>   public
  POST /<module>/<login path>      public   -> { token }

Tests executed
  <command>: <result, with counts and coverage where the child demands 100%>
  ...
Not verified
  <what was not executed and why>

How to protect an endpoint of another module
  <the auth decorator and the current-user decorator, with their import path>

Pending and next steps
  <real values for JWT_SECRET in each environment>
  <anything a child reported as pending>
  <out-of-scope items: refresh token, roles, password recovery, e-mail confirmation, frontend integration>
```

Report failures as they are, with the command and its output. Never mark a step as done when its checkpoint did not pass.

## 5. Stop report: missing skill

```
Stopped before starting: required skill not found.

Missing: <skill name> (step <N>: <what it is needed for>)
Looked in: <catalog roots>
Found: <the other skills and their paths>

Nothing was changed. Add the skill to the catalog and run this skill again.
```

## 6. Stop report: failed step

```
Stopped at step <N> (<skill>).

What failed: <command or check>
Output: <the relevant lines>
Already in place: <steps completed and their main files>
Not started: <remaining steps>

To resume: fix <cause> and run this skill again; completed steps are detected and skipped.
```
