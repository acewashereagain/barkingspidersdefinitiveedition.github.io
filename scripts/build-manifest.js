#!/usr/bin/env node
// Scans games/*.html and writes games/games.json.
//
// Per-game info comes from games/meta.json, keyed by the file name without ".html":
//   "hl2": { "title": "Half-Life 2", "category": "Shooter", "tags": ["fps"], "thumbnail": "thumbs/hl2.png",
//            "added": "2026-12-19", "hidden": false }
// Anything not listed there falls back to <meta name="game:title|category|tags|thumbnail"> inside the
// game file, then to the file name. The game's own <title> is ignored on purpose (many wrappers all say
// the same thing). A thumbnail is also picked up automatically from games/thumbs/<file name>.png|jpg|webp|svg|gif.
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "games");
const readJSON = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fallback; } };

const metaOverrides = readJSON(path.join(dir, "meta.json"), {});
const previous = readJSON(path.join(dir, "games.json"), []);
const prevAdded = Object.fromEntries(previous.map((g) => [g.id, g.added]));
const today = new Date().toISOString().slice(0, 10);

// read only the top of the file: some games are 40+ MB
const head = (file) => {
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(64 * 1024);
  const n = fs.readSync(fd, buf, 0, buf.length, 0);
  fs.closeSync(fd);
  return buf.toString("utf8", 0, n);
};
const metaTag = (html, name) => {
  const m = html.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]*content=["']([^"']*)["']`, "i"))
        || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*name=["']${name}["']`, "i"));
  return m ? m[1].trim() : "";
};
const prettify = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "game";
const urlPath = (rel) => rel.split("/").map((p) => encodeURIComponent(p).replace(/'/g, "%27")).join("/");
const csv = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(".html")).sort();
const used = new Set();
const games = [];

for (const file of files) {
  const stem = file.replace(/\.html$/i, "");
  const m = metaOverrides[stem] || {};
  if (m.hidden) continue;

  const full = path.join(dir, file);
  const size = fs.statSync(full).size;
  if (size > 100 * 1024 * 1024) console.warn(`! ${file} is ${(size / 1048576).toFixed(0)} MB: GitHub rejects files over 100 MB`);
  else if (size > 50 * 1024 * 1024) console.warn(`! ${file} is ${(size / 1048576).toFixed(0)} MB: GitHub warns above 50 MB`);

  const h = head(full);
  let id = slugify(stem), n = 2;
  while (used.has(id)) id = slugify(stem) + "-" + n++;
  used.add(id);

  let thumb = m.thumbnail || metaTag(h, "game:thumbnail");
  if (!thumb) {
    const ext = ["png", "jpg", "jpeg", "webp", "svg", "gif"].find((e) => fs.existsSync(path.join(dir, "thumbs", `${stem}.${e}`)));
    if (ext) thumb = `thumbs/${stem}.${ext}`;
  }

  games.push({
    id,
    title: m.title || metaTag(h, "game:title") || prettify(stem),
    path: "games/" + urlPath(file),
    category: m.category || metaTag(h, "game:category") || "Other",
    tags: m.tags || csv(metaTag(h, "game:tags")),
    thumbnail: /^(https?:)?\/\//.test(thumb || "") ? thumb : thumb ? "games/" + urlPath(thumb) : "",
    // keeps the date a game was first listed, so "Newest first" survives fresh clones on Amplify
    added: m.added || prevAdded[id] || today,
  });
}

games.sort((a, b) => a.title.localeCompare(b.title));
fs.writeFileSync(path.join(dir, "games.json"), JSON.stringify(games, null, 2) + "\n");
console.log(`Wrote games/games.json (${games.length} games)`);
