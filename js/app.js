(() => {
  // Set to true to show "<game> | Game Site" in the browser tab while playing.
  const CONFIG = { setTabTitle: false };
  const baseTitle = document.title;

  const $ = (id) => document.getElementById(id);
  const els = {
    search: $("search"), sort: $("sort"), filters: $("filters"), grid: $("grid"),
    count: $("count"), empty: $("empty"), reset: $("reset"), browse: $("browse"),
    player: $("player"), stage: $("stage"), frame: $("frame"), title: $("player-title"),
    back: $("back"), reload: $("reload"), fs: $("fs"), brand: $("brand"),
  };

  let games = [];
  const state = { q: "", category: "All", sort: "az" };

  // ---------- load ----------
  fetch("games/games.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => { games = data; buildFilters(); render(); route(); })
    .catch(() => {
      els.count.textContent = "Couldn't load games/games.json. Run: node scripts/build-manifest.js";
    });

  // ---------- helpers ----------
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");

  function buildFilters() {
    const cats = ["All", ...new Set(games.map((g) => g.category).filter(Boolean))].sort((a, b) =>
      a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b));
    els.filters.innerHTML = "";
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = c;
      b.setAttribute("aria-pressed", String(c === state.category));
      b.addEventListener("click", () => { state.category = c; syncChips(); render(); });
      els.filters.appendChild(b);
    });
  }
  function syncChips() {
    [...els.filters.children].forEach((b) =>
      b.setAttribute("aria-pressed", String(b.textContent === state.category)));
  }

  // ---------- browse ----------
  function visible() {
    const q = norm(state.q.trim());
    let list = games.filter((g) => {
      if (state.category !== "All" && g.category !== state.category) return false;
      if (!q) return true;
      return norm([g.title, g.category, ...(g.tags || [])].join(" ")).includes(q);
    });
    list.sort((a, b) =>
      state.sort === "za" ? b.title.localeCompare(a.title)
      : state.sort === "new" ? (b.added || "").localeCompare(a.added || "") || a.title.localeCompare(b.title)
      : a.title.localeCompare(b.title));
    return list;
  }

  function render() {
    const list = visible();
    els.grid.innerHTML = "";
    list.forEach((g) => {
      const card = document.createElement("button");
      card.type = "button"; card.className = "card";
      const thumb = document.createElement("div");
      thumb.className = "thumb";
      if (g.thumbnail) {
        const img = document.createElement("img");
        img.src = g.thumbnail; img.alt = ""; img.loading = "lazy";
        img.onerror = () => { img.remove(); placeholder(thumb, g); };
        thumb.appendChild(img);
      } else placeholder(thumb, g);
      const meta = document.createElement("div");
      meta.className = "meta";
      const h = document.createElement("h3"); h.textContent = g.title;
      meta.appendChild(h);
      if (g.category) { const s = document.createElement("span"); s.textContent = g.category; meta.appendChild(s); }
      card.append(thumb, meta);
      card.addEventListener("click", () => { location.hash = "play=" + encodeURIComponent(g.id); });
      els.grid.appendChild(card);
    });
    els.count.textContent = `${list.length} ${list.length === 1 ? "game" : "games"}`;
    els.empty.hidden = list.length > 0;
  }
  function placeholder(el, g) {
    const h = hue(g.title);
    el.style.background = `linear-gradient(135deg, hsl(${h} 70% 48%), hsl(${(h + 50) % 360} 70% 38%))`;
    el.textContent = g.title.trim().charAt(0).toUpperCase();
  }

  els.search.addEventListener("input", (e) => { state.q = e.target.value; render(); });
  els.sort.addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  els.reset.addEventListener("click", () => {
    state.q = ""; state.category = "All"; els.search.value = ""; syncChips(); render();
  });
  // "/" focuses search
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== els.search && els.player.hidden) {
      e.preventDefault(); els.search.focus();
    }
  });

  // ---------- player ----------
  let current = null;
  function openGame(g) {
    current = g;
    els.title.textContent = g.title;
    els.frame.title = g.title;
    els.frame.src = g.path;
    els.player.hidden = false;
    document.body.style.overflow = "hidden";
    if (CONFIG.setTabTitle) document.title = g.title + " | " + baseTitle;
  }
  // keys, WASD and the mouse go to the game, not the page behind it
  els.frame.addEventListener("load", () => els.frame.focus());
  function closeGame() {
    exitFullscreen();
    els.player.hidden = true;
    els.frame.src = "about:blank";
    document.body.style.overflow = "";
    document.title = baseTitle;
    current = null;
  }
  function route() {
    const m = location.hash.match(/^#play=(.+)$/);
    const g = m && games.find((x) => x.id === decodeURIComponent(m[1]));
    if (g) openGame(g); else if (current) closeGame();
  }
  window.addEventListener("hashchange", route);
  els.back.addEventListener("click", () => { location.hash = ""; });
  els.brand.addEventListener("click", (e) => { e.preventDefault(); location.hash = ""; });
  els.reload.addEventListener("click", () => { if (current) els.frame.src = current.path; });

  // ---------- fullscreen ----------
  const nativeFS = () => document.fullscreenElement || document.webkitFullscreenElement;
  function enterFullscreen() {
    const el = els.stage;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      Promise.resolve(req.call(el)).catch(pseudoFS);
    } else pseudoFS();
  }
  function pseudoFS() {
    els.player.classList.add("pseudo-fs");
    // tiny exit button since the bar is hidden
    if (!$("pseudo-exit")) {
      const b = document.createElement("button");
      b.id = "pseudo-exit"; b.type = "button"; b.textContent = "Exit fullscreen";
      b.style.cssText = "position:fixed;top:8px;right:8px;z-index:200;padding:6px 10px;opacity:.75;border-radius:8px;border:0;cursor:pointer";
      b.onclick = exitFullscreen;
      document.body.appendChild(b);
    }
  }
  function exitFullscreen() {
    if (nativeFS()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    els.player.classList.remove("pseudo-fs");
    const b = $("pseudo-exit"); if (b) b.remove();
  }
  els.fs.addEventListener("click", () => {
    (nativeFS() || els.player.classList.contains("pseudo-fs")) ? exitFullscreen() : enterFullscreen();
    setTimeout(() => els.frame.focus(), 150);
  });
  document.addEventListener("fullscreenchange", () => els.frame.focus());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.player.classList.contains("pseudo-fs")) exitFullscreen();
  });
})();
