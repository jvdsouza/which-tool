/** What Claude Code loads from a plugin, each named as you'd type or ask for it. */
type Loads = { skills?: string[]; commands?: string[]; agents?: string[]; mcp?: string[]; lsp?: string[]; hooks?: string[]; mod?: boolean }
export const layouts: Record<string, { as?: string; loads: Loads | false }>
export function configFolder(at: string): Record<string, string>
