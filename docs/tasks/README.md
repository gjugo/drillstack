# Tasks of the daily refill

One prompt per content type. Each writes new items and saves them through the MCP server of Drillstack. The rules for a valid item are not repeated here: the tools describe the form and refuse what is wrong.

| Prompt | Writes per run |
|---|---|
| [questions.md](questions.md) | 10 questions |
| [tutorials.md](tutorials.md) | 2 tutorials with 5 questions each |
| [coding-examples.md](coding-examples.md) | 1 coding example |
| [system-designs.md](system-designs.md) | 1 system design |

## Try one locally

Start the app with `pnpm dev`, then connect once and sign in as the admin:

```bash
claude mcp add --transport http drillstack http://localhost:3000/api/mcp
claude mcp login drillstack
```

Then run a prompt:

```bash
claude -p "$(cat docs/tasks/questions.md)" --allowedTools "mcp__drillstack,WebSearch,WebFetch" --disallowedTools "mcp__drillstack__retire_content"
```

The last option matters: a run reads web pages without anyone watching, so it must not be able to hide content.

`/admin` in the app lists what was saved and what was rejected. With `NEW_CONTENT=draft` in `.env.local`, new and corrected items wait there until you release them.
