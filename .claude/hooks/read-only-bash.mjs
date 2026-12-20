// PreToolUse hook for the reviewer subagent: allows only shell commands that read.
// An allowlist, because a shell can change files in endless ways: anything not listed is blocked.
import { readFileSync } from "node:fs";

const BLOCK = 2;

const GIT_READS = new Set([
  "diff",
  "log",
  "show",
  "status",
  "blame",
  "ls-files",
  "ls-tree",
  "rev-parse",
  "merge-base",
  "grep",
  "cat-file",
  "shortlog",
  "describe",
]);
const READS = new Set([
  "cd",
  "pwd",
  "grep",
  "rg",
  "cat",
  "head",
  "tail",
  "wc",
  "ls",
  "find",
  "sed",
  "sort",
  "uniq",
  "diff",
  "awk",
]);
// Options that make an otherwise read-only command write or run something.
const WRITING_OPTIONS =
  /(^|\s)(-i\b|--in-place|-delete\b|-exec\b|-execdir\b|-ok\b|-fprint|--output\b|-o\s)/;

function segmentReads(segment) {
  const words = segment.trim().split(/\s+/);
  const [command, sub] = words;
  if (command === "git") {
    // git branch --show-current and git branch --list only read; other forms can create or delete.
    if (sub === "branch")
      return words
        .slice(2)
        .every((w) => ["--show-current", "--list", "-a", "-r", "-v"].includes(w));
    return GIT_READS.has(sub) && !/\s--output\b/.test(segment);
  }
  if (command === "awk" && /system\(|>|print\s*\|/.test(segment)) return false;
  return READS.has(command) && !WRITING_OPTIONS.test(segment);
}

function readsOnly(full) {
  // Discarding errors is fine. Otherwise no redirection to files, command substitution or background jobs.
  const command = full.replaceAll(/\s2>\s*\/dev\/null/g, "");
  if (/>|`|\$\(|<\(|(^|[^&])&($|[^&])/.test(command)) return false;
  return command
    .split(/\|\||&&|;|\||\n/)
    .every((segment) => segment.trim() === "" || segmentReads(segment));
}

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
if (!readsOnly(input.command ?? "")) {
  console.error(
    "Blocked: the reviewer only reads. Allowed: git diff, log, show, status, blame, ls-files, rev-parse, merge-base and grep, plus grep, rg, cat, head, tail, wc, ls, find, sed -n, sort, uniq, diff and awk, without redirects.",
  );
  process.exit(BLOCK);
}
