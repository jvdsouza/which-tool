// Helpers shared by inventory.mjs and sources.mjs: reading local files, and
// where Claude Code keeps its config and its list of installed plugins.
// What a plugin holds is worked out in shared/plugin-parts.mjs.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { asList, isObj } from "../../../shared/plugin-parts.mjs";

// ---------- files ----------

export const readJson = (p) => {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
};
// Entries as fs.Dirent, or none if the folder can't be read.
export const listDir = (p) => {
  try {
    return fs.readdirSync(p, { withFileTypes: true });
  } catch {
    return [];
  }
};

// Node's side of the `files` that shared/plugin-parts.mjs reads with.
const kindOf = (e) => (e.isFile() ? "file" : e.isDirectory() ? "dir" : "other");
export const nodeFiles = {
  stat: async (p) => ({ kind: kindOf(await fs.promises.stat(p)), realPath: await fs.promises.realpath(p) }),
  list: async (p) => (await fs.promises.readdir(p, { withFileTypes: true })).map((e) => ({ name: e.name, kind: kindOf(e) })),
  read: async (p, { length }) => (await fs.promises.readFile(p)).subarray(0, length).toString("utf8"),
};

// ---------- Claude Code config ----------

// The config folder (~/.claude) and the main config file (~/.claude.json),
// both moved by CLAUDE_CONFIG_DIR.
export function claudeConfig(env = process.env, home = os.homedir()) {
  if (env.CLAUDE_CONFIG_DIR) {
    const dir = path.resolve(env.CLAUDE_CONFIG_DIR);
    return { dir, json: path.join(dir, ".claude.json") };
  }
  return { dir: path.join(home, ".claude"), json: path.join(home, ".claude.json") };
}

// installed_plugins.json as [plugin id, install entries] pairs. A plugin can
// have several entries: one per scope or project it was installed for.
export function installedPluginEntries(claudeDir) {
  const installed = readJson(path.join(claudeDir, "plugins", "installed_plugins.json"));
  const plugins = isObj(installed?.plugins) ? installed.plugins : {};
  return Object.entries(plugins).map(([id, entries]) => [id, asList(entries).filter(isObj)]);
}
