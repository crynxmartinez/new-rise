import http from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";
import { openDatabase, uuid } from "./database.js";

const port = Number(process.env.NEW_RISE_PORT || 5230);
const host = "127.0.0.1:" + port;
const folder =
  process.env.NEW_RISE_DATA ||
  join(process.env.LOCALAPPDATA || homedir(), "New Rise");
const db = openDatabase(folder);
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  flac: "audio/flac",
};
const server = http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  const path = url === "/" ? "/index.html" : url;
  if (req.headers.host !== host && req.headers.host !== "localhost:" + port)
    return res.writeHead(403).end();
  if (path === "/farm") {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const id = req.headers["x-farm-id"];
    if (
      !uuid.test(id) ||
      (req.headers.origin &&
        req.headers.origin !== "http://" + req.headers.host)
    )
      return res.writeHead(403).end();
    try {
      if (req.method === "GET") {
        const slot =
          new URL(req.url, "http://" + host).searchParams.get("slot") ||
          "current";
        if (!["previous", "backup", "current"].includes(slot))
          return res.writeHead(400).end();
        return res.end(JSON.stringify(db.load(id, slot)));
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        return res.writeHead(405).end();
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 12 * 1024 * 1024) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const packet = JSON.parse(Buffer.concat(chunks).toString());
      return res.end(JSON.stringify(db.save(id, packet)));
    } catch (error) {
      return res
        .writeHead(error.status || (error instanceof SyntaxError ? 400 : 500))
        .end();
    }
  }
  if (
    path !== "/index.html" &&
    path !== "/src/lanterns.flac" &&
    !/^\/src\/[a-z]+\.(css|js)$/.test(path)
  )
    return res.writeHead(404).end();
  try {
    const data = await readFile(new URL("." + path, import.meta.url));
    res
      .writeHead(200, {
        "Content-Type": types[path.split(".").pop()],
        "Cache-Control": "no-cache",
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.on("close", () => db.close());
server.listen(port, "127.0.0.1", () =>
  console.log("New Rise running at http://" + host + "/"),
);
