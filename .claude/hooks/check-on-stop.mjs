// Stop hook: runs the quick checks when Claude finishes, and sends any failure back to fix.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const BLOCK = 2;

// Keeps only the lines of the checks that failed, so the passing ones don't bury them.
function failuresIn(output) {
  const lines = output.split("\n");
  const failed = lines
    .map((line) => line.match(/^\[(.+?)\] .* exited with code (?!0$)/)?.[1])
    .filter(Boolean);
  const relevant = lines.filter((line) => failed.some((name) => line.startsWith(`[${name}]`)));
  return relevant.length > 0 ? relevant.join("\n") : output;
}

const { stop_hook_active: alreadyBlocked } = JSON.parse(readFileSync(0, "utf8"));
// Blocking a second time could loop forever.
if (alreadyBlocked) process.exit(0);

const check = spawnSync("npm run check:quick", {
  cwd: process.env.CLAUDE_PROJECT_DIR,
  shell: true,
  encoding: "utf8",
  env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  maxBuffer: 50 * 1024 * 1024,
});

if (check.status !== 0) {
  const output = `${check.stdout ?? ""}\n${check.stderr ?? ""}\n${check.error ?? ""}`;
  console.error(`npm run check:quick failed. Fix this, then finish:\n${failuresIn(output)}`);
  process.exit(BLOCK);
}
