#!/usr/bin/env bash
set -euo pipefail

node -e '
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { raw += chunk; });
process.stdin.on("end", () => {
  try {
    const payload = JSON.parse(raw || "{}");
    const cmd = String(payload?.toolCall?.args?.CommandLine ?? "");

    const isDevConfig =
      /\bdb:push:dev\b/.test(cmd) || /drizzle-dev\.config\.ts/.test(cmd);

    const isPrimaryDbMutation =
      /\b(npm|npx|pnpm|yarn)\s+(run\s+)?db:(push|migrate)\b/.test(cmd) ||
      /\bdrizzle-kit\s+(push|migrate|drop)\b/.test(cmd);

    if (isPrimaryDbMutation && !isDevConfig) {
      process.stdout.write(
        JSON.stringify({
          decision: "ask",
          reason:
            "Primary database schema push/migrate detected (not using drizzle-dev.config.ts). Please confirm."
        }) + "\n"
      );
      return;
    }
  } catch {
    // Fall through to allow if stdin is malformed
  }
  process.stdout.write(JSON.stringify({ decision: "allow" }) + "\n");
});
'
