import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

import { site } from "@/config/site";
import { isAdmin } from "@/services/users";

import { tools } from "./tools";

/** A new server for every request, for the user the access token belongs to. */
const handler = createMcpHandler(({ authInfo }) => {
  const server = new McpServer(
    { name: site.name, version: "1.0.0" },
    // The list never changes, so no client has to keep a request open to hear about it.
    { capabilities: { tools: { listChanged: false } } },
  );
  const userId = authInfo?.extra?.userId;
  for (const { name, title, description, inputSchema, readOnly, run } of tools)
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema,
        annotations: { readOnlyHint: readOnly, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      },
      async (input: unknown) => {
        // Checked on every call: a token can outlive the role it was given for.
        if (typeof userId !== "string" || !(await isAdmin(userId)))
          return reply({ error: "Only an admin may use this tool." }, true);
        const { isError, ...result } = await run(input);
        return reply(result, isError);
      },
    );
  return server;
});

const reply = (result: object, isError = false) => ({
  content: [{ type: "text" as const, text: JSON.stringify(result) }],
  isError,
});

/** The caller has already checked the access token. */
export const handleMcp = (request: Request, userId: string | undefined) =>
  handler.fetch(request, { authInfo: { token: "", clientId: "", scopes: [], extra: { userId } } });
