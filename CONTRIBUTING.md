# Working on which-tool

How the plugin works inside, and how to run, test and release it. To install
and use it, see the [README](README.md).

## Run it from a clone

```bash
git clone https://github.com/jvdsouza/which-tool
claude --plugin-dir which-tool
```

## How the quiz works

1. **Inventory.** `skills/quiz/scripts/inventory.mjs` reads
   `~/.claude/plugins/installed_plugins.json`, your settings files,
   `~/.claude.json` and `.mcp.json`, and lists every plugin with its skills,
   commands, agents, MCP and LSP servers, plus standalone skills, commands,
   agents and MCP servers, your platform, and signals about the current
   project. It works out what a plugin holds, and what each part is called, by
   the same rules as the docs (`shared/plugin-parts.mjs`). Off macOS it flags
   tools that may need a Mac. Claude adds what it can see in-session
   (claude.ai connectors, built-ins) and checks each item against the live
   session: ready, not loaded, needs sign-in, or still connecting.
2. **Session context.** Claude reads the conversation so far: what you asked
   for, files touched, commands and errors, git state, and tools already in
   use. From that it works out your current task and likely next steps.
3. **Quiz.** Up to three rounds of questions in the pane, built from the areas
   you actually have tools for. When your current task is clear, the first
   question just confirms it instead of starting from scratch. It also asks
   where to look: only what's installed, Anthropic's official catalog, the
   web, links you paste, or any mix. Where the pane can't open, it asks in
   Claude Code's question dialog or the chat.
4. **Look further (optional).** `skills/quiz/scripts/sources.mjs` reads the
   marketplace catalogs, plugin manifests and skills behind GitHub links (and
   `anthropics/claude-plugins-official`, `anthropics/skills` and
   `anthropics/claude-code` when you choose the official catalog), ranks them
   by keywords from your answers, marks what you already have, and gives
   install commands. Links that aren't on GitHub are read with Claude's web
   fetch tool. A web search looks first for plugins published by the maker of
   the tool your task depends on, follows directory sites back to the source
   repo, and labels finds as official or community. All of it is treated as
   third-party data, and nothing is installed unless you tick it.
5. **Game plan.** Three to six ranked picks, each with how to invoke it, why it
   fits, and a prompt to try that names your real files and branch, plus a
   workflow when the picks chain together. Up to three supporting picks cover
   the rest of the work your goal implies: testing, review, security, shipping
   and automation. Not-installed tools appear under "Worth installing" and
   turned-off ones under "Worth enabling". Then the checklist.
6. **Install, optionally checked.** When you tick a tool that isn't
   installed, it shows where the code really lives (most plugins in
   Anthropic's catalog point at their makers' repos). Unless you've said you
   trust the source, it asks whether to check the code first, Anthropic's own
   included: a quick check of what would run on its own (hooks, MCP servers,
   load-time commands), a full scan with a skill scanner if you have one, or
   no check. Results lead with a verdict (looks fine / review before
   installing / don't install) and explain each finding in plain words, and
   it stops for your answer before installing past anything it found.
7. **Feedback, if you want.** After you choose, the quiz shows one optional
   link to a pre-filled feedback issue on this repo: the goal area, the tools
   you chose, where it looked and your platform, never your own words.
   Nothing is sent unless you open it and submit the issue yourself, and you
   can edit or delete any field first. Your own skills and MCP servers are
   listed as `own-skill` or `own-mcp`, not by name.

## How the docs work

Typing `/which-tool:docs` is answered by the mod itself. Opening the pane
starts no model turn: Claude only gets a one-line note that the pane answered.

**Explain** asks a small model (Haiku) for a short summary of the plugin, from
its description, its parts and the start of its README. The summary is kept,
so asking again is free until the plugin's own text changes. The model gets no
tools, and is told the plugin's text is data, not instructions.

Where no pane can open, and when you ask in words, the docs skill answers in
the chat instead. It asks a tool of this plugin, `mcp__which-tool__describe`,
which reads your plugins the way the pane does, so both give the same names.
The tool only reads, and all it takes is a plugin's name, which it looks up in
your own list, so nothing you or a plugin's text could slip in reaches a
shell.

## What keeps your keys out of it

- In the turn either skill runs, Claude Code itself refuses when Claude tries
  to open the files that usually hold keys, anywhere on your computer. That's
  the `disallowed-tools` line at the top of each `SKILL.md`, not just an
  instruction.
- The docs skill gets no shell at all. The quiz needs one for its scripts, and
  Claude Code can't check what a program started there opens, so the quiz's
  instructions rule that out too.
- The inventory never prints secrets: MCP servers are shown by name, transport
  and host or command name only.
- A file that links outside a plugin's folder is skipped.

[PRIVACY.md](PRIVACY.md) says what the plugin reads, fetches and sends. Keep it
true when you change any of that.

## Run the scripts by hand

See what the quiz works from (needs Node 18 or later):

```bash
node skills/quiz/scripts/inventory.mjs            # readable list
node skills/quiz/scripts/inventory.mjs --json     # structured
node skills/quiz/scripts/inventory.mjs --cwd ../some-project

node skills/quiz/scripts/sources.mjs --anthropic --match "pdf slides"
node skills/quiz/scripts/sources.mjs owner/repo https://github.com/owner/repo/tree/main/skills/x
```

`sources.mjs` only contacts GitHub, without signing in. Repos without a
marketplace catalog are listed through GitHub's API, which allows 60 requests
an hour without sign-in; past that it says so and asks you to try later.

## Test it

```bash
claude plugin validate .
claude plugin test .              # the panes and the tools
node --test "test/*.test.mjs"     # the scripts and the skills (Node 21 or later)
node test/check-layouts.mjs       # after a Claude Code update
```

Run the pane tests on Claude Code 2.1.358 or later. The panes work on 2.1.337
too, but the test kit there can't move the keyboard focus, so 15 of them fail.

What Claude Code loads from a plugin, and what it calls each part, isn't all
written down anywhere, so `test/layouts.mjs` has a made-up plugin for each
rule, with the names Claude Code really gives its parts. The tests read them,
and `check-layouts.mjs` checks them against the Claude Code on your machine.

GitHub's CodeQL scans every pull request and every push to `main`, and once a
week. Any finding, in a test too, turns the README's badge red.

## Release it

Raise the version in both `.claude-plugin/plugin.json` and
`.claude-plugin/marketplace.json`, then push to `main`. Installed copies only
update when the version changes.

## Layout

```
.claude-plugin/plugin.json        the plugin's manifest
.claude-plugin/marketplace.json   lets people install it from this repo
skills/quiz/SKILL.md              the quiz and recommendation flow
skills/quiz/scripts/inventory.mjs lists what's installed
skills/quiz/scripts/sources.mjs   reads GitHub catalogs, plugins and skills
skills/quiz/scripts/feedback.mjs  builds the optional feedback link (sends nothing)
skills/quiz/scripts/lib.mjs       what inventory.mjs and sources.mjs share
skills/docs/SKILL.md              plain-words docs for each plugin, in the chat
hooks/register.tsx                the mod: the panes, its three tools, /which-tool:docs
hooks/quiz.ts                     the quiz pane: questions and the checklist
hooks/scan.ts                     lists the plugins that apply in your folder, for the docs
hooks/describe.ts                 the tool that the docs in the chat answer from
hooks/text.ts                     cleans text so a pane can draw it
shared/plugin-parts.mjs           works out what a plugin holds, and the names
types/index.d.ts                  the mod's state and tool inputs
test/                             the tests
.github/ISSUE_TEMPLATE/           the feedback form
.github/workflows/security.yml    the security scan behind the badge
.github/workflows/traffic.yml     saves the repo's traffic weekly
```

People who install the plugin download this whole folder, so keep it small. The
tests and `.github/` do nothing on their machines.
