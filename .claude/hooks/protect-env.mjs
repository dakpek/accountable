// PreToolUse hook: blocks edits to any file named .env, such as with Edit, Write or a shell command.
// A shell command can write a file in endless ways, so this catches only the common ones.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const BLOCK = 2;
// Ignores case because .ENV is the same file on macOS and Windows.
const ENV_FILE = String.raw`(?:[^\s;|&<>]*[/"'=])?\.env(?![\w.-])`;
const REDIRECT = new RegExp(String.raw`>\|?\s*${ENV_FILE}`, "i");
const WRITE_COMMAND = new RegExp(
  String.raw`\b(?:tee|cp|mv|rm|ln|dd|touch|truncate|install|unlink|(?:sed|perl)\s[^;|&\n]*-\w*i)\b[^;|&\n]*[\s"'/=]${ENV_FILE}`,
  "i",
);

function editsEnv({ file_path, notebook_path, command = "" }) {
  const path = file_path ?? notebook_path ?? "";
  return (
    basename(path).toLowerCase() === ".env" || REDIRECT.test(command) || WRITE_COMMAND.test(command)
  );
}

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
if (editsEnv(input)) {
  console.error("Blocked: .env holds the user's secrets. Ask the user to make this change.");
  process.exit(BLOCK);
}
