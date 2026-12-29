// Builds the docs pane's list: which plugins apply in a folder, and what each
// holds.
//
// What it reads, and nothing else: the output of `claude plugin list --json`
// (only ids, scopes, on or off, folders, why a plugin didn't load and the names
// of MCP servers are kept; the rest, MCP server settings included, is dropped
// unread), Claude Code's lists of what's installed and from which marketplace, and files inside each
// plugin's folder. A file or folder that is a link pointing outside that
// folder is skipped, so a plugin can't point the pane at your config. Of a
// plugin's MCP and LSP servers only the names are kept.

import type { EngineInterface } from 'claude-code'

import { asList, installHere, isObj, pluginReader, toolPart } from '../shared/plugin-parts.mjs'
import type { FoundPart, FoundPlugin } from '../shared/plugin-parts.mjs'
import type { Part, PluginInfo } from '../types'
import { line } from './text'

const MAX_DESC = 300

const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined)

/** A manifest link, kept only if it's a plain web address. */
export const webLink = (v: unknown) => {
  const u = line(v).replace(/^git\+/, '')
  return /^https?:\/\/\S+$/i.test(u) ? u.slice(0, 200) : undefined
}

/** Keeps only the fields the pane needs from `claude plugin list --json`. */
export type ListEntry = {
  id: string
  scope: string
  isEnabled: boolean
  projectPath?: string
  installPath?: string
  /** Names only, from the keys of the list's mcpServers; never their settings. */
  mcpServerNames: string[]
  /** The first thing Claude Code found wrong with it; it may have loaded all the same. */
  problem?: string
}
export function parsePluginList(stdout: string): ListEntry[] {
  const raw: unknown = JSON.parse(stdout)
  return asList(raw)
    .filter(isObj)
    .map(x => ({
      id: line(x.id),
      scope: line(x.scope) || 'user',
      isEnabled: x.enabled === true,
      projectPath: str(x.projectPath),
      installPath: str(x.installPath),
      mcpServerNames: isObj(x.mcpServers) ? Object.keys(x.mcpServers) : [],
      problem: line(asList(x.errors)[0], MAX_DESC) || undefined,
    }))
    .filter(x => x.id !== '' && !x.id.endsWith('@builtin'))
}

/** The one install of each plugin that counts in `cwd`. */
export function applicable(entries: ListEntry[], cwd: string) {
  const byId = new Map<string, ListEntry[]>()
  for (const e of entries) byId.set(e.id, [...(byId.get(e.id) ?? []), e])
  return [...byId.values()].flatMap(installs => installHere(installs, cwd) ?? [])
}

const notesOf = (fields: FoundPart['fields']) =>
  [
    fields['disable-model-invocation'] === 'true' && 'manual only: you type it',
    fields['user-invocable'] === 'false' && 'Claude-only: ask for it in words',
    fields['argument-hint'] && `args: ${line(fields['argument-hint'], 80)}`,
  ].filter((x): x is string => typeof x === 'string')

/** A plugin as the pane shows it, with its text cleaned: its maker wrote it, and the pane must draw it. */
function forPane(entry: ListEntry, p: FoundPlugin): PluginInfo {
  const part = (kind: Part['kind'], name: string, invoke: string, description = '', notes: string[] = []): Part =>
    ({ kind, name: line(name), invoke: line(invoke), description: line(description, MAX_DESC), notes })
  const found = (kind: Part['kind'], list: FoundPart[]) => list.map(x => part(kind, x.name, x.invoke, x.description, notesOf(x.fields)))
  const mcpNames = new Set([...Object.keys(p.mcpServers), ...entry.mcpServerNames])
  const repo = p.about.repository
  return {
    id: entry.id,
    name: line(p.name),
    version: line(p.about.version) || undefined,
    scope: entry.scope,
    isEnabled: entry.isEnabled,
    description: line(p.about.description, 600),
    installPath: p.root,
    readme: p.readme,
    homepage: webLink(p.about.homepage),
    repository: webLink(isObj(repo) ? repo.url : repo),
    hookEvents: p.hookEvents,
    isMod: p.isMod,
    parts: [
      ...found('skill', p.skills),
      ...found('command', p.commands),
      ...found('agent', p.agents),
      ...[...mcpNames].map(s => part('mcp', s, `mcp__plugin_${toolPart(p.name)}_${toolPart(s)}__*`)),
      ...Object.keys(p.lspServers).map(s => part('lsp', s, '', 'Code intelligence while Claude edits files in its language.')),
    ],
  }
}

/** A plugin Claude Code can't load: listed, with the reason, so nobody wonders where it went. */
const notLoaded = ({ id, scope, isEnabled, installPath = '', problem }: ListEntry): PluginInfo => ({
  id,
  name: id.split('@')[0] ?? id,
  scope,
  isEnabled,
  description: '',
  installPath,
  hookEvents: [],
  isMod: false,
  parts: [],
  // Claude Code gives no reason for one that's turned off.
  problem: problem ?? 'its folder is gone, or its marketplace no longer lists it.',
})

/** The plugins that apply in the session's folder, enabled ones first, and the installs that count only in other projects. */
export async function buildShelf($: EngineInterface): Promise<{ plugins: PluginInfo[]; elsewhere: ListEntry[] }> {
  const claude = (await $.env.get('CLAUDE_CODE_EXECPATH')) || 'claude'
  // Asked every time: /cd moves the session to another folder. The list says on or off for the folder it runs in.
  const cwd = await $.session.root()
  const run = await $.process.run([claude, 'plugin', 'list', '--json'], { cwd, timeoutMs: 60000 })
  if (run.exitCode !== 0) throw new Error(line(run.stderr, 200) || `claude plugin list exited ${run.exitCode}`)
  const read = pluginReader({
    stat: (path, options) => $.fs.stat(path, options),
    list: path => $.fs.list(path),
    read: async (path, options) => String(await $.fs.read(path, options)),
  })
  const entries = parsePluginList(run.stdout)
  const plugins = await Promise.all(
    applicable(entries, cwd).map(async e => {
      const p = await read(e).catch(() => undefined)
      return p ? forPane(e, p) : notLoaded(e)
    }),
  )
  plugins.sort((a, b) => Number(b.isEnabled) - Number(a.isEnabled) || a.name.localeCompare(b.name))
  return { plugins, elsewhere: entries.filter(e => !plugins.some(p => p.id === e.id)) }
}

/** The first part of a plugin's README. */
export async function readmeHead($: EngineInterface, p: PluginInfo): Promise<string> {
  if (p.readme === undefined) return ''
  const text = String(await $.fs.read(p.readme, { length: 24000 }).catch(() => ''))
  return text.split(/\r?\n/).slice(0, 150).join('\n')
}

export const countHere = (plugins: PluginInfo[]) => (plugins.length === 1 ? '1 plugin applies here' : `${plugins.length} plugins apply here`)

/** "15 skills · 2 agents · hooks · mod · MCP server" */
export function inside(p: PluginInfo): string {
  if (p.problem !== undefined) return 'can\'t load'
  const count = (k: Part['kind']) => p.parts.filter(x => x.kind === k).length
  const n = (k: Part['kind'], one: string) => {
    const c = count(k)
    return c === 0 ? undefined : `${c} ${one}${c === 1 ? '' : 's'}`
  }
  return [
    n('skill', 'skill'),
    n('command', 'command'),
    n('agent', 'agent'),
    p.hookEvents.length > 0 && 'hooks',
    p.isMod && 'mod',
    count('mcp') > 0 && 'MCP server',
    count('lsp') > 0 && 'LSP server',
  ]
    .filter((x): x is string => typeof x === 'string')
    .join(' · ') || 'nothing found'
}
