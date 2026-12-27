# Tasks of the daily refill

One prompt per content type. Each writes new items and saves them through the MCP server of Drillstack. The rules for a valid item are not repeated here: the tools describe the form and refuse what is wrong.

| Prompt | Writes per run |
|---|---|
| [questions.md](questions.md) | 10 questions |
| [tutorials.md](tutorials.md) | 2 tutorials with 5 questions each |
| [coding-examples.md](coding-examples.md) | 1 coding example |
| [system-designs.md](system-designs.md) | 1 system design |
| [explanations.md](explanations.md) | up to 15 texts for the help buttons, for items that lack one |

## The daily tasks in the cloud

Scheduled tasks at https://claude.ai/code/routines run the prompts every morning, one task for each prompt.

| Task | Daily, Europe/Zagreb |
|---|---|
| Drillstack system design | 04:20 |
| Drillstack coding example | 04:40 |
| Drillstack tutorials | 05:10 |
| Drillstack questions | 06:30 |
| Drillstack explanations | 07:15, after the others, so that it covers what they wrote. Not set up yet: allow `get_content` and `save_explanations` in the connector first |

**A task holds a copy of its prompt.** A change in this folder reaches it only when you change the task too. The copy has one addition at the end of the first paragraph:

> This runs unattended: do not ask questions. If the tools of "drillstack" are missing, load them with tool search; if they still are, stop and say so.

To set them up again, for example at a new address:

1. **Connector:** add `https://<address>/api/mcp` as a custom connector in Claude and sign in as the admin. Block "Hide an item" (`retire_content`) and set the other tools to "Always allow", or a run waits for an approval that nobody gives.
2. **Environment:** use one with full network access, no repository and no variables. The default one blocks most documentation sites, and the prompts ask for facts from there.
3. **Task:** attach only the Drillstack connector. A new task otherwise gets every connector of the account, such as mail and files, and a run that reads web pages unattended must not have those.
4. Run each task once by hand and read its report.

Every run ends with a report: what was saved, what was rejected and what it is unsure about. To correct an existing item, use a task of its own that names the item and allows `replace: true` for it; the daily prompts forbid it.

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
