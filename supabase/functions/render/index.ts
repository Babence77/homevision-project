// DREAMR — "render" Edge Function (Supabase szerverén fut, Deno)
// ÁLLAPOT: az AI-látványterv az első kiadásban NINCS bekapcsolva (8. szakasz, I01 — későbbi kiadás).
// Amíg ki van kapcsolva, a függvény ne legyen telepítve, vagy a REPLICATE_API_TOKEN titok ne legyen megadva
// (különben bárki, akinek van fiókja, közvetlenül hívhatná). Lásd: docs/adatkezeles/bekapcsolas.md.
//
// Mit csinál: bejelentkezés-ellenőrzés → ATOMI keretfoglalás (napi/felhasználó és havi összes) → Replicate
// képgenerálás a 3D-nézet képéből → kép URL vissza. Sikertelen generálás visszaadja a foglalást.

import { createClient } from "npm:@supabase/supabase-js@2";

// S06: csak a DREAMR oldaláról hívható böngészőből (a többi eredet CORS-hibát kap)
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://babence77.github.io").split(",").map((s) => s.trim());
const corsFor = (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
};

const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 5);            // kép / felhasználó / nap
const MONTHLY_TOTAL = Number(Deno.env.get("AI_MONTHLY_TOTAL") ?? 300);      // kép / hónap összesen (költségplafon)
const MAX_IMAGE = 2_500_000;                                                // a data URL legnagyobb mérete (karakter)
const DEADLINE_MS = 90_000;                                                 // a teljes kérés időkorlátja

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  let reservedFor: string | null = null;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    // 1) Ki kéri? — a bejövő JWT-ből, a szerveren ellenőrizve (a kliens által küldött azonosítóban nem bízunk)
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return json({ error: "auth" }, 401);
    const supa = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await supa.auth.getUser();
    if (!user) return json({ error: "auth" }, 401);

    // 2) Bemenet ellenőrzése a foglalás ELŐTT (hibás kérés nem fogyaszt keretet)
    const body = await req.json().catch(() => null);
    const image = body?.image, prompt = body?.prompt;
    if (typeof image !== "string" || !/^data:image\/(jpeg|png);base64,/.test(image) || image.length > MAX_IMAGE) return json({ error: "input" }, 400);
    if (typeof prompt !== "string" || prompt.length > 2000) return json({ error: "input" }, 400);

    const token = Deno.env.get("REPLICATE_API_TOKEN");
    if (!token) return json({ error: "disabled" }, 503);   // kikapcsolt állapot: nincs kulcs, nincs költség

    // 3) Atomi foglalás — párhuzamos kattintással sem kerülhető meg
    const { data: used, error: rerr } = await admin.rpc("reserve_ai_render", { p_user: user.id, p_daily: DAILY_LIMIT, p_monthly_total: MONTHLY_TOTAL });
    if (rerr) return json({ error: "server" }, 500);
    if (used === -1) return json({ error: "limit", limit: DAILY_LIMIT }, 429);
    if (used === -2) return json({ error: "budget" }, 429);
    reservedFor = user.id;

    // 4) Replicate hívás időkorláttal; 429-nél legfeljebb 2 újrapróbálás
    const deadline = Date.now() + DEADLINE_MS;
    const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
    let pred: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-kontext-pro/predictions", {
        method: "POST", headers: { ...headers, Prefer: "wait=60" }, signal: AbortSignal.timeout(65_000),
        body: JSON.stringify({ input: { prompt, input_image: image, aspect_ratio: "match_input_image", output_format: "jpg", safety_tolerance: 2 } }),
      });
      pred = await r.json().catch(() => ({}));
      if (r.status !== 429 || Date.now() > deadline - 5000) break;
      await new Promise((res) => setTimeout(res, Math.min(((pred.retry_after ?? 2) + 1) * 1000, 5000)));
    }
    while (pred?.id && ["starting", "processing"].includes(pred.status) && Date.now() < deadline) {
      await new Promise((res) => setTimeout(res, 2000));
      pred = await fetch("https://api.replicate.com/v1/predictions/" + pred.id, { headers, signal: AbortSignal.timeout(10_000) }).then((r) => r.json()).catch(() => pred);
    }
    const url = Array.isArray(pred?.output) ? pred.output[0] : pred?.output;
    if (pred?.status !== "succeeded" || typeof url !== "string" || !url.startsWith("https://")) {
      // a szolgáltató hibájának részletei nem mennek ki a böngészőbe (csak a naplóba)
      console.error("render failed", pred?.status, pred?.error);
      await admin.rpc("release_ai_render", { p_user: user.id }); reservedFor = null;
      return json({ error: Date.now() >= deadline ? "timeout" : "render" }, 502);
    }
    return json({ url, remaining: Math.max(0, DAILY_LIMIT - used) });
  } catch (e) {
    console.error("render error", e);
    if (reservedFor) await admin.rpc("release_ai_render", { p_user: reservedFor }).catch(() => {});
    return json({ error: "server" }, 500);
  }
});
