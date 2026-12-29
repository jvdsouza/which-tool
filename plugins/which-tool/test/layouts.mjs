// Made-up plugins, one for each way a plugin can be laid out, and what Claude
// Code loads from each. The pane's tests and the scripts' tests both read
// them. check-layouts.mjs compares them with the Claude Code on your machine;
// they were last checked on 2.1.358.

const md = (description, more = "") => `---\n${more}description: ${description}\n---\nBody.\n`;
const json = (v) => JSON.stringify(v);
// Each server its own: Claude Code runs two that are the same as one.
const server = (name) => ({ command: "node", args: [`${name}.js`] });
const language = { command: "gopls", extensionToLanguage: { ".go": "go" } };
const on = (...events) => Object.fromEntries(events.map((e) => [e, [{ hooks: [{ type: "command", command: "echo hi" }] }]]));

/**
 * By plugin name:
 * - `files`: what's in the plugin's folder.
 * - `manifest`: its plugin.json, on top of its name; `null` for none.
 * - `entry`: what its marketplace's entry says, on top of its name.
 * - `record`: false for an install made before Claude Code kept the entry's words with it.
 * - `now`: what its marketplace has for it now, if that has changed since the install.
 * - `isOnThisComputer`: whether its marketplace is a folder on this computer, which Claude Code loads plugins from directly.
 * - `renames`: the marketplace's list of plugins it renamed. `isUnlisted`: it has no entry for this one any more.
 * - `as`: the name Claude Code has for the plugin, if that isn't the one it was installed by.
 * - `loads`: what Claude Code loads, named as you'd type or ask for it; `false` if it doesn't load the plugin.
 */
export const layouts = {
  usual: {
    files: {
      "skills/one/SKILL.md": md("One."),
      "commands/run.md": md("Run."),
      "agents/helper.md": md("Help.", "name: helper\n"),
      ".mcp.json": json({ mcpServers: { files: server("usual") } }),
      ".lsp.json": json({ go: language }),
      "hooks/hooks.json": json({ hooks: on("Stop") }),
    },
    loads: { skills: ["/usual:one"], commands: ["/usual:run"], agents: ["usual:helper"], mcp: ["files"], lsp: ["go"], hooks: ["Stop"] },
  },
  "sub-folders": {
    files: {
      "skills/group/deep/SKILL.md": md("Too deep to load."),
      "commands/db/migrate.md": md("Migrate."),
      "agents/review/security.md": md("Security.", "name: audit\n"),
      "agents/review/plain.md": md("Plain."),
    },
    loads: { commands: ["/sub-folders:db:migrate"], agents: ["sub-folders:review:audit", "sub-folders:review:plain"] },
  },
  "own-names": {
    files: {
      "skills/folder/SKILL.md": md("Fancy.", "name: fancy\n"),
      "skills/prefixed/SKILL.md": md("Short.", "name: own-names:short\n"),
      "skills/untypable/SKILL.md": md("Words.", "name: Two Words\n"),
      "skills/dot.ted/SKILL.md": md("Dotted."),
      "skills/twin-a/SKILL.md": md("Twin A.", "name: twin\n"),
      "skills/twin-b/SKILL.md": md("Twin B.", "name: twin\n"),
      "commands/file.md": md("Verb.", "name: verb\n"),
      "commands/db/up.md": md("Lift.", "name: lift\n"),
    },
    loads: {
      skills: ["/own-names:fancy", "/own-names:short", "/own-names:untypable", "/own-names:dot-ted", "/own-names:twin", "/own-names:twin-b"],
      commands: ["/own-names:verb", "/own-names:db:lift"],
    },
  },
  moved: {
    manifest: { skills: "./more/", commands: "./tools/ship.md", agents: ["./crew/x/bob.md"] },
    files: {
      "skills/kept/SKILL.md": md("Kept."),
      "more/added/SKILL.md": md("Added."),
      "commands/left-out.md": md("Left out."),
      "tools/ship.md": md("Ship."),
      "agents/left-out.md": md("Left out."),
      "crew/x/bob.md": md("Bob."),
    },
    loads: { skills: ["/moved:kept", "/moved:added"], commands: ["/moved:ship"], agents: ["moved:bob"] },
  },
  twice: {
    manifest: { skills: ["./skills/one", "./skills"], commands: ["./commands/", "./extras/"] },
    files: { "skills/one/SKILL.md": md("One."), "commands/run.md": md("Run."), "extras/more.md": md("More.") },
    loads: { skills: ["/twice:one"], commands: ["/twice:run", "/twice:more"] },
  },
  mapped: {
    manifest: {
      commands: {
        about: { content: "Say hi.", description: "About it." },
        greet: { content: md("Hello.", "name: hello\n") },
        deploy: { source: "./tools/deploy.md" },
        missing: { source: "./tools/missing.md" },
      },
    },
    files: { "tools/deploy.md": md("Deploy.", "name: ship\n"), "commands/left-out.md": md("Left out.") },
    loads: { commands: ["/mapped:about", "/mapped:hello", "/mapped:ship"] },
  },
  "named-otherwise": {
    manifest: { name: "other-name" },
    as: "other-name",
    files: { "skills/one/SKILL.md": md("One."), "agents/helper.md": md("Help."), ".mcp.json": json({ files: server("named-otherwise") }) },
    loads: { skills: ["/other-name:one"], agents: ["other-name:helper"], mcp: ["files"] },
  },
  "one-skill": {
    files: { "SKILL.md": md("Review.", "name: review\n"), "commands/run.md": md("Run.") },
    loads: { skills: ["/one-skill:review"], commands: ["/one-skill:run"] },
  },
  "one-skill-named": {
    manifest: { skills: ["./"] },
    files: { "SKILL.md": md("Review.", "name: review\n"), "extra/SKILL.md": md("Part of the first.") },
    loads: { skills: ["/one-skill-named:review"] },
  },
  "one-skill-hidden": {
    files: { "SKILL.md": md("Not loaded.", "name: review\n"), "skills/one/SKILL.md": md("One.") },
    loads: { skills: ["/one-skill-hidden:one"] },
  },
  "one-skill-nameless": {
    files: { "SKILL.md": md("Review.") },
    loads: { skills: ["/one-skill-nameless:1-0-0"] },
  },
  "folder-is-one": {
    manifest: { skills: ["./packs/a", "./packs/b"] },
    files: {
      "packs/a/SKILL.md": md("A.", "name: Two Words\n"),
      "packs/a/part/SKILL.md": md("Part of the first."),
      "packs/b/SKILL.md": md("B."),
      "commands/c/SKILL.md": md("C."),
      "commands/c/part.md": md("Part of the first."),
    },
    loads: { skills: ["/folder-is-one:Two-Words", "/folder-is-one:b"], commands: ["/folder-is-one:c"] },
  },
  "same-name": {
    files: {
      "skills/review/SKILL.md": md("The skill."),
      "commands/review.md": md("The command."),
      "skills/check/SKILL.md": md("Named as a command is.", "name: ship\n"),
      "commands/ship.md": md("Ship."),
    },
    loads: { skills: ["/same-name:check"], commands: ["/same-name:review", "/same-name:ship"] },
  },
  listed: {
    manifest: {
      mcpServers: ["./servers.json", { inline: server("inline") }],
      lspServers: { go: language },
      hooks: ["./more-hooks.json", on("SessionEnd")],
    },
    files: {
      ".mcp.json": json({ flat: server("flat") }),
      "servers.json": json({ mcpServers: { named: server("named") } }),
      "more-hooks.json": json({ hooks: on("PreCompact") }),
      "hooks/hooks.json": json({ hooks: on("Stop") }),
    },
    loads: { mcp: ["flat", "named", "inline"], lsp: ["go"], hooks: ["Stop", "PreCompact", "SessionEnd"] },
  },
  "a-mod": {
    files: {
      "hooks/hooks.json": json({ modules: ["./register.js"] }),
      "hooks/register.js": 'export const register = (on) => on("session.start", ($, e, next) => next(e));\n',
    },
    loads: { mod: true },
  },
  "broken-manifest": {
    manifest: null,
    files: { ".claude-plugin/plugin.json": "{ not json", "skills/one/SKILL.md": md("One.") },
    loads: false,
  },
  "nameless-manifest": {
    manifest: { name: "" },
    files: { "skills/one/SKILL.md": md("One.") },
    loads: false,
  },

  // What a marketplace's entry says about a plugin counts too.
  "entry-names-skills": {
    manifest: null,
    entry: { source: "./", strict: false, description: "Documents.", skills: ["./skills/docx", "./skills/pdf"] },
    files: { "skills/docx/SKILL.md": md("Docx."), "skills/pdf/SKILL.md": md("PDF."), "skills/art/SKILL.md": md("In the same repo, for another plugin.") },
    loads: { skills: ["/entry-names-skills:docx", "/entry-names-skills:pdf"] },
  },
  "entry-names-skills-before": {
    manifest: null,
    record: false,
    entry: { source: "./", strict: false, skills: ["./skills/docx"] },
    files: { "skills/docx/SKILL.md": md("Docx."), "skills/art/SKILL.md": md("For another plugin.") },
    loads: { skills: ["/entry-names-skills-before:docx"] },
  },
  "entry-adds": {
    entry: { skills: ["./extra"], commands: ["./tools/ship.md"], agents: ["./crew/bob.md"], hooks: on("Stop"), mcpServers: { "left-out": server("left-out") } },
    files: {
      "skills/one/SKILL.md": md("One."),
      "extra/two/SKILL.md": md("Two."),
      "commands/run.md": md("Run."),
      "tools/ship.md": md("Ship."),
      "agents/helper.md": md("Help."),
      "crew/bob.md": md("Bob."),
    },
    loads: { skills: ["/entry-adds:one", "/entry-adds:two"], commands: ["/entry-adds:run", "/entry-adds:ship"], agents: ["entry-adds:helper", "entry-adds:bob"], hooks: ["Stop"] },
  },
  "entry-servers": {
    manifest: null,
    entry: { strict: false, mcpServers: { declared: server("declared") }, lspServers: { go: language } },
    files: { "README.md": "# Servers\n" },
    loads: { mcp: ["declared"], lsp: ["go"] },
  },
  "on-this-computer": {
    files: { "skills/old/SKILL.md": md("Old.") },
    isOnThisComputer: true,
    now: { "skills/new/SKILL.md": md("New.") },
    loads: { skills: ["/on-this-computer:new"] },
  },
  "on-this-computer-root": {
    entry: { source: "./", skills: ["./skills/new"] },
    files: { "skills/old/SKILL.md": md("Old.") },
    isOnThisComputer: true,
    now: { "skills/new/SKILL.md": md("New."), "skills/other/SKILL.md": md("For another plugin.") },
    loads: { skills: ["/on-this-computer-root:new"] },
  },
  "on-this-computer-outside": {
    entry: { source: "./../outside" },
    files: { "skills/old/SKILL.md": md("Old.") },
    isOnThisComputer: true,
    now: { "skills/new/SKILL.md": md("In a folder that isn't the marketplace's.") },
    loads: false,
  },
  "since-renamed": {
    entry: { name: "new-name" },
    renames: { "since-renamed": "between", between: "new-name" },
    as: "new-name",
    files: { "skills/one/SKILL.md": md("One.") },
    now: { ".claude-plugin/plugin.json": json({ name: "new-name", version: "2.0.0" }), "skills/one/SKILL.md": md("One, since improved.") },
    loads: { skills: ["/new-name:one"] },
  },
  "no-longer-listed": {
    isUnlisted: true,
    files: { "skills/one/SKILL.md": md("One.") },
    loads: false,
  },
  "renamed-in-circles": {
    isUnlisted: true,
    renames: { "renamed-in-circles": "round", round: "renamed-in-circles" },
    files: { "skills/one/SKILL.md": md("One.") },
    loads: false,
  },
};

/** A Claude Code config folder with every layout installed, each from a marketplace of its own: { path: text }. */
export function configFolder(at) {
  const files = {};
  const put = (dir, some) => Object.entries(some).forEach(([p, text]) => (files[`${dir}/${p}`] = text));
  const installed = {};
  const known = {};
  const enabledPlugins = {};
  for (const [name, x] of Object.entries(layouts)) {
    const market = `${name}-market`;
    const id = `${name}@${market}`;
    const place = `${at}/${x.isOnThisComputer ? "on-this-computer" : "plugins/marketplaces"}/${market}`;
    const installPath = `${at}/plugins/cache/${market}/${name}/1.0.0`;
    const { source = `./plugins/${name}`, ...says } = { name, ...x.entry };
    const manifest = x.manifest === null ? {} : { ".claude-plugin/plugin.json": json({ name, version: "1.0.0", description: `The ${name} plugin.`, ...x.manifest }) };
    put(installPath, { ...manifest, ...x.files });
    put(place, { ".claude-plugin/marketplace.json": json({ name: market, owner: { name: "Someone" }, plugins: x.isUnlisted ? [] : [{ source, ...says }], renames: x.renames }) });
    put(`${place}/${source}`.replace(/\/\.?\//g, "/").replace(/\/$/, ""), { ...manifest, ...(x.now ?? x.files) });

    enabledPlugins[id] = true;
    known[market] = { source: x.isOnThisComputer ? { source: "directory", path: place } : { source: "github", repo: `example/${market}` }, installLocation: place, lastUpdated: "2026-12-01T00:00:00.000Z" };
    const { name: _, description, ...declared } = says;
    installed[id] = [{ scope: "user", installPath, version: "1.0.0", installedAt: "2026-12-01T00:00:00.000Z", lastUpdated: "2026-12-01T00:00:00.000Z", ...(x.record === false ? {} : { entryDeclarations: { strict: true, ...declared, relativeSource: source } }) }];
  }
  put(at, {
    "settings.json": json({ enabledPlugins }),
    "plugins/installed_plugins.json": json({ version: 2, plugins: installed }),
    "plugins/known_marketplaces.json": json(known),
  });
  return files;
}
