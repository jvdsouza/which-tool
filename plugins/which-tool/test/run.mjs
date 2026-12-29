// Runs one of the quiz's scripts on made-up folders. Used by the *.test.mjs files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The path of a script the quiz runs. */
export const script = (name) => fileURLToPath(new URL(`../skills/quiz/scripts/${name}`, import.meta.url));

/** Calls `use` with a new empty folder, and removes the folder afterwards. */
export function inFolder(use) {
  const dir = mkdtempSync(join(tmpdir(), "which-tool-test-")).replace(/\\/g, "/");
  try {
    return use(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Writes files into a folder: { "path/in/it": text, or anything else as JSON }. */
export function put(dir, files) {
  for (const [path, v] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof v === "string" ? v : JSON.stringify(v));
  }
}

/**
 * Runs a script the way the quiz does, with `dir`/config as Claude Code's
 * config folder, `dir`/home as the home folder and `dir`/`cwd` as the project.
 */
export function run(name, dir, { args = [], cwd = "project", env = {}, node = [], status = 0 } = {}) {
  mkdirSync(join(dir, cwd), { recursive: true });
  mkdirSync(join(dir, "home"), { recursive: true });
  const itsOwn = { CLAUDE_CONFIG_DIR: join(dir, "config"), HOME: join(dir, "home"), USERPROFILE: join(dir, "home") };
  const r = spawnSync(process.execPath, [...node, script(name), ...args], { cwd: join(dir, cwd), env: { ...process.env, ...itsOwn, ...env }, encoding: "utf8" });
  assert.equal(r.status, status, r.stderr);
  return status === 0 ? r.stdout : r.stderr;
}
