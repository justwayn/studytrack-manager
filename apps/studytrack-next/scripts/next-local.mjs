import { spawn } from "node:child_process";
import { isolatedSettings } from "./environment.mjs";

const build = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, ...isolatedSettings, NEXT_TELEMETRY_DISABLED: "1" },
});
build.on("exit", (code) => { process.exitCode = code ?? 1; });
