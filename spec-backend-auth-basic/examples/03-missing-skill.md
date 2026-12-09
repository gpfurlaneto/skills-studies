# Example 03 - A required skill is missing

## Request

> Create the backend authentication for the `account` aggregate, entity `Account`, with `username: string` and `password: string`. Login by username.

## Preflight

`check-catalog.mjs` exits with code `1`:

```
Catalog roots: .agents/skills, .claude/skills

  step  2  config-package-shared            found                              .claude/skills/config-package-shared
  step  3  config-new-module                found                              .claude/skills/config-new-module
  step  4  shared-validation-rule           found                              .claude/skills/shared-validation-rule
  step  5  module-aggregate                 found                              .claude/skills/module-aggregate
  step  6  config-module-entity             found                              .claude/skills/module-entity  (resolved through alias "module-entity")
  step  7  module-repository                found                              .claude/skills/module-repository
  step  8  module-use-case                  found                              .claude/skills/module-use-case
  step  9  backend-prisma-sync-module       found                              .claude/skills/backend-prisma-sync-module
  step 10  backend-prisma-repository        found                              .claude/skills/backend-prisma-repository
  step 11  backend-provider-implementation  MISSING                            -
  step 12  backend-nest-config              found                              .claude/skills/backend-nest-config
  step 13  backend-nest-controller          found                              .agents/skills/backend-nest-controller

STOP: missing required skill(s): backend-provider-implementation
```

## What the skill does

It stops. It does not run the project inspection, does not write the plan and does not start steps 1 to 10 "while waiting": a half-built authentication with no password hashing and no token is worse than none.

It does not write the bcrypt or JWT classes by hand either. The request was to build from the catalog, and those classes are the contract of the missing skill.

## Report

```
Stopped before starting: required skill not found.

Missing: backend-provider-implementation (step 11: concrete crypto and JWT providers in the backend)
Looked in: .agents/skills, .claude/skills
Found: config-package-shared, config-new-module, shared-validation-rule, module-aggregate,
       config-module-entity (as module-entity), module-repository, module-use-case,
       backend-prisma-sync-module, backend-prisma-repository, backend-nest-config,
       backend-nest-controller

Nothing was changed. Add the skill to the catalog and run this skill again.
```

## Variant: a conditional skill

`config-new-module`, `config-package-shared` and `shared-validation-rule` are checked as required only when the plan needs them. If the module `auth` already exists, a missing `config-new-module` does not stop the run. If the module has to be created, the second catalog check (`--require config-new-module`) fails and the run stops the same way, still before any change.
