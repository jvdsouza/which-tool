// Tests for skills/quiz/scripts/feedback.mjs, which makes the link to a
// feedback form with some of its fields filled in. The form is public, so the
// link may only hold fixed words. Run with: node --test test/feedback.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inFolder, run } from "./run.mjs";

/** The fields the form opens with. */
function form(...args) {
  const [link] = inFolder((dir) => run("feedback.mjs", dir, { args })).split("\n");
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, "https://github.com/jvdsouza/plugins-quiz/issues/new");
  return Object.fromEntries(url.searchParams);
}

test("fills in the goal areas, tools and sources", () => {
  const f = form("--goal", "Ship: git, PRs, CI, releases", "--goal", "design and ui", "--picks", "/sentry-skills:commit, qmd, /sentry-skills:commit", "--sources", "installed, web");
  assert.equal(f.goal, "Ship: git, PRs, CI, releases; Design and UI");
  assert.equal(f.title, `Quiz feedback: ${f.goal}`);
  assert.equal(f.picks, "/sentry-skills:commit, qmd");
  assert.equal(f.sources, "Installed only, The web");
});

test("the user's own words never get into the link", () => {
  const theirs = "my client Acme's app";
  const f = form("--goal", theirs, "--picks", `${theirs}, /ok:tool, <b>x</b>, a b`, "--sources", `${theirs}, web`);
  assert.deepEqual({ ...f, platform: undefined }, { template: "quiz-feedback.yml", title: "Quiz feedback: Other", goal: "Other", picks: "/ok:tool", sources: "The web", platform: undefined });
});

test("a few tools at most, so the link still opens", () => {
  const f = form("--picks", Array.from({ length: 30 }, (_, i) => `tool-${i}`).join(","));
  assert.equal(f.picks.split(", ").length, 12);
});

test("an option it doesn't know is an error, not part of the link", () => {
  assert.match(inFolder((dir) => run("feedback.mjs", dir, { args: ["--name", "Someone"], status: 2 })), /unknown argument: --name/);
});

test("the quiz's goal areas and the form's fields are the ones the link uses", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const areas = [...read("../skills/quiz/SKILL.md").split("| Domain |")[1].split("\n\n")[0].matchAll(/^\| ([^|-][^|]*) \|/gm)].map((m) => m[1]);
  assert.ok(areas.length > 5);
  for (const area of areas) assert.equal(form("--goal", area).goal, area);

  const ids = [...read("../../../.github/ISSUE_TEMPLATE/quiz-feedback.yml").matchAll(/^ {4}id: (\w+)$/gm)].map((m) => m[1]);
  const f = form("--goal", areas[0], "--picks", "x", "--sources", "web");
  for (const field of Object.keys(f)) assert.ok(ids.includes(field) || ["template", "title"].includes(field), field);
});
