import { mkdir, readFile, copyFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const page = await readFile("index.html", "utf8");
const html = page
  .replace('<html lang="en">', '<html lang="en" data-storage="browser">')
  .replace(
    /(?:    <link rel="stylesheet" href="\.\/src\/[^"]+" \/>\r?\n){6}/,
    '    <link rel="stylesheet" href="./src/game.css" />\n',
  )
  .replace('src="./src/main.js"', 'src="./src/game.js"');
if (
  !html.includes('data-storage="browser"') ||
  !html.includes("./src/game.css") ||
  !html.includes("./src/game.js")
)
  throw Error("Could not configure hosted entry");
await mkdir("dist/src", { recursive: true });
const options = {
  bundle: true,
  target: ["safari12", "chrome80", "firefox80"],
  minify: true,
  legalComments: "inline",
  outdir: "dist/src",
};
await build({
  ...options,
  entryPoints: { game: "src/browserentry.js" },
  format: "esm",
  splitting: true,
  chunkNames: "chunks/[name]-[hash]",
});
await build({
  ...options,
  entryPoints: ["src/gridworker.js", "src/routeworker.js", "src/pulse.js"],
  format: "iife",
});
const styles = await Promise.all(
  ["map", "manager", "guide", "phone", "touchbar", "simple"].map((name) =>
    readFile("src/" + name + ".css", "utf8"),
  ),
);
styles.push(
  await readFile(
    "node_modules/dialog-polyfill/dist/dialog-polyfill.css",
    "utf8",
  ),
);
await writeFile("dist/src/game.css", styles.join("\n"));
for (const name of ["lanterns.flac", "bootstatus.js"])
  await copyFile("src/" + name, "dist/src/" + name);
await writeFile("dist/index.html", html);
