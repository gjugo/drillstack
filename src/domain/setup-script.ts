import type { CodeBody } from "@/content/lesson";

export const practiceFolder = "~/prog/practice";

const isSafePath = (path: string | undefined): path is string =>
  path !== undefined &&
  /^[\w@.()[\]-]+(\/[\w@.()[\]-]+)*$/.test(path) &&
  !path.split("/").some((part) => part === ".." || part === ".");
const isSafeFolder = (name: string) => /^[a-z0-9][a-z0-9-]{1,40}$/.test(name);

type File = CodeBody["files"][number];

/** The parts joined with line breaks give the complete file. */
export const wholeFile = (file: File) => file.parts.map((part) => part.code).join("\n");

/**
 * One block for the terminal: it creates the project, writes the files of the
 * example and starts the app. Undefined if a name could leave the folder.
 */
export function setupScript({ files, setup }: Pick<CodeBody, "files" | "setup">): string | undefined {
  const all = [
    ...files.flatMap((f) => (f.path ? [{ path: f.path, code: wholeFile(f) }] : [])),
    ...(setup.extra ?? []),
  ];
  if (!isSafeFolder(setup.dir) || !all.every((f) => isSafePath(f.path))) return undefined;

  const folders = new Set(all.filter((f) => f.path.includes("/")).map((f) => f.path.replace(/\/[^/]+$/, "")));
  const lines: string[] = [];
  if (all.some((f) => f.code.includes("!")) || /!/.test(setup.create + setup.start + setup.install))
    lines.push('if [ -n "$ZSH_VERSION" ]; then setopt no_bang_hist; else set +H; fi');
  lines.push(
    "(",
    "set -e",
    `mkdir -p ${practiceFolder}`,
    `cd ${practiceFolder}`,
    `if [ -e ${setup.dir} ]; then echo "The folder ${practiceFolder}/${setup.dir} already exists. Rename or delete it first."; exit 1; fi`,
  );
  if (setup.docker)
    lines.push('docker info > /dev/null 2>&1 || { echo "Docker is not running. Start it, then paste this again."; exit 1; }');
  lines.push(setup.create.trim(), `cd ${setup.dir}`);
  if (folders.size) lines.push(`mkdir -p ${[...folders].map((f) => `'${f}'`).join(" ")}`);
  for (const { path, code } of all) {
    let end = "END_OF_FILE";
    while (code.split("\n").includes(end)) end += "_";
    // A tab would start completion in the terminal.
    lines.push(`cat > '${path}' <<'${end}'`, code.replace(/\t/g, "    ").replace(/\n+$/, ""), end);
  }
  if (setup.install.trim()) lines.push(setup.install.trim());
  lines.push(setup.start.trim(), ")");
  return lines.join("\n");
}
