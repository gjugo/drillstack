import { z } from "zod";

type Result = { isError?: boolean; [key: string]: unknown };
type Tool<S extends z.ZodType> = {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  readOnly: boolean;
  run: (input: z.output<S>) => Promise<Result>;
};

/** Makes tools with different inputs fit into one list. */
const tool = <S extends z.ZodType>({ run, ...config }: Tool<S>) => ({
  ...config,
  run: (input: unknown) => run(config.inputSchema.parse(input)),
});

export const tools = [
  tool({
    name: "get_content_status",
    title: "Content status",
    description: "Counts per track.",
    inputSchema: z.object({}),
    readOnly: true,
    run: async () => ({ ok: true }),
  }),
];
