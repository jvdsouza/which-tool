// What Claude Code loads from a plugin, and the name it gives each part. The
// docs pane and the quiz's scripts both ask here, so they can't disagree.
//
// test/layouts.mjs has a made-up plugin for each rule below, and
// test/check-layouts.mjs compares those with the Claude Code on your machine.
//
// This runs inside Claude Code as well as in Node, so it imports nothing and
// opens no file itself: the caller brings `files`, which has three of a mod's
// $.fs calls: stat(path, { resolve: true }), list(path), read(path, { length }).

const MAX_JSON = 4194304; // the most $.fs.read gives
const MAX_MARKDOWN = 16384; // plenty for the lines at the top of a file

export const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
export const asList = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const pathsIn = (v) => asList(v).filter((x) => typeof x === "string");

// ---------- paths ----------

/** A path to compare with others: forward slashes, none at the end, and lower case on Windows. */
export const normPath = (path) => {
  const p = path.replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[A-Za-z]:/.test(p) ? p.toLowerCase() : p;
};
export const isWithin = (child, parent) => `${normPath(child)}/`.startsWith(`${normPath(parent)}/`);

const join = (base, ...rest) => {
  const slash = base.includes("\\") && !base.includes("/") ? "\\" : "/";
  const parts = rest.flatMap((r) => r.split(/[\\/]+/)).filter((x) => x !== "" && x !== ".");
  return [base.replace(/[\\/]+$/, ""), ...parts].join(slash);
};
const lastPart = (path) => path.split(/[\\/]+/).filter((x) => x !== "").pop() ?? "";

/**
 * Of one plugin's installs, the one that counts in folder `cwd`: a project's
 * own if there is one, else the user's. An install for a project counts in the
 * project's folder and below.
 */
export function installHere(installs, cwd) {
  const isForProject = (x) => typeof x.projectPath === "string";
  const here = installs.filter((x) => typeof x.installPath === "string" && (!isForProject(x) || isWithin(cwd, x.projectPath)));
  return here.find(isForProject) ?? here[0];
}

// ---------- text ----------

function parsed(json) {
  try {
    return JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    return undefined;
  }
}

/**
 * The `---` block at the top of a Markdown file, as { key: text }. It reads
 * what these files hold: plain and quoted values, > and | blocks, and lines
 * carried on by an indent.
 */
export function frontmatter(text) {
  // Some files put an HTML comment (a licence note, say) before it.
  const body = String(text ?? "").replace(/^\uFEFF/, "").replace(/^(\s*<!--[\s\S]*?-->)*\s*/, "");
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(body);
  if (!block) return {};
  const out = {};
  const lines = block[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const pair = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[i]);
    if (!pair) continue;
    let value = pair[2].trim();
    const more = [];
    while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === "")) more.push(lines[++i].trim());
    if (/^[|>][+-]?$/.test(value)) value = more.join(value.startsWith("|") ? "\n" : " ");
    else if (more.length) value = [value, ...more].join(" ");
    out[pair[1]] = unquoted(value.trim());
  }
  return out;
}

function unquoted(value) {
  if (/^".*"$/s.test(value)) return parsed(value) ?? value.slice(1, -1);
  if (/^'.*'$/s.test(value)) return value.slice(1, -1).replace(/''/g, "'");
  // A quoted list, such as ["[path] [--full]"]. An unquoted one, such as
  // [message], is the usual way to write an argument hint: kept as it is.
  const list = /^\[.*\]$/s.test(value) ? parsed(value) : undefined;
  return Array.isArray(list) ? list.map(String).join(" ") : value;
}

/** A name as MCP tool names spell it: "claude.ai Drive" is claude_ai_Drive. */
export const toolPart = (name) => String(name).replace(/[^A-Za-z0-9_-]/g, "_");

// ---------- finding parts in a folder ----------

/**
 * A folder to read in, by paths relative to it; nothing if it isn't there.
 * What a link takes out of the folder isn't read, unless `isTrusted`.
 */
async function openFolder(files, root, { isTrusted = false } = {}) {
  const top = await files.stat(root, { resolve: true }).catch(() => undefined);
  if (top?.kind !== "dir" || top.realPath === undefined) return undefined;

  const full = (path) => join(root, path);
  const kindOf = async (path) => {
    const s = await files.stat(full(path), { resolve: true }).catch(() => undefined);
    return s?.realPath !== undefined && (isTrusted || isWithin(s.realPath, top.realPath)) ? s.kind : undefined;
  };
  const text = async (path, length) =>
    (await kindOf(path)) === "file" ? String(await files.read(full(path), { length }).catch(() => "")) : undefined;
  return {
    full,
    kindOf,
    list: async (path) => ((await kindOf(path)) === "dir" ? await files.list(full(path)).catch(() => []) : []),
    /** The top of a Markdown file as { key: text }; nothing if there's no such file. */
    top: async (path) => {
      const found = await text(path, MAX_MARKDOWN);
      return found === undefined ? undefined : frontmatter(found);
    },
    json: async (path) => {
      const v = parsed((await text(path, MAX_JSON)) ?? "");
      return isObj(v) ? v : undefined;
    },
  };
}

/** The skills at a path: itself if it holds SKILL.md, else the folders directly in it that do. */
async function skillsAt(folder, path) {
  const own = await folder.top(join(path, "SKILL.md"));
  if (own) return [{ at: folder.full(path), file: own.name || lastPart(folder.full(path)), fields: own }];
  const found = [];
  for (const e of await folder.list(path)) {
    const dir = join(path, e.name);
    const fields = e.kind === "file" ? undefined : await folder.top(join(dir, "SKILL.md"));
    if (fields) found.push({ at: folder.full(dir), file: e.name, fields });
  }
  return found;
}

const isMarkdown = (name) => /\.md$/i.test(name);

/**
 * The commands or agents at a path: the Markdown file it names, or those in
 * the folder it names and below, `above` being the names of the folders
 * between. A folder that holds SKILL.md is one command. Claude Code takes a
 * README for a command or agent too, but nobody means that: they're left out.
 */
async function markdownAt(folder, path, above) {
  const name = lastPart(folder.full(path));
  if (isMarkdown(name)) {
    const fields = /^readme\.md$/i.test(name) ? undefined : await folder.top(path);
    return fields ? [{ above: above ?? [], file: name.replace(/\.md$/, ""), fields }] : [];
  }
  const own = await folder.top(join(path, "SKILL.md"));
  if (own) return [{ above: above ?? [], file: name, fields: own }];
  const found = [];
  for (const e of await folder.list(path)) {
    // Below the first folder, links to folders aren't followed, so there are no loops.
    if (e.kind !== "dir" && !isMarkdown(e.name)) continue;
    found.push(...(await markdownAt(folder, join(path, e.name), above ? [...above, name] : [])));
  }
  return found;
}

/** The commands a plugin.json lists by name, each with its file or its text. */
async function commandsNamed(folder, commands) {
  const found = [];
  for (const [file, x] of Object.entries(commands)) {
    const fields = typeof x?.content === "string" ? frontmatter(x.content) : typeof x?.source === "string" ? await folder.top(x.source) : undefined;
    if (!fields) continue;
    if (typeof x.description === "string") fields.description = x.description;
    if (typeof x.argumentHint === "string") fields["argument-hint"] = x.argumentHint;
    found.push({ above: [], file, fields });
  }
  return found;
}

/** Servers by name, from files, and from settings written where a path could be. */
async function serversIn(folder, key, sources) {
  const all = {};
  for (const x of sources) {
    const found = typeof x === "string" ? await folder.json(x) : x;
    // A file can also hold them under the key, as a project's .mcp.json does.
    const servers = isObj(found?.[key]) ? found[key] : found;
    if (isObj(servers)) Object.assign(all, servers);
  }
  return all;
}

/** The events hooks run on, and whether there are modules, which make the plugin a mod. */
async function hooksIn(folder, sources) {
  const events = new Set();
  let isMod = false;
  for (const x of sources) {
    // A file has the events under "hooks"; written in place of a path, they have nothing around them.
    const found = typeof x === "string" ? await folder.json(x) : { hooks: x };
    if (isObj(found?.hooks)) Object.keys(found.hooks).filter((k) => /^[A-Z]\w+$/.test(k)).forEach((k) => events.add(k));
    if (asList(found?.modules).length > 0) isMod = true;
  }
  return { hookEvents: [...events], isMod };
}

// ---------- naming them ----------

const isTypable = (name) => typeof name === "string" && /^[^\s<>\u0000-\u001f\u007f-\u009f]+$/.test(name);
const part = (name, invoke, fields) => ({ name, invoke, description: fields.description || fields.when_to_use || "", fields });

/**
 * Names a plugin's commands and skills as the / menu does. Claude Code goes by
 * the names of files and folders first, and keeps one of each, a command before
 * a skill. A `name:` in the file is then used instead, if it can be typed and
 * nothing else has it.
 */
function forMenu(plugin, commands, skills) {
  const byFile = new Map();
  const add = (kind, file, x) => byFile.has(file) || byFile.set(file, { ...x, kind });
  for (const x of commands) add("command", [...x.above, x.file].join(":"), x);
  // Anything unusual in a skill folder's name is a "-" in the skill's.
  for (const x of skills) add("skill", x.file.replace(/[^A-Za-z0-9_-]/g, "-"), x);

  const taken = new Set(byFile.keys());
  return [...byFile].map(([file, { kind, above = [], fields }]) => {
    const last = fields.name?.startsWith(`${plugin}:`) ? fields.name.slice(plugin.length + 1) : fields.name;
    const own = [...above, last].join(":");
    const name = isTypable(last) && !taken.has(own) ? own : file;
    taken.add(name);
    return { kind, ...part(name, `/${plugin}:${name}`, fields) };
  });
}

function agentsNamed(plugin, found) {
  const byName = new Map();
  for (const { above, file, fields } of found) {
    const name = [...above, fields.name || file].join(":");
    if (!byName.has(name)) byName.set(name, part(name, `${plugin}:${name}`, fields));
  }
  return [...byName.values()];
}

/** Without the skills found twice, as when plugin.json names one that skills/ holds. */
const once = (skills) => {
  const places = skills.map((x) => normPath(x.at));
  return skills.filter((_, i) => places.indexOf(places[i]) === i);
};

// ---------- a whole plugin, or a .claude folder ----------

/** A marketplace's entry for a plugin, by its name or by the one it has been given since. */
function entryFor(name, catalog) {
  const listed = (n) => asList(catalog?.plugins).find((x) => x?.name === n);
  let now = name;
  // A name can have changed more than once. A list that goes round in circles names nothing.
  for (let i = 0; i < 20 && !listed(now) && typeof catalog?.renames?.[now] === "string"; i++) now = catalog.renames[now];
  return listed(now);
}

/**
 * For reading plugins one by one: `const read = pluginReader(files)`, then
 * `await read({ id, installPath })` for each. It answers nothing for a plugin
 * Claude Code wouldn't load: its folder is gone, its marketplace no longer
 * lists it, or its plugin.json can't be read or names nothing.
 */
export function pluginReader(files) {
  // Claude Code's own lists, read once however many plugins are in them.
  const lists = new Map();
  const listAt = (path) => {
    if (!lists.has(path)) lists.set(path, files.read(path, { length: MAX_JSON }).then((t) => parsed(String(t))).catch(() => undefined));
    return lists.get(path);
  };

  /** Where a plugin loads from, and what its marketplace says about it. */
  async function placeOf(id, installPath) {
    const plugins = /^(.*)[\\/]cache(?:[\\/][^\\/]+){3}[\\/]*$/.exec(installPath)?.[1];
    if (plugins === undefined) return { root: installPath, listed: {}, entry: {} };
    const [name, marketName] = id.split("@");
    const market = (await listAt(join(plugins, "known_marketplaces.json")))?.[marketName];
    const home = typeof market?.installLocation === "string" ? market.installLocation : undefined;
    const catalog = home === undefined ? undefined : await listAt(join(home, ".claude-plugin", "marketplace.json"));
    const listed = entryFor(name, catalog);
    if (Array.isArray(catalog?.plugins) && listed === undefined) return undefined;

    // From a marketplace that is a folder on this computer, plugins load in
    // place. For any other, the entry counts as it was when it was installed.
    const isHere = ["directory", "file"].includes(market?.source?.source);
    const installs = isHere ? undefined : (await listAt(join(plugins, "installed_plugins.json")))?.plugins?.[id];
    const install = asList(installs).find((x) => typeof x?.installPath === "string" && normPath(x.installPath) === normPath(installPath));
    const entry = install?.entryDeclarations ?? listed ?? {};
    const source = entry.relativeSource ?? listed?.source;
    const place = { root: installPath, listed: listed ?? {}, entry, isWholeMarket: /^\.\/?$/.test(String(source)), isRenamed: listed !== undefined && listed.name !== name };
    if (!isHere || typeof source !== "string") return place;
    if (/(^|[\\/])\.\.([\\/]|$)/.test(source)) return undefined;
    // A bare name is a folder in the marketplace's `pluginRoot`, if it has one.
    const base = source.startsWith(".") ? "." : catalog.metadata?.pluginRoot;
    return typeof base === "string" ? { ...place, root: join(home, base, source) } : place;
  }

  return async function read({ id, installPath }) {
    const place = await placeOf(id, installPath);
    const folder = place && (await openFolder(files, place.root));
    if (!folder) return undefined;
    const { entry } = place;
    const manifest = await folder.json(".claude-plugin/plugin.json");
    const isNamed = typeof manifest?.name === "string" && /^\S+$/.test(manifest.name);
    if (!isNamed && (await folder.kindOf(".claude-plugin/plugin.json")) === "file") return undefined;
    const m = manifest ?? {};
    const about = manifest ?? place.listed;
    // Turned on, a plugin its marketplace has renamed comes back as the new one.
    const named = place.isRenamed ? place.listed.name : about.name;
    const plugin = isTypable(named) ? named : id.split("@")[0];
    const all = async (find, paths) => (await Promise.all(paths.map((p) => find(folder, p)))).flat();

    // What plugin.json names is added to skills/, but stands in for commands/
    // and agents/. What the marketplace's entry names is added to them all.
    // Several plugins can share one folder, the marketplace's own: there the
    // skills the entry names are the plugin's only ones.
    const fromEntry = pathsIn(entry.skills);
    const isPicked = place.isWholeMarket && fromEntry.length > 0;
    const isOneSkill = m.skills === undefined && (await folder.kindOf("skills")) === undefined && (await folder.kindOf("SKILL.md")) === "file";
    const skillPaths = isPicked ? fromEntry : [isOneSkill ? "." : "skills", ...pathsIn(m.skills), ...fromEntry];
    const servers = manifest ?? entry;

    const [skills, commands, moreCommands, agents, mcpServers, lspServers, hooks, inRoot] = await Promise.all([
      all(skillsAt, skillPaths),
      isObj(m.commands) ? commandsNamed(folder, m.commands) : all(markdownAt, pathsIn(m.commands ?? "commands")),
      all(markdownAt, pathsIn(entry.commands)),
      all(markdownAt, [...pathsIn(m.agents ?? "agents"), ...pathsIn(entry.agents)]),
      serversIn(folder, "mcpServers", [".mcp.json", ...asList(servers.mcpServers)]),
      serversIn(folder, "lspServers", [".lsp.json", ...asList(servers.lspServers)]),
      hooksIn(folder, ["hooks/hooks.json", ...asList(m.hooks), ...asList(entry.hooks).filter(isObj)]),
      folder.list("."),
    ]);
    const typed = forMenu(plugin, [...commands, ...moreCommands], once(skills));
    const readme = inRoot.find((e) => /^readme(\.(md|markdown|txt))?$/i.test(e.name))?.name;
    return {
      root: place.root,
      name: plugin,
      about,
      readme: readme !== undefined && (await folder.kindOf(readme)) === "file" ? folder.full(readme) : undefined,
      skills: typed.filter((x) => x.kind === "skill"),
      commands: typed.filter((x) => x.kind === "command"),
      agents: agentsNamed(plugin, agents),
      mcpServers,
      lspServers,
      ...hooks,
    };
  };
}

/** The skills, commands and agents in a .claude folder, the user's or a project's. Links out of it are followed, as Claude Code does. */
export async function looseParts(files, path) {
  const folder = await openFolder(files, path, { isTrusted: true });
  if (!folder) return { skills: [], commands: [], agents: [] };
  const typed = (name, fields) => part(name, `/${name}`, fields);
  const [skills, commands, agents] = await Promise.all([skillsAt(folder, "skills"), markdownAt(folder, "commands"), markdownAt(folder, "agents")]);
  return {
    skills: skills.map(({ file, fields }) => typed(isTypable(fields.name) ? fields.name : file, fields)),
    commands: commands.map(({ above, file, fields }) => typed([...above, file].join(":"), fields)),
    // Without a `name:` Claude Code doesn't load an agent.
    agents: agents.filter((x) => x.fields.name).map(({ fields }) => part(fields.name, fields.name, fields)),
  };
}
