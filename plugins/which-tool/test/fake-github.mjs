// Stands in for GitHub in sources.test.mjs, which loads it into the script
// with --import. It answers fetch from github.json, beside Claude Code's
// config folder, and writes each request to asked.jsonl there.
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.env.CLAUDE_CONFIG_DIR, "..");
const answers = JSON.parse(readFileSync(join(dir, "github.json"), "utf8"));

globalThis.fetch = async (url, { headers = {} } = {}) => {
  appendFileSync(join(dir, "asked.jsonl"), JSON.stringify({ url: String(url), headers }) + "\n");
  const { status = 200, headers: sent, body = "" } = answers[url] ?? { status: 404 };
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: sent });
};
