import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const staging = resolve(root, ".pages-build");
const basePath = process.env.AUEZOV_PAGES_BASE_PATH ?? "/auezov-ai";
const serverRoutes = new Set(["api", "dashboard", "login", "q"].map((route) => resolve(root, "src", "app", route)));

await rm(staging, { recursive: true, force: true });
await mkdir(staging);
await cp(resolve(root, "src"), resolve(staging, "src"), {
  recursive: true,
  filter: (source) => !serverRoutes.has(source)
});
for (const entry of ["db/seed", "public", "package.json", "tsconfig.json", "postcss.config.mjs", "tailwind.config.ts"]) {
  await cp(resolve(root, entry), resolve(staging, entry), { recursive: true });
}

const stylesheet = resolve(staging, "src/app/globals.css");
const css = await readFile(stylesheet, "utf8");
await writeFile(stylesheet, css.replaceAll('url("/images/', `url("${basePath}/images/`));
await writeFile(resolve(staging, "next.config.mjs"), `export default {
  output: "export",
  basePath: ${JSON.stringify(basePath)},
  trailingSlash: true,
  transpilePackages: ["three"],
  experimental: { webpackBuildWorker: false }
};\n`);

const build = spawnSync(process.execPath, [createRequire(import.meta.url).resolve("next/dist/bin/next"), "build"], {
  cwd: staging,
  env: {
    ...process.env,
    NEXT_PUBLIC_AUEZOV_VISITOR: "1",
    NEXT_PUBLIC_AUEZOV_BASE_PATH: basePath,
    NEXT_TELEMETRY_DISABLED: "1"
  },
  stdio: "inherit"
});
if (build.error) throw build.error;
process.exitCode = build.status ?? 1;
