type Kind = 'file' | 'dir' | 'other'

/** What it reads with: three of a mod's `$.fs` calls. */
export type Files = {
  stat(path: string, options: { resolve: boolean }): Promise<{ kind: Kind; realPath?: string }>
  list(path: string): Promise<{ name: string; kind: Kind }[]>
  read(path: string, options: { length: number }): Promise<string>
}

/** A skill, command or agent, by the name Claude Code gives it. */
export type FoundPart = {
  name: string
  /** What to type or ask for: `/plugin:skill`, `plugin:agent`. */
  invoke: string
  description: string
  /** The lines at the top of its file, by key. */
  fields: Record<string, string | undefined>
}

export type FoundPlugin = {
  /** The folder it loads from. */
  root: string
  name: string
  /** Its plugin.json or, without one, its marketplace's entry: its maker's own words, so check each before use. */
  about: Record<string, unknown>
  /** The path of a README that is really in the plugin's folder. */
  readme?: string
  skills: FoundPart[]
  commands: FoundPart[]
  agents: FoundPart[]
  /** Settings by server name. They can hold keys: pass on no more than you must. */
  mcpServers: Record<string, unknown>
  lspServers: Record<string, unknown>
  hookEvents: string[]
  isMod: boolean
}

export function pluginReader(files: Files): (install: { id: string; installPath: string }) => Promise<FoundPlugin | undefined>
export function installHere<T extends { installPath?: string; projectPath?: string }>(installs: T[], cwd: string): (T & { installPath: string }) | undefined
export function toolPart(name: string): string
export function isObj(v: unknown): v is Record<string, unknown>
export function asList(v: unknown): unknown[]
