import type { RequestHandler } from "express";

// The Pokémon data only changes when an import script runs (followed by a deploy), so public GET
// answers can be reused. The database sits far from the server (Neon in São Paulo, Render in
// Oregon), which makes every query a long round trip; this keeps repeat answers off that path.
//  - In memory: identical requests skip the database entirely while the server is up.
//  - Cache-Control: browsers keep answers for an hour and the Vercel CDN (which proxies /api)
//    for a day, so even a sleeping server is not woken up for pages someone already opened.
const MAX_ENTRIES = 2000;
const MAX_BODY = 2_000_000;
const stored = new Map<string, string>();

export const publicCache: RequestHandler = (req, res, next) => {
  // Only anonymous reads: anything signed (teams, account) or under /auth stays uncached.
  if (req.method !== "GET" || req.headers.authorization || /^\/(auth|teams)(\/|$)/.test(req.path)) return next();
  res.set("Cache-Control", "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  const key = req.originalUrl;
  const hit = stored.get(key);
  if (hit !== undefined) {
    // Refresh the entry's position so the least recently used answer is evicted first.
    stored.delete(key); stored.set(key, hit);
    res.type("application/json").set("X-Cache", "HIT").send(hit);
    return;
  }
  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    if (res.statusCode === 200) {
      const text = JSON.stringify(body);
      if (text.length <= MAX_BODY) {
        stored.set(key, text);
        if (stored.size > MAX_ENTRIES) stored.delete(stored.keys().next().value!);
      }
    } else {
      // Errors (a 404 for a typo, a failed query) must not be kept anywhere.
      res.set("Cache-Control", "no-store");
    }
    return json(body);
  };
  next();
};
