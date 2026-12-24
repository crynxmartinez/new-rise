import {
  mkdir,
  readdir,
  readFile,
  copyFile,
  writeFile,
} from "node:fs/promises";

const page = await readFile("index.html", "utf8");
const html = page.replace(
  '<html lang="en">',
  '<html lang="en" data-storage="browser">',
);
if (html === page) throw Error("Could not select hosted storage");
await mkdir("dist/src", { recursive: true });
for (const name of await readdir("src")) {
  if (/^[a-z]+\.(js|css)$/.test(name) || name === "lanterns.flac")
    await copyFile("src/" + name, "dist/src/" + name);
}
await writeFile("dist/index.html", html);
