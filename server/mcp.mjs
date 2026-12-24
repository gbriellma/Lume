import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { project, scan, check } from './files.mjs'
import { passages } from '../shared/passages.mjs'
import { builds } from './compiler.mjs'
const name = process.argv[2],
  dir = project(name)
const server = new McpServer({ name: 'lume', version: '1.0.0' })
function tool(id, description, inputSchema, fn) {
  server.registerTool(
    id,
    { description, inputSchema, annotations: { readOnlyHint: true } },
    async (args) => ({ content: [{ type: 'text', text: JSON.stringify(fn(args)) }] }),
  )
}
tool('list_files', 'List project files', {}, () => scan(dir).files)
tool(
  'read_source',
  'Read a range of lines',
  {
    file: z.string(),
    line: z.number().int().positive().default(1),
    count: z.number().int().positive().max(500).default(120),
  },
  ({ file, line, count }) => {
    const { texts } = scan(dir, true)
    check(Object.hasOwn(texts, file))
    return texts[file]
      .split('\n')
      .slice(line - 1, line - 1 + count)
      .join('\n')
  },
)
tool('search_project', 'Literal search across project text', { query: z.string().min(1) }, ({ query }) =>
  Object.entries(scan(dir, true).texts)
    .flatMap(([file, s]) =>
      s
        .split('\n')
        .flatMap((line, i) =>
          line.includes(query) ? [{ file, line: i + 1, text: line.slice(0, 500) }] : [],
        ),
    )
    .slice(0, 100),
)
tool(
  'find_passages',
  'Rank local source passages by query words, including line numbers',
  { query: z.string().min(2).max(500), limit: z.number().int().min(1).max(30).default(10) },
  ({ query, limit }) => passages(scan(dir, true).texts, query, limit),
)
tool(
  'document_outline',
  'Return section titles, figure captions and label locations',
  { file: z.string().optional() },
  ({ file }) => {
    const { texts } = scan(dir, true)
    return Object.entries(texts)
      .filter(([name]) => name.endsWith('.tex') && (!file || name === file))
      .flatMap(([name, s]) =>
        s
          .split('\n')
          .flatMap((line, i) =>
            [
              ...line
                .replace(/(?<!\\)%.*/, '')
                .matchAll(
                  /\\(chapter|(?:sub){0,2}section|caption|label|input|include)\*?(?:\[[^\]]*\])?\{([^}]+)\}/g,
                ),
            ].map((m) => ({ name, line: i + 1, kind: m[1], text: m[2] })),
          ),
      )
      .slice(0, 500)
  },
)
tool('latest_build', 'Most recent compiler output', {}, () => builds(name)[0] || null)
await server.connect(new StdioServerTransport())
