// Paste-Server – keine Abhängigkeiten. Start: node server.js
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const MAX_CHARS = 1_000_000;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

fs.mkdirSync(DATA_DIR, { recursive: true });

const validId = (id) => /^[A-Za-z0-9]{10}$/.test(id);
const fileOf = (id) => path.join(DATA_DIR, id + ".json");

function newId() {
  let id;
  do {
    const bytes = crypto.randomBytes(10);
    id = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  } while (fs.existsSync(fileOf(id)));
  return id;
}

const readPaste = (id) =>
  validId(id) && fs.existsSync(fileOf(id)) ? JSON.parse(fs.readFileSync(fileOf(id), "utf8")) : null;
const writePaste = (p) => fs.writeFileSync(fileOf(p.id), JSON.stringify(p), "utf8");

function send(res, code, body, type = "application/json") {
  res.writeHead(code, { "Content-Type": type + "; charset=utf-8" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function recent() {
  return fs
    .readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf8")); } catch { return null; }
    })
    .filter((p) => p && p.visibility === "public")
    .sort((a, b) => b.created - a.created)
    .slice(0, 12)
    .map(({ id, title, lang, created, views, text }) => ({
      id, title, lang, created, views, size: text.length,
      preview: text.slice(0, 120),
    }));
}

const server = http.createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;

  // Neue Paste speichern
  if (p === "/api/pastes" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > MAX_CHARS * 4) req.destroy();
    });
    req.on("end", () => {
      try {
        const d = JSON.parse(body);
        const text = String(d.text ?? "");
        if (!text.trim()) return send(res, 400, { error: "Leer" });
        if (text.length > MAX_CHARS) return send(res, 413, { error: "Zu groß" });
        const paste = {
          id: newId(),
          title: String(d.title ?? "").slice(0, 100).trim(),
          lang: String(d.lang ?? "plaintext").slice(0, 20),
          visibility: d.visibility === "unlisted" ? "unlisted" : "public",
          created: Date.now(),
          views: 0,
          text,
        };
        writePaste(paste);
        send(res, 201, { id: paste.id });
      } catch {
        send(res, 400, { error: "Ungültige Anfrage" });
      }
    });
    return;
  }

  if (p === "/api/recent" && req.method === "GET") return send(res, 200, recent());

  // Paste abrufen (zählt Aufrufe)
  let m = p.match(/^\/api\/pastes\/([^/]+)$/);
  if (m && req.method === "GET") {
    const paste = readPaste(m[1]);
    if (!paste) return send(res, 404, { error: "Nicht gefunden" });
    paste.views++;
    writePaste(paste);
    return send(res, 200, paste);
  }

  // Rohtext
  m = p.match(/^\/raw\/([^/]+)$/);
  if (m && req.method === "GET") {
    const paste = readPaste(m[1]);
    if (!paste) return send(res, 404, "Nicht gefunden", "text/plain");
    return send(res, 200, paste.text, "text/plain");
  }

  // Alle anderen GETs → die Seite (Client entscheidet: Editor oder Ansicht)
  if (req.method === "GET") {
    return send(res, 200, fs.readFileSync(path.join(__dirname, "index.html"), "utf8"), "text/html");
  }
  send(res, 404, { error: "Nicht gefunden" });
});

server.listen(PORT, () => console.log(`Paste läuft auf http://localhost:${PORT}`));
