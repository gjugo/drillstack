import { getAuth } from "@/services/auth";

/** Tells MCP clients where to sign in. Better Auth answers, with 404 for anything else. */
export const GET = (request: Request) => getAuth().handler(request);
