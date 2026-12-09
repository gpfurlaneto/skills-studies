#!/usr/bin/env node
// Reports what already exists in the repository for each orchestration step of
// spec-backend-auth-basic, so the run evolves the project instead of recreating it.
//
// Usage (from the monorepo root):
//   node <this-skill>/scripts/inspect-project.mjs --aggregate <name>
//        [--module <name>] [--entity <name>] [--identifier <field>]
//        [--cwd <dir>] [--json]
//
// Defaults: --module auth, --entity = aggregate, --identifier email.
// The script only reads files. It reports facts; SKILL.md says what to do with them.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import process from "node:process";

function fail(message) {
  console.error(`inspect-project: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const options = { module: "auth", identifier: "email", cwd: process.cwd(), json: false };
  const valued = new Set(["--module", "--aggregate", "--entity", "--identifier", "--cwd"]);

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];

    if (arg === "--json") {
      options.json = true;
    } else if (valued.has(arg)) {
      const value = argv[++index];
      if (value === undefined) fail(`missing value for ${arg}`);
      options[arg.slice(2)] = value;
    } else {
      fail(`unknown argument "${arg}"`);
    }
  }

  if (!options.aggregate) fail("--aggregate is required");
  options.cwd = resolve(options.cwd);
  options.entity ??= options.aggregate;

  return options;
}

function words(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

const kebab = (value) => words(value).join("-");
const pascal = (value) =>
  words(value)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");

const options = parseArgs(process.argv.slice(2));
const root = options.cwd;
const moduleName = kebab(options.module);
const aggregate = kebab(options.aggregate);
const entityFile = kebab(options.entity);
const Entity = pascal(options.entity);
const Identifier = pascal(options.identifier);

const at = (...parts) => join(root, ...parts);
const rel = (file) => relative(root, file);
const isFile = (file) => existsSync(file) && statSync(file).isFile();
const isDir = (dir) => existsSync(dir) && statSync(dir).isDirectory();
const read = (file) => (isFile(file) ? readFileSync(file, "utf8") : "");
const readJson = (file) => {
  try {
    return JSON.parse(read(file));
  } catch {
    return null;
  }
};

function listFiles(dir, predicate) {
  if (!isDir(dir)) return [];
  const found = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "coverage", ".turbo"].includes(entry.name)) continue;
    const full = join(dir, entry.name);

    if (entry.isDirectory()) found.push(...listFiles(full, predicate));
    else if (predicate(entry.name)) found.push(full);
  }

  return found.sort();
}

function interfacesIn(file) {
  return [...read(file).matchAll(/export\s+interface\s+([A-Za-z0-9_]+)/g)].map((match) => match[1]);
}

// --- paths -----------------------------------------------------------------

const backend = at("apps", "backend");
const backendSrc = join(backend, "src");
const backendModuleDir = join(backendSrc, "modules", moduleName);
const sharedDir = at("packages", "shared");
const moduleDir = at("modules", moduleName);
const aggregateDir = join(moduleDir, "src", aggregate);
const nestSharedDir = join(backendSrc, "shared");

const backendTs = listFiles(backendSrc, (name) => name.endsWith(".ts"));
const backendSources = backendTs.filter((file) => !file.endsWith(".spec.ts"));
const implementersOf = (name) =>
  backendSources
    .filter((file) => new RegExp(`implements\\s+[^{]*\\b${name}\\b`).test(read(file)))
    .map(rel);

// --- step 1: base ------------------------------------------------------------

const backendPackage = readJson(join(backend, "package.json"));
const backendDeps = { ...backendPackage?.dependencies, ...backendPackage?.devDependencies };

const base = {
  rootPackageJson: isFile(at("package.json")),
  backendPackageJson: Boolean(backendPackage),
  backendPackageName: backendPackage?.name ?? null,
  appModule: isFile(join(backendSrc, "app.module.ts")),
  mainTs: isFile(join(backendSrc, "main.ts")),
  typescriptConfigBase: isFile(at("packages", "typescript-config", "base.json")),
  prismaSchema: isFile(join(backend, "prisma", "schema.prisma")),
  prismaService: isFile(join(backendSrc, "db", "prisma.service.ts")),
  dbModule: isFile(join(backendSrc, "db", "db.module.ts")),
};

// --- step 2: shared package ---------------------------------------------------

const sharedPackage = readJson(join(sharedDir, "package.json"));
const sharedErrorIndex = read(join(sharedDir, "src", "error", "index.ts"));
const sharedRuleFiles = listFiles(join(sharedDir, "src", "validation", "rules"), (name) =>
  name.endsWith(".rule.ts"),
);

const shared = {
  exists: Boolean(sharedPackage),
  packageName: sharedPackage?.name ?? null,
  entryExportsErrors: /from\s+["']\.\/error["']/.test(read(join(sharedDir, "src", "index.ts"))),
  unauthorizedError: /unauthorized\.error/.test(sharedErrorIndex),
  validationRules: sharedRuleFiles.map((file) => file.split(/[\\/]/).pop().replace(/\.rule\.ts$/, "")),
};

// --- step 3: module -----------------------------------------------------------

const modulePackage = readJson(join(moduleDir, "package.json"));
const appModuleText = read(join(backendSrc, "app.module.ts"));
const moduleClass = `${pascal(moduleName)}Module`;

const moduleState = {
  exists: Boolean(modulePackage) && isFile(join(moduleDir, "src", "index.ts")),
  packageName: modulePackage?.name ?? null,
  nestModule: isFile(join(backendModuleDir, `${moduleName}.module.ts`)),
  registeredInAppModule: new RegExp(`\\b${moduleClass}\\b`).test(appModuleText),
  mockNaming: (() => {
    const mocks = listFiles(join(moduleDir, "test", "mock"), (name) => name.endsWith(".ts"));
    if (mocks.some((file) => /\.mock\.ts$/.test(file))) return "*.mock.ts";
    if (mocks.some((file) => /[\\/]fake-[^\\/]+\.ts$/.test(file))) return "fake-*.ts";
    return null;
  })(),
};

// --- step 5: aggregate ---------------------------------------------------------

const aggregateState = {
  exists: isDir(aggregateDir),
  path: rel(aggregateDir),
  exportedFromModuleIndex: new RegExp(`from\\s+["']\\./${aggregate}["']`).test(
    read(join(moduleDir, "src", "index.ts")),
  ),
};

// --- step 6: entity ------------------------------------------------------------

const entityPath = join(aggregateDir, "model", `${entityFile}.entity.ts`);
const entityText = read(entityPath);
const stateBody = new RegExp(`interface\\s+${Entity}State[^{]*{([\\s\\S]*?)\\n}`).exec(entityText);
const entityFields = stateBody
  ? [...stateBody[1].matchAll(/^\s*([A-Za-z0-9_]+)\??\s*:/gm)].map((match) => match[1])
  : [];

const entityState = {
  exists: isFile(entityPath),
  path: rel(entityPath),
  fields: entityFields,
  placeholder: isFile(entityPath) && (entityFields.length === 0 || /\bTODO\b/.test(entityText)),
  hasIdentifierField: entityFields.includes(options.identifier),
  test: listFiles(join(moduleDir, "test"), (name) => name === `${entityFile}.entity.test.ts`).map(rel),
};

// --- step 7: repository contract -------------------------------------------------

const repositoryFiles = listFiles(join(aggregateDir, "provider"), (name) => name.endsWith(".repository.ts"));
const repositoryPath =
  repositoryFiles.find((file) => new RegExp(`interface\\s+${Entity}Repository\\b`).test(read(file))) ??
  join(aggregateDir, "provider", `${aggregate}.repository.ts`);
const repositoryText = read(repositoryPath);
const lookupMethod = `findBy${Identifier}`;

const repository = {
  exists: new RegExp(`interface\\s+${Entity}Repository\\b`).test(repositoryText),
  path: rel(repositoryPath),
  interface: `${Entity}Repository`,
  lookupMethod,
  hasLookupMethod: new RegExp(`\\b${lookupMethod}\\s*\\(`).test(repositoryText),
  fake: listFiles(join(moduleDir, "test", "mock"), (name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .filter((file) => new RegExp(`implements\\s+${Entity}Repository\\b`).test(read(file)))
    .map(rel),
};

// --- step 8: provider contracts and use cases --------------------------------------

const providerContracts = listFiles(join(aggregateDir, "provider"), (name) => name.endsWith(".provider.ts")).map(
  (file) => {
    const text = read(file);
    const interfaces = interfacesIn(file).filter((name) => /Provider$/.test(name));

    return {
      path: rel(file),
      interfaces,
      methods: [...text.matchAll(/^\s*([a-zA-Z0-9_]+)\s*\(/gm)].map((match) => match[1]),
      implementations: Object.fromEntries(interfaces.map((name) => [name, implementersOf(name)])),
    };
  },
);

const useCases = listFiles(join(aggregateDir, "usecase"), (name) => name.endsWith(".usecase.ts")).map((file) => {
  const text = read(file);
  const name = file.split(/[\\/]/).pop().replace(/\.usecase\.ts$/, "");

  return {
    name,
    path: rel(file),
    class: /export\s+class\s+([A-Za-z0-9_]+)/.exec(text)?.[1] ?? null,
    placeholder: /is not implemented yet/.test(text),
    test: listFiles(join(moduleDir, "test"), (testName) => testName === `${name}.usecase.test.ts`).map(rel),
  };
});

// --- step 9: prisma model ----------------------------------------------------------

const prismaModelPath = join(backend, "prisma", "models", `${moduleName}.model.prisma`);
const prismaModelText = read(prismaModelPath);
const prismaModelBody = new RegExp(`model\\s+${Entity}\\s*{([\\s\\S]*?)\\n}`).exec(prismaModelText);
const migrationsDir = join(backend, "prisma", "migrations");

const prisma = {
  modelFile: rel(prismaModelPath),
  modelFileExists: isFile(prismaModelPath),
  hasEntityModel: Boolean(prismaModelBody),
  identifierIsUnique: prismaModelBody
    ? new RegExp(`^\\s*${options.identifier}\\b.*@unique`, "m").test(prismaModelBody[1]) ||
      new RegExp(`@@unique\\(\\[[^\\]]*\\b${options.identifier}\\b`).test(prismaModelBody[1])
    : false,
  migrations: isDir(migrationsDir)
    ? readdirSync(migrationsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [],
};

// --- step 10: prisma repository ------------------------------------------------------

const prismaRepositoryFiles = implementersOf(`${Entity}Repository`);

const prismaRepository = {
  implementations: prismaRepositoryFiles,
  implementsLookupMethod: prismaRepositoryFiles.some((file) =>
    new RegExp(`\\b${lookupMethod}\\s*\\(`).test(read(at(file))),
  ),
};

// --- step 11: environment and libraries ------------------------------------------------

const envExample = read(join(backend, ".env.example"));

const technical = {
  dependencies: Object.fromEntries(
    ["bcrypt", "@nestjs/jwt", "jsonwebtoken", "@nestjs/config"].map((name) => [name, backendDeps[name] ?? null]),
  ),
  envExample: {
    exists: isFile(join(backend, ".env.example")),
    JWT_SECRET: /^JWT_SECRET=/m.test(envExample),
    JWT_EXPIRES_IN: /^JWT_EXPIRES_IN=/m.test(envExample),
  },
  envFileExists: isFile(join(backend, ".env")),
};

// --- step 12: shared nest layer -----------------------------------------------------------

const grepBackend = (pattern) => backendSources.filter((file) => pattern.test(read(file))).map(rel);

const nestShared = {
  folder: rel(nestSharedDir),
  folderExists: isDir(nestSharedDir),
  index: isFile(join(nestSharedDir, "index.ts")),
  exceptionFilter: grepBackend(/implements\s+ExceptionFilter\b/),
  guard: grepBackend(/implements\s+CanActivate\b/),
  paramDecorators: grepBackend(/createParamDecorator\s*\(/),
  filterRegistered: /useGlobalFilters\s*\(/.test(read(join(backendSrc, "main.ts"))) || /APP_FILTER/.test(appModuleText),
  guardIsGlobal: /APP_GUARD/.test(appModuleText) || /useGlobalGuards\s*\(/.test(read(join(backendSrc, "main.ts"))),
  sharedAuthModuleImported: /\bSharedAuthModule\b/.test(appModuleText),
};

// --- step 13: controller ---------------------------------------------------------------------

const controllerPath = join(backendModuleDir, `${moduleName}.controller.ts`);
const controllerText = read(controllerPath);
const integrationPath = join(backendModuleDir, `${moduleName}.integration.http`);

const controller = {
  exists: isFile(controllerPath),
  path: rel(controllerPath),
  routes: [...controllerText.matchAll(/@(Get|Post|Put|Patch|Delete)\(\s*(?:["'`]([^"'`]*)["'`])?\s*\)/g)].map(
    (match) => `${match[1].toUpperCase()} /${[moduleName, match[2]].filter(Boolean).join("/")}`,
  ),
  useCasesInstantiated: [
    ...new Set([...controllerText.matchAll(/new\s+([A-Z][A-Za-z0-9_]*)\s*\(/g)].map((match) => match[1])),
  ].filter((name) => !/(Exception|Error)$/.test(name)),
  localErrorHandling: /handleDomainError|HttpException|\btry\s*{/.test(controllerText),
  importsSharedFromDist: /packages\/shared\/dist/.test(controllerText),
  integrationFile: isFile(integrationPath) ? rel(integrationPath) : null,
  authChainSpec: backendTs.filter((file) => file.endsWith("auth-chain.spec.ts")).map(rel),
};

// --- output --------------------------------------------------------------------------------------

const result = {
  inputs: {
    module: moduleName,
    aggregate,
    entity: Entity,
    identifier: options.identifier,
  },
  base,
  shared,
  module: moduleState,
  aggregate: aggregateState,
  entity: entityState,
  repository,
  providerContracts,
  useCases,
  prisma,
  prismaRepository,
  technical,
  nestShared,
  controller,
};

if (options.json) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

const yesNo = (value) => (value ? "yes" : "no");
const list = (values) => (values.length > 0 ? values.join(", ") : "none");
const line = (label, value) => console.log(`  ${label.padEnd(34)} ${value}`);
const section = (title) => console.log(`\n${title}`);

console.log(`Module "${moduleName}", aggregate "${aggregate}", entity "${Entity}", login identifier "${options.identifier}"`);

section("Step 1 - Base");
line("root package.json", yesNo(base.rootPackageJson));
line("apps/backend (package, app, main)", yesNo(base.backendPackageJson && base.appModule && base.mainTs));
line("backend workspace name", base.backendPackageName ?? "-");
line("Prisma schema", yesNo(base.prismaSchema));
line("DbModule + PrismaService", yesNo(base.dbModule && base.prismaService));

section("Step 2 - Shared package");
line("packages/shared", shared.exists ? shared.packageName : "missing");
line("entry exports errors", yesNo(shared.entryExportsErrors));
line("UnauthorizedError", yesNo(shared.unauthorizedError));
line("validation rules", String(shared.validationRules.length));

section("Step 3 - Module");
line(`modules/${moduleName}`, moduleState.exists ? moduleState.packageName : "missing");
line("Nest module", yesNo(moduleState.nestModule));
line("registered in AppModule", yesNo(moduleState.registeredInAppModule));
line("test/mock naming", moduleState.mockNaming ?? "-");

section("Step 5 - Aggregate");
line(aggregateState.path, aggregateState.exists ? "exists" : "missing");

section("Step 6 - Entity");
line(entityState.path, entityState.exists ? (entityState.placeholder ? "placeholder" : "implemented") : "missing");
line("state fields", list(entityState.fields));
line(`has "${options.identifier}" field`, yesNo(entityState.hasIdentifierField));
line("entity test", list(entityState.test));

section("Step 7 - Repository contract");
line(repository.path, repository.exists ? "exists" : "missing");
line(`declares ${lookupMethod}`, yesNo(repository.hasLookupMethod));
line("in-memory fake", list(repository.fake));

section("Step 8 - Provider contracts and use cases");
if (providerContracts.length === 0) line("provider contracts", "none");
for (const contract of providerContracts) {
  line(contract.path, `${list(contract.interfaces)} [${list(contract.methods)}]`);
}
if (useCases.length === 0) line("use cases", "none");
for (const useCase of useCases) {
  const status = useCase.placeholder ? "placeholder" : "implemented";
  line(useCase.path, `${useCase.class ?? "?"} (${status}; test: ${list(useCase.test)})`);
}

section("Step 9 - Prisma model");
line(prisma.modelFile, prisma.modelFileExists ? "exists" : "missing");
line(`model ${Entity}`, yesNo(prisma.hasEntityModel));
line(`"${options.identifier}" is unique`, yesNo(prisma.identifierIsUnique));
line("migrations", list(prisma.migrations));

section("Step 10 - Prisma repository");
line(`implements ${Entity}Repository`, list(prismaRepository.implementations));
line(`implements ${lookupMethod}`, yesNo(prismaRepository.implementsLookupMethod));

section("Step 11 - Provider implementations");
for (const contract of providerContracts) {
  for (const [name, files] of Object.entries(contract.implementations)) line(`implements ${name}`, list(files));
}
line(
  "libraries",
  Object.entries(technical.dependencies)
    .map(([name, version]) => `${name}: ${version ?? "not installed"}`)
    .join(", "),
);
line(".env.example JWT_SECRET", yesNo(technical.envExample.JWT_SECRET));

section("Step 12 - Shared Nest layer");
line(nestShared.folder, nestShared.folderExists ? "exists" : "missing");
line("exception filter", list(nestShared.exceptionFilter));
line("filter registered", yesNo(nestShared.filterRegistered));
line("guard", list(nestShared.guard));
line("guard is global", yesNo(nestShared.guardIsGlobal));
line("param decorators", list(nestShared.paramDecorators));
line("SharedAuthModule in AppModule", yesNo(nestShared.sharedAuthModuleImported));

section("Step 13 - Controller");
line(controller.path, controller.exists ? "exists" : "missing");
line("routes", list(controller.routes));
line("use cases exposed", list(controller.useCasesInstantiated));
line("local error handling", yesNo(controller.localErrorHandling));
line("imports packages/shared/dist", yesNo(controller.importsSharedFromDist));
line("integration file", controller.integrationFile ?? "missing");
line("auth chain spec", list(controller.authChainSpec));
