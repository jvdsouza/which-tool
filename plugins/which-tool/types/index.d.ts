// What which-tool keeps in $.state while a session runs, and the inputs of the
// tools it gives the model.

export type PartKind = 'skill' | 'command' | 'agent' | 'mcp' | 'lsp'

/** One skill, command, agent, MCP server or LSP server of a plugin. */
export type Part = {
  kind: PartKind
  name: string
  /** What to type or ask for: `/p:skill`, `p:agent`, an MCP tool prefix. */
  invoke: string
  description: string
  /** Plain-words notes: "manual only", "Claude-only", "args: ...". */
  notes: string[]
}

/** One installed plugin that applies in the session's folder. */
export type PluginInfo = {
  id: string
  name: string
  version?: string
  scope: string
  isEnabled: boolean
  description: string
  installPath: string
  /** Only a README that really sits inside the plugin's folder. */
  readme?: string
  homepage?: string
  repository?: string
  hookEvents: string[]
  /** Whether it has code of its own that runs inside Claude Code. */
  isMod: boolean
  parts: Part[]
  /** Why Claude Code can't load it, if it can't: then nothing is known of what's inside. */
  problem?: string
}

export type Shelf = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
  plugins: PluginInfo[]
}

export type Explanation = {
  status: 'running' | 'done' | 'error'
  text: string
}

export type AskOption = {
  label: string
  description: string
}

/** One question of a quiz round, with what the person has chosen so far. */
export type AskQuestion = {
  header: string
  question: string
  options: AskOption[]
  isMulti: boolean
  allowsOther: boolean
  /** Indexes into `options`. */
  chosen: number[]
  /** What they typed in the Other field. */
  other: string
}

/** `*` recommended (starts ticked) or `+` also helpful. */
export type PickMark = 'recommended' | 'suggested'

/** One numbered tool in the checklist. */
export type PickItem = {
  label: string
  detail: string
  /** The business function it is listed under. */
  group: string
  mark: PickMark
  /** "not installed", "turned off" and the like. */
  note: string
  isChecked: boolean
}

/**
 * The quiz pane: asking a round's questions, showing Claude at work between
 * steps, or the checklist.
 */
export type Quiz = {
  step: 'idle' | 'asking' | 'working' | 'picking'
  title: string
  questions: AskQuestion[]
  page: number
  items: PickItem[]
  /** The checklist's two filters: tool words, and business function. */
  search: string
  groupSearch: string
}

declare module 'claude-code' {
  interface McpToolInputs {
    'mcp__which-tool__ask': {
      title?: string
      questions: {
        header: string
        question: string
        options: { label: string; description?: string }[]
        multiSelect?: boolean
        allowOther?: boolean
      }[]
    }
    'mcp__which-tool__pick': {
      title?: string
      items: { label: string; detail?: string; group?: string; mark?: PickMark; note?: string }[]
    }
    'mcp__which-tool__describe': { plugin?: string }
  }
  interface PluginState {
    'which-tool': {
      quiz: Shaped<Quiz>
      shelf: Shaped<Shelf>
      /** The id of the plugin shown in detail, or "" for the list. */
      selected: Shaped<string>
      explanations: Shaped<Record<string, Explanation>>
      /** The docs pane's search field. */
      docsSearch: Shaped<string>
    }
  }
}
