// Compares layouts.mjs with the Claude Code on this computer. It installs the
// made-up plugins in a made-up config folder, starts a session there, and reads
// what the session tells the model it has. Nothing leaves this computer: a
// stand-in answers for the model. Run with: node test/check-layouts.mjs
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { configFolder, layouts } from "./layouts.mjs";

const CLAUDE = process.env.CLAUDE_EXE || "claude";
const home = mkdtempSync(join(tmpdir(), "which-tool-layouts-"));
const work = join(home, "work");
mkdirSync(work);
for (const [path, text] of Object.entries(configFolder(join(home, "config").replace(/\\/g, "/")))) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

let asked = "";
const model = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    if (/^\/v1\/messages(\?|$)/.test(req.url)) asked ||= body;
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "stand-in" } }));
  });
});
await new Promise((ready) => model.listen(0, "127.0.0.1", ready));

const env = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
Object.assign(env, { CLAUDE_CONFIG_DIR: join(home, "config"), ANTHROPIC_BASE_URL: `http://127.0.0.1:${model.address().port}`, ANTHROPIC_API_KEY: "made-up", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" });
const run = (...args) =>
  new Promise((done) => {
    const child = spawn(CLAUDE, args, { cwd: work, env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => done(String(e)));
    child.on("exit", () => done(out));
  });

const names = Object.keys(layouts);
// The first command after a plugin was renamed fetches it by its new name, for the next ones to load.
await run("plugin", "list");
const [version, session, ...details] = await Promise.all([
  run("--version"),
  run("-p", "hi", "--output-format", "stream-json", "--verbose"),
  ...names.map((n) => run("plugin", "details", `${layouts[n].entry?.name ?? n}@${n}-market`)),
]);
model.close();
model.closeAllConnections();
rmSync(home, { recursive: true, force: true });

console.log(version.trim());
const texts = [];
const walk = (v) => (typeof v === "string" ? texts.push(...v.split("\n")) : v && typeof v === "object" ? Object.values(v).forEach(walk) : undefined);
walk(JSON.parse(asked || "{}"));
const servers = session.split("\n").flatMap((l) => (l.includes('"subtype":"init"') ? JSON.parse(l).mcp_servers.map((s) => s.name) : []));

// The model's list has "- p:file (p:own-name): ..." for a skill or command, the second being the one in the / menu, and "- p:name: ... (Tools: ...)" for an agent.
let wrong = 0;
for (const [i, name] of names.entries()) {
  const plugin = layouts[name].as ?? name;
  const mine = texts.filter((l) => l.startsWith(`- ${plugin}:`));
  const agents = mine.filter((l) => / \(Tools: /.test(l)).map((l) => /^- (\S+): /.exec(l)?.[1]);
  const typed = mine.filter((l) => !/ \(Tools: /.test(l)).map((l) => `/${/^- .*?\((\S+)\): /.exec(l)?.[1] ?? /^- (.+?): /.exec(l)?.[1]}`);
  const want = layouts[name].loads || {};
  const notShown = layouts[name].loads ? "not listed" : "";
  const named = (kind) => (new RegExp(`${kind} \\(\\d+\\)([^(\n]*)`).exec(details[i])?.[1] ?? notShown).split(",").map((x) => x.trim()).filter(Boolean);
  const pairs = {
    "skills and commands": [typed, [...(want.skills ?? []), ...(want.commands ?? [])]],
    agents: [agents, want.agents ?? []],
    "MCP servers": [servers.filter((s) => s.startsWith(`plugin:${plugin}:`)).map((s) => s.split(":")[2]), want.mcp ?? []],
    "LSP servers": [named("LSP servers"), want.lsp ?? []],
    hooks: [named("Hooks"), want.hooks ?? []],
  };
  for (const [what, [got, expected]] of Object.entries(pairs)) {
    const [a, b] = [got, expected].map((x) => [...x].sort().join(" "));
    if (a === b) continue;
    wrong++;
    console.log(`${name}: Claude Code has ${what}: ${a || "none"}; layouts.mjs says: ${b || "none"}`);
  }
}
console.log(wrong === 0 ? `All ${names.length} layouts match.` : `${wrong} differences.`);
process.exitCode = wrong === 0 ? 0 : 1;
