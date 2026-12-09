#!/usr/bin/env node
// Checks that every skill orchestrated by spec-backend-auth-basic exists in the
// local catalog, and prints where each one lives.
//
// Usage (from the monorepo root):
//   node <this-skill>/scripts/check-catalog.mjs [--require <skill>[,<skill>...]]
//                                               [--root <dir>]... [--cwd <dir>] [--json]
//
// Exit code: 0 when every required skill was found, 1 when one is missing,
// 2 on a usage error. The script only reads files.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";

// Catalog roots, in order of preference. The first root that holds a skill wins.
const DEFAULT_ROOTS = [".agents/skills", ".claude/skills"];

// `step` is the orchestration step that uses the skill (see SKILL.md).
// `aliases` are other folder names accepted for the same skill.
// `conditional` skills are needed only in some runs; pass them with --require
// once the plan shows they are needed.
const CATALOG = [
  { name: "config-package-shared", step: 2, conditional: true },
  { name: "config-new-module", step: 3, conditional: true },
  { name: "shared-validation-rule", step: 4, conditional: true },
  { name: "module-aggregate", step: 5 },
  { name: "config-module-entity", step: 6, aliases: ["module-entity"] },
  { name: "module-repository", step: 7 },
  { name: "module-use-case", step: 8 },
  { name: "backend-prisma-sync-module", step: 9 },
  { name: "backend-prisma-repository", step: 10 },
  { name: "backend-provider-implementation", step: 11 },
  { name: "backend-nest-config", step: 12 },
  { name: "backend-nest-controller", step: 13 },
];

function fail(message) {
  console.error(`check-catalog: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const options = { roots: [], require: [], cwd: process.cwd(), json: false };

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    const next = () => {
      const value = argv[++index];
      if (value === undefined) fail(`missing value for ${arg}`);
      return value;
    };

    if (arg === "--json") options.json = true;
    else if (arg === "--cwd") options.cwd = resolve(next());
    else if (arg === "--root") options.roots.push(next());
    else if (arg === "--require") {
      options.require.push(
        ...next()
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      );
    } else fail(`unknown argument "${arg}"`);
  }

  return options;
}

function readFrontmatterName(skillFile) {
  const text = readFileSync(skillFile, "utf8");
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!frontmatter) return null;

  const name = /^name:\s*(.+)$/m.exec(frontmatter[1]);
  return name ? name[1].trim().replace(/^["']|["']$/g, "") : null;
}

function findSkill(entry, roots, cwd) {
  const candidates = [entry.name, ...(entry.aliases ?? [])];

  for (const root of roots) {
    for (const candidate of candidates) {
      const folder = join(root, candidate);
      const skillFile = join(cwd, folder, "SKILL.md");

      if (!existsSync(skillFile) || !statSync(skillFile).isFile()) continue;

      return {
        path: folder,
        foundAs: candidate,
        declaredName: readFrontmatterName(skillFile),
      };
    }
  }

  return null;
}

const options = parseArgs(process.argv.slice(2));
const roots = [...options.roots, ...DEFAULT_ROOTS];
const known = new Set(CATALOG.flatMap((entry) => [entry.name, ...(entry.aliases ?? [])]));

for (const name of options.require) {
  if (!known.has(name)) fail(`--require got "${name}", which is not an orchestrated skill`);
}

const skills = CATALOG.map((entry) => {
  const names = [entry.name, ...(entry.aliases ?? [])];
  const required = !entry.conditional || names.some((name) => options.require.includes(name));
  const found = findSkill(entry, roots, options.cwd);

  let status = "found";
  if (!found) status = required ? "MISSING" : "absent (not required for this run)";

  const notes = [];
  if (found && found.foundAs !== entry.name) notes.push(`resolved through alias "${found.foundAs}"`);
  if (found && found.declaredName && found.declaredName !== found.foundAs) {
    notes.push(`SKILL.md declares name "${found.declaredName}"`);
  }
  if (found && !found.declaredName) notes.push("SKILL.md has no name in its frontmatter");

  return {
    name: entry.name,
    step: entry.step,
    required,
    status,
    path: found ? found.path : null,
    notes,
  };
});

const missing = skills.filter((skill) => skill.status === "MISSING").map((skill) => skill.name);
const result = { ok: missing.length === 0, roots, missing, skills };

if (options.json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`Catalog roots: ${roots.join(", ")}`);
  console.log("");

  for (const skill of skills) {
    const where = skill.path ?? "-";
    const notes = skill.notes.length > 0 ? `  (${skill.notes.join("; ")})` : "";
    console.log(
      `  step ${String(skill.step).padStart(2)}  ${skill.name.padEnd(32)} ${skill.status.padEnd(34)} ${where}${notes}`,
    );
  }

  console.log("");
  console.log(
    result.ok
      ? "OK: every required skill is available."
      : `STOP: missing required skill(s): ${missing.join(", ")}`,
  );
}

process.exit(result.ok ? 0 : 1);
