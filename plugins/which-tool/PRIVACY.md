# Privacy

which-tool collects no data. It has no server, no analytics and no
tracking, and it sends nothing about you, your machine or your quiz answers
to its maker. Your answers go to Claude, like anything else you tell it.

**What it reads.** To list your tools, the quiz's script reads Claude Code's
own config files (installed plugins, settings, `~/.claude.json`, `.mcp.json`,
and your skill, command and agent folders) and prints only names and
descriptions; secret values are never read out or printed. The docs, in the
chat or the pane, use what `claude plugin list --json` prints: ids, scopes,
folders, whether a plugin is on, and why one didn't load. For both, it also
reads Claude Code's lists of the marketplaces you added and what each of them
says about your plugins, and the files inside each plugin's own folder: its
manifest, skill, command and agent files, hooks file and README. It skips any
file that links outside a plugin's folder. The docs keep only server names from
`.mcp.json` and `.lsp.json`.

What it reads goes only into your own Claude Code session, which your model
provider processes as it does the rest of your conversation. When the docs
answer in the chat, that's what the pane would show, plus the start of the
README of the plugin you ask about (its first 150 lines).

**Your keys.** In the turn the quiz or docs skill runs, Claude Code itself
refuses when Claude tries to open the files that usually hold keys, anywhere
on your computer: `~/.claude.json` and its backups, Claude Code's settings and
sign-in files, `.mcp.json`, `.env` files, and the places where SSH, GPG, Git,
GitHub, npm, Docker, Kubernetes, AWS, Azure, Google Cloud, Okta, Terraform and
Vault keep theirs. The full list is the `disallowed-tools` line at the top of
each skill. It covers Claude's file tools and commands such as `cat`. The docs
skill gets no shell at all. The quiz needs one for its scripts, and Claude Code
can't check what a program started there opens, so the quiz's instructions also
tell Claude not to look for another way in. The block ends with that turn, so
from your next message Claude can work on your settings again.

**The panes.** The quiz and docs panes run inside Claude Code as a mod. The
quiz pane shows only the questions and tools Claude gives it and hands back
what you choose. The docs pane's **Explain** button sends the plugin's
description, parts and the start of its README to your own model provider
(Haiku) for a short summary, which is kept in Claude Code's plugin store on
your machine. Nothing else in the panes uses a model or the network, and
they write no files.

**What it fetches.** Only when you ask the quiz to look beyond what you have
installed (Anthropic's catalog, the web or links you paste), it downloads
public files from GitHub (`raw.githubusercontent.com` and `api.github.com`),
without signing in. GitHub sees an ordinary request from your network, as it
does when you browse a repo, under
[GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
If you choose the web, Claude also searches it with its own search tool, using
a few words about your task, such as the framework you're working with. Pages
that aren't on GitHub are read with Claude's own fetch tool.

**Feedback.** At the end of a quiz it can show a link to a pre-filled feedback
form on this repo's GitHub issues. Tools from plugins outside Anthropic's
official marketplace appear as `other-plugin`, and your own skills, commands,
agents and MCP servers as `own-skill`, `own-command`, `own-agent` or
`own-mcp`, not by name. Nothing is sent unless you open the link and submit
the issue yourself. The issue is public and you can edit or remove any field
first. If you submit one, it stays on GitHub like any other issue, and the
maintainer counts goal areas and chosen tools across issues to see what
people use the quiz for. You can edit your issue at any time, and the
maintainer will delete it if you ask in a comment on it.

**Questions:** open an issue at https://github.com/jvdsouza/plugins-quiz/issues.
