// Tests for the skills' SKILL.md files: the line that keeps Claude away from key
// files. Run with: node --test test/skills.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/** The files a skill's `disallowed-tools` line keeps Claude from opening. */
function blockedFiles(skill) {
  const text = readFileSync(new URL(`../skills/${skill}/SKILL.md`, import.meta.url), "utf8");
  const line = /^disallowed-tools: (.*)$/m.exec(text)?.[1] ?? "";
  return [...line.matchAll(/Read\(([^)]*)\)/g)].map((m) => m[1]);
}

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
