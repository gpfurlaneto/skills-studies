---
name: backend-nest-controller
description: Cria controllers padronizados no backend NestJS para expor casos de uso dos módulos de negócio, reaproveitando contratos existentes, integrando autenticação quando necessário e respeitando o tratamento centralizado de erros da aplicação.
---

# Backend Nest Controller

## Goal

Expose one use case of a business module (`modules/<module>`) as one HTTP endpoint of the NestJS backend, and deliver the manual integration tests for it in the same run.

One execution handles one use case and always produces or updates these three files:

| File | Role |
| --- | --- |
| `apps/backend/src/modules/<module>/<module>.controller.ts` | Thin HTTP adapter for the use case |
| `apps/backend/src/modules/<module>/<module>.module.ts` | Registers the controller and the concrete providers it needs |
| `apps/backend/src/modules/<module>/<module>.integration.http` | Runnable REST Client (VS Code) scenarios for the endpoint |

The controller only adapts HTTP to the use case. This skill does not create use cases, repositories, providers, guards, filters or login flows. When one of those is missing, it reports which skill has to run first.

Everything this skill needs is in this folder:

- `references/rest-client.md`: the REST Client syntax and the layout of the `.integration.http` file.
- `examples/README.md`: what each example demonstrates.
- `examples/01-public-register-user/`: public endpoint, `In` reused as the body.
- `examples/02-authenticated-transactions/`: protected endpoints, authenticated user, `@Param`, `@Query`, login chain in the `.http` file.

The examples show the expected shape. Routes, fields and the login response in them are illustrative; the generated files must come from what the project really has.

## Inputs

Required:

1. Module: name or an unambiguous path inside `modules/`.
2. Aggregate: name or an unambiguous path of the aggregate.
3. Use case: name of the use case to expose.
4. HTTP method: `get`, `post`, `put`, `patch` or `delete`.
5. Route path, when the user wants to set it explicitly. Otherwise use the default from "Route conventions".

Optional:

6. Whether the route is authenticated or public.
7. Whether the HTTP input can reuse the use case `In` directly.
8. Whether the use case depends on the authenticated user.
9. Binding rules (`@Body`, `@Param`, `@Query` or a combination).

## Mandatory lock

Stop and ask the user, without editing any file, when:

- the module, the aggregate, the use case or the HTTP method is missing;
- the use case name matches no file, or more than one file, in `modules/<module>/src/**/usecase/*.usecase.ts`;
- the use case is not exported through the aggregate `index.ts` and the module `index.ts` (the backend imports it from the module package, never by relative path);
- the method and path collide with an endpoint that already exists in the controller.

Never pick a use case by similarity.

## Step 1 - Read before writing

Read all of these. The generated code follows what they show, even when it differs from the examples of this skill.

1. `apps/backend/src/modules/auth/auth.controller.ts`: how the project builds a controller (constructor injection of concrete providers, use case instantiated inside the handler, import style).
2. `apps/backend/src/modules/auth/auth.module.ts`: how providers are registered and exported.
3. The target use case in `modules/<module>/src/**/usecase/*.usecase.ts`: input contract, output contract, constructor dependencies, errors it throws.
4. The `index.ts` of the aggregate and of the module, and `modules/<module>/package.json` for the package name (for example `@poupig/auth`).
5. The shared backend infrastructure, if it exists: `apps/backend/src/shared/**`, plus a search for anything related living elsewhere:
   `grep -rniE "APP_FILTER|APP_GUARD|useGlobalFilters|useGlobalGuards|UseGuards|createParamDecorator|JwtService|ExceptionFilter" apps/backend/src`
6. `apps/backend/src/app.module.ts` and `apps/backend/src/main.ts`.
7. The existing controller, Nest module and `apps/backend/src/modules/<module>/<module>.integration.http` of the target module, when they exist.
8. The entity and the validation rules the use case touches, so the test payloads satisfy them (and break them on purpose in the failure scenarios).

From this reading, settle three facts before writing:

- **Error handling**: centralized (an exception filter is registered in `main.ts` or through `APP_FILTER`) or per controller.
- **Authentication**: which guard, route decorator and current-user decorator exist, where they are exported from, and whether the guard is global (routes are protected unless marked public) or opt-in.
- **Login**: the real route that issues a token, its request body and the exact field of the response that carries the token. Find it by searching for the token signing call (`grep -rniE "signAsync|\.sign\(|login|sign-in|signin" apps/backend/src modules/*/src`) and reading the controller that exposes it.

## Step 2 - Decide the contract and the binding

Reuse the use case input interface (`<Name>In`, or the legacy `<Name>Input`) and its output as they are. Import them from the module package with a `type` import, as `auth.controller.ts` does.

| Source of the fields | Handler signature | Input given to the use case |
| --- | --- | --- |
| All fields come from the body | `@Body() input: <Name>In` | `input` |
| Only route identifiers | `@Param('id') id: string` | `{ id }` |
| Identifier plus body | `@Param('id') id: string, @Body() body: Omit<<Name>In, 'id'>` | `{ ...body, id }` |
| Filters and pagination | `@Query() query: Record<string, string>` | object built field by field |
| A field is the authenticated user | `@CurrentUser('id') userId: string, @Body() body: Omit<<Name>In, 'userId'>` | `{ ...body, userId }` |

Rules:

- Use `@Body()` for write payloads, `@Param()` for route identifiers and `@Query()` for filters and pagination.
- Query and route values arrive as strings. When `In` declares a number or boolean, convert it in the handler (`Number(query.page)`), and leave the value `undefined` when the parameter is absent so the use case defaults apply. That conversion is the only logic a handler may contain.
- A field that identifies the caller (`userId`, `ownerId`, `createdBy` and similar) always comes from the authenticated user, never from the body, the query or the route. Place it last when spreading so the client cannot override it.
- Create a controller DTO only when the HTTP payload cannot be expressed as the `In` or an `Omit`/`Pick` of it. Put it in the controller file, derived from the `In` type. Never redeclare fields the domain already declares.
- Return what the use case returns. When it returns `void`, return nothing: `POST` keeps the default `201`, and `PUT`, `PATCH` and `DELETE` get `@HttpCode(HttpStatus.NO_CONTENT)`.

## Step 3 - Write the controller

Create the controller if the module has none; otherwise add one handler to it. Keep every existing endpoint, import and helper untouched.

- Class `<Module>Controller` with `@Controller('<module>')`.
- Handler name: the use case class name in camelCase (`RegisterUser` -> `registerUser`).
- Dependencies: follow `auth.controller.ts`. Inject the concrete backend classes in the controller constructor (`private readonly`) and build the use case inside the handler with `new <UseCase>(...)`, in the order of the use case constructor. Add only the constructor parameters that are missing.
- Find each concrete class with `grep -rn "implements <Interface>" apps/backend/src`.
- Keep the import suffix of the backend (`.js` on relative imports, since it is ESM).
- No business rules, no validation, no persistence calls, no token parsing, no logging.

Error handling:

- Centralized filter present: no `try/catch`, no `HttpException` conversion, no error imports. Let the error propagate.
- No centralized filter, and the controller already has a local helper (such as `handleDomainError` in `auth.controller.ts`): wrap the new handler the same way its siblings do, so the controller stays consistent.
- No centralized filter and no local helper: let the error propagate, do not copy the helper into another controller, and report that domain errors will answer `500` until `backend-nest-config` is applied.

## Step 4 - Authentication

The route is authenticated when the user says so, when the use case input carries the caller identity, or when the backend guard is global and the user did not ask for a public route. If none of these settles it, ask.

- Reuse the guard and decorators found in Step 1 (in this project they come from `backend-nest-config`: `@Auth()`, `@CurrentUser()`, `AuthenticatedUser`, imported from `apps/backend/src/shared/index.js`).
- Apply the route decorator on the handler. Move it to the class only when every endpoint of the controller is protected.
- With a global guard, mark a public route with the project's public decorator instead.
- Read the caller only through the current-user decorator. Never read `request.headers.authorization` or decode a token in a controller.

When the route must be protected and the backend has no guard:

- If the use case needs the caller identity, stop and report that `backend-nest-config` must run first. There is no safe source for that value.
- Otherwise write the endpoint with a single `// TODO(backend-nest-controller): protect this route once the shared auth guard exists` above the handler, and state in the final report that the route is currently open.

Never create a guard, a strategy, a decorator or a login endpoint in this skill.

## Step 5 - Update the Nest module

In `apps/backend/src/modules/<module>/<module>.module.ts`:

- The controller is listed in `controllers`.
- Every concrete class injected by the controller is in `providers`, or comes from an imported Nest module that exports it (import that module; do not register the same class twice).
- `DbModule` is imported when a Prisma repository is registered.
- The module is imported in `AppModule`. Add it only if it is missing.

When a use case dependency has no concrete implementation in the backend, stop before writing the endpoint (the controller would not compile) and report the missing piece and the skill that creates it: `backend-prisma-repository` for a repository interface, a provider implementation for any other interface. Do not write a stub, an in-memory fake or Prisma code here.

## Step 6 - Write the integration file

Read `references/rest-client.md` and follow its layout. Create `apps/backend/src/modules/<module>/<module>.integration.http`, or extend the existing one without changing or removing its requests.

Required content:

1. The usage header and the variables block at the top (`@baseUrl`, `@<module>Url`, and `@entityVersion` when the file creates data). Add only the variables that are missing.
2. For a protected route, a `Setup` section before the endpoint scenarios, using the real routes found in Step 1:
   - create the user when login needs one and the project has a registration route;
   - log in with a named request;
   - store the token in `@token` from the login response.
   Reuse the section if the file already has one.
3. Preparatory requests for any other data the endpoint needs (for example a parent entity whose `id` goes in the payload), each one named, with the returned value captured in a variable.
4. The scenarios of the new endpoint, appended at the end:
   - the success case, with a payload that satisfies the real contract and the real validation rules;
   - one failure case per distinct rule the use case or entity really enforces on the input, up to three;
   - `without token` expecting `401`, for a protected route;
   - `not found`, when the route has an identifier and the use case throws a not-found error.
5. A named request (`# @name`) wherever a later request uses its response.

Constraints:

- Every value used by a request is produced inside the file or declared at its top. No step may depend on something done outside the file, other than starting the backend and its database.
- Payload fields, routes and response paths must match the code. Do not write a field, a status or a token path that was not read in the source.
- If the route is protected and the project has no login route, do not invent one. Declare `@token =` empty at the top with a comment saying where to paste a token, and report it.
- Use `@entityVersion` in every unique value shared between requests (the email used to register and then to log in). Use `{{$timestamp}}` or `{{$guid}}` only for values no other request needs.
- New content is written in English. Existing requests keep their text.

## Step 7 - Verify

1. `npm run build` in `apps/backend`. Fix every type error introduced by the change.
2. `npm run lint` in `apps/backend` when the script exists.
3. If the backend and its database are already running, replay the success scenario (and the login chain, when present) with `curl` and compare the status and body with what the `.http` file expects. Do not start containers or apply migrations for this; if the environment is down, say the scenarios were not executed.

## Step 8 - Report

State, in this order:

- the endpoint: method, full path, public or protected, handler name;
- the contract reused, and any DTO created with the reason;
- what changed in each of the three files;
- how to run the scenarios (file path, which request to send first);
- what was verified and what was not;
- anything left pending and the skill that resolves it (missing provider, missing shared auth or error handling, missing login route, an open route that should be protected).

## Route conventions

Final URL: `/<module>/<path>`. When the user gives no path, derive it from the aggregate in kebab-case plural (`dashboard` -> `dashboards`):

| Use case | Method | Path |
| --- | --- | --- |
| Create | `post` | `<aggregates>` |
| Find by id | `get` | `<aggregates>/:id` |
| Find page / list | `get` | `<aggregates>` |
| Update | `put` or `patch` | `<aggregates>/:id` |
| Delete | `delete` | `<aggregates>/:id` |
| Custom action on one item (`In` has `id`) | given method | `<aggregates>/:id/<action>` |
| Custom action without an item | given method | `<aggregates>/<action>` |

`<action>` is the verb of the use case in kebab-case (`PayTransaction` -> `pay`). Path segments are lowercase kebab-case, and route parameters use the name of the `In` field they fill.

## Rules

- One use case per execution, one handler per use case.
- The handler body is: build the input, instantiate the use case, execute, return.
- Reuse `In` and the use case output; never duplicate a domain contract.
- Never duplicate error handling that is already centralized.
- Add authentication only when the route calls for it, and only through the infrastructure that exists.
- Never edit files inside `modules/<module>/src/**` or `packages/shared/**`.
- Preserve existing endpoints, providers and `.http` requests.
- The integration file is part of the delivery, not an optional follow-up.
- All generated code, comments and request titles are written in English.
