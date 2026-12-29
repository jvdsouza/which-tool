// Tests for the skills' SKILL.md files: the line that keeps Claude away from key
// files, and the plugin's own tools they call. Run with: node --test test/skills.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const textOf = (skill) => read(`skills/${skill}/SKILL.md`);
/** A line from the top of a skill's file. */
const field = (skill, name) => new RegExp(`^${name}: (.*?)\\r?$`, "m").exec(textOf(skill))?.[1] ?? "";
/** The files a skill's `disallowed-tools` line keeps Claude from opening. */
const blockedFiles = (skill) => [...field(skill, "disallowed-tools").matchAll(/Read\(([^)]*)\)/g)].map((m) => m[1]);

for (const skill of ["quiz", "docs"]) {
  test(`the ${skill} skill blocks key files on the whole computer, not just in the project`, () => {
    const files = blockedFiles(skill);
    // "//" starts at the top of the disk and "~/" at the home folder. Anything else starts at the folder Claude Code runs in.
    assert.deepEqual(files.filter((f) => !/^(\/\/|~\/)/.test(f)), []);
    for (const f of ["//**/.claude.json*", "//**/settings.json", "//**/.mcp.json", "//**/.env*", "//**/.credentials.json", "~/.ssh/**", "~/.aws/**"]) {
      assert.ok(files.includes(f), `${f} is missing`);
    }
  });
}

test("both skills block the same files", () => {
  assert.deepEqual(blockedFiles("docs"), blockedFiles("quiz"));
});

// A name with a slip in it would leave the skill without its tool, or stop to ask the person's leave for it.
for (const skill of ["quiz", "docs"]) {
  test(`the ${skill} skill calls only tools the plugin serves, and allows each it calls`, () => {
    const served = [...read("hooks/register.tsx").matchAll(/'tool\.run', \{ tool: '([^']+)' \}/g)].map((m) => m[1]);
    const called = [...new Set(textOf(skill).match(/mcp__which-tool__\w+/g))].sort();
    assert.deepEqual(called.filter((t) => !served.includes(t)), []);
    assert.deepEqual(field(skill, "allowed-tools").split(" ").sort(), called);
  });
}

test("the docs skill has no shell, and runs no command as it loads", () => {
  assert.match(field("docs", "disallowed-tools"), /^Bash PowerShell /);
  assert.doesNotMatch(textOf("docs"), /!`/);
});
