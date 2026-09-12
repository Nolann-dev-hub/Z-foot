(() => {
  "use strict";

  // Ce module fournit uniquement un cache local partagé (window.ZFootSearch.findCached),
  // utilisé par script.js pour retrouver rapidement un logo/entité déjà vu.
  // La barre de recherche #global-search elle-même est gérée par script.js (bindSearchV20)
  // pour éviter d'avoir plusieurs systèmes de recherche actifs en même temps.

  const normalize = v => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const SEARCH_CACHE = "zfoot-search-universal-v3";
  const WEB_TTL = 7 * 24 * 60 * 60 * 1000;

  const memory = new Map();
  function readCache() {
    try { return JSON.parse(localStorage.getItem(SEARCH_CACHE) || "{}"); } catch (_) { return {}; }
  }

  function cacheGet(q) {
    const key = normalize(q), hit = memory.get(key);
    if (hit && Date.now() - hit.savedAt < WEB_TTL) return hit.items;
    const all = readCache(), row = all[key];
    if (row && Date.now() - row.savedAt < WEB_TTL) { memory.set(key, row); return row.items || []; }
    return [];
  }

  window.ZFootSearch = window.ZFootSearch || {};
  window.ZFootSearch.findCached = function (q, kind) {
    const items = cacheGet(q) || [];
    return items.find(x => !kind || x.kind === kind) || null;
  };
})();
