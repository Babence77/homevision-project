// DREAMR — „latvany” Edge Function: Látványterv saját fotóból (Supabase szerverén fut, Deno).
// ÁLLAPOT: tesztüzem MEGHÍVÓKÓDDAL. Amíg nincs telepítve, vagy nincs megadva a REPLICATE_API_TOKEN / LATVANY_INVITES titok,
// a funkció nem költ pénzt (a böngésző gombja sem jelenik meg meghívókód nélkül). Telepítés: docs/ai-latvany/bekapcsolas.md.
//
// Ugyanaz a menet, mint a próbakörben elfogadott beállításnál (2026-12-08, tag: ai-latvany-jo-2026-12-08):
//   1) render: fotó + elhelyezési vázlat + termékfotók → Nano Banana Pro (2K, PNG), UGYANAZZAL az utasítással (_shared/latvany-prompt.js)
//   2) locate: a bíráló (Gemini 3 Pro) termékenként megkeresi a bútort a kész képen (box_2d) — ebből a böngésző a szobavédelmet
//      (_shared/latvany-kep.js) és a számozott karikákat számolja.
// A két lépés külön kérés, mert együtt túllépnék a függvény időkorlátját. A locate díját a render előre lefoglalja, és egy aláírt
// „jegy” köti a kész képhez, így a locate önmagában nem hívható.
//
// Költségvédelem: ATOMI foglalás (napi kép/meghívókód és HAVI DOLLÁRPLAFON, alapból 50 $) — supabase-latvany-setup.sql.
// Adatvédelem: a fotó csak a generálás idejére kerül fel a Replicate-re, utána töröljük; a Replicate nem tanít a bemenettel.

import { createClient } from "npm:@supabase/supabase-js@2";
import { promptFor, cleanMark, itemCheckPrompt, pinsOf, STYLES, ROOMS_EN } from "../_shared/latvany-prompt.js";
import DESC from "../_shared/latvany-leirasok.json" with { type: "json" };

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "https://babence77.github.io").split(",").map((s) => s.trim());
const corsFor = (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-dreamr-invite",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};

const GEN = { id: "google/nano-banana-pro", cents: 15 };     // a próbakör nyertese (2K)
const JUDGE = { id: "google/gemini-3-pro", cents: 3 };       // termékenkénti bútorkereső
const DAILY = Number(Deno.env.get("LATVANY_DAILY") ?? 5);                          // kép / meghívókód / nap
const MONTHLY_CENTS = Math.round(Number(Deno.env.get("LATVANY_MONTHLY_USD") ?? 50) * 100);   // havi plafon (összesen)
const MAX_IMAGE = 4_000_000;                                                       // data URL legnagyobb mérete (karakter)
const ASPECTS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];
// termékfotó csak a katalógus boltjainak képszerveréről jöhet (a modell ezt tölti le)
const IMAGE_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(ikea\.com|jysk\.com|jysk\.hu|moemax\.hu|mobelix\.hu|kondela\.hu|bonami\.hu|bonami\.cz|cdn\.shopify\.com|jurobutor\.hu|rutinbutor\.hu|butorboltmiskolc\.hu)\//i;
const OUTPUT_HOST = /^https:\/\/replicate\.delivery\//;

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(s: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(Deno.env.get("LATVANY_SECRET") ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(s)));
}
// időzítésbiztos összehasonlítás (a meghívókódhoz és a jegyhez)
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const clip = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f<>`]/g, " ").slice(0, n).trim();
const num = (v: unknown, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) && x >= lo && x <= hi ? x : null; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// a böngészőből jövő bútorlista ellenőrzése — a leírást (desc) a szerver adja a katalógusazonosító alapján
function cleanItems(raw: unknown) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 6) return null;
  const items = raw.map((r: any, i: number) => {
    const w = num(r?.w, 1, 1000), d = num(r?.d, 1, 1000), h = r?.h == null ? null : num(r.h, 1, 400), qty = num(r?.qty, 1, 8);
    const slot = clip(r?.slot, 30), vid = clip(r?.vid, 80), image = String(r?.image ?? "");
    if (!w || !d || !qty || !/^[a-z0-9_-]+$/i.test(slot) || !IMAGE_HOSTS.test(image) || image.length > 500) return null;
    return { slot, vid, no: i + 1, name: clip(r?.name, 80), kind: clip(r?.kind, 30).toLowerCase(), qty: Math.round(qty), w, d, h,
      image, desc: (DESC as Record<string, string>)[vid] ?? "", color: clip(r?.color, 12) };
  });
  return items.every(Boolean) && new Set(items.map((x: any) => x.slot)).size === items.length ? items as any[] : null;
}

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const token = Deno.env.get("REPLICATE_API_TOKEN"), invites = (Deno.env.get("LATVANY_INVITES") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token || !invites.length || !Deno.env.get("LATVANY_SECRET")) return json({ error: "disabled" }, 503);   // kikapcsolt állapot: nincs költség
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const R = { Authorization: "Bearer " + token };
  const uploaded: string[] = [];
  let reserved: { code: string; cents: number; count: boolean } | null = null;

  async function predict(model: string, input: Record<string, unknown>, deadline: number) {
    let pred: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
        method: "POST", headers: { ...R, "Content-Type": "application/json", Prefer: "wait=55" }, signal: AbortSignal.timeout(60_000), body: JSON.stringify({ input }),
      });
      pred = await r.json().catch(() => ({}));
      if (r.status !== 429 || Date.now() > deadline - 5000) break;
      await sleep(Math.min(((pred.retry_after ?? 2) + 1) * 1000, 5000));
    }
    while (pred?.id && ["starting", "processing"].includes(pred.status) && Date.now() < deadline) {
      await sleep(2000);
      pred = await fetch("https://api.replicate.com/v1/predictions/" + pred.id, { headers: R, signal: AbortSignal.timeout(10_000) }).then((r) => r.json()).catch(() => pred);
    }
    if (pred?.status !== "succeeded") { console.error("predict failed", model, pred?.status, pred?.error); throw new Error(Date.now() >= deadline ? "timeout" : "render"); }
    return pred.output;
  }
  async function upload(dataUrl: string, name: string) {
    const m = dataUrl.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/); if (!m) throw new Error("input");
    const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
    const fd = new FormData(); fd.append("content", new Blob([bytes], { type: m[1] }), name);
    const f = await fetch("https://api.replicate.com/v1/files", { method: "POST", headers: R, body: fd }).then((r) => r.json());
    if (!f?.id || !f?.urls?.get) throw new Error("upload");
    uploaded.push(f.id); return f.urls.get as string;
  }

  try {
    const body = await req.json().catch(() => null);
    const code = String(req.headers.get("x-dreamr-invite") ?? body?.invite ?? "").trim();
    if (!code || !invites.some((c) => same(c, code))) return json({ error: "invite" }, 403);
    const codeHash = await sha256(code);

    // ---------- 0) a kész kép letöltése a böngészőnek (a szobavédelemhez képpontonként kell; a Replicate tárhelye nem ad CORS-t) ----------
    if (body?.action === "image") {
      const url = String(body?.url ?? ""); if (!OUTPUT_HOST.test(url)) return json({ error: "input" }, 400);
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok || !r.body) return json({ error: "gone" }, 410);
      return new Response(r.body, { headers: { ...cors, "Content-Type": r.headers.get("content-type") ?? "image/png", "Cache-Control": "no-store" } });
    }

    const cfg = body?.cfg ?? {}, items = cleanItems(body?.items);
    const room = String(cfg.room ?? ""), style = String(cfg.style ?? "");
    const len = num(cfg.len, 1, 30), wid = num(cfg.wid, 1, 30), hei = num(cfg.hei, 1.8, 6);
    if (!items || !(room in ROOMS_EN) || !(style in STYLES) || !len || !wid || !hei) return json({ error: "input" }, 400);
    const marks: Record<string, unknown> = {};
    for (const it of items) { const m = cleanMark(body?.marks?.[it.slot]); if (!m || !(m as any).pins || (m as any).pins.length !== it.qty) return json({ error: "pins", slot: it.slot }, 400); marks[it.slot] = m; }
    const c = { room, style, len, wid, hei, furnished: false, marks };

    // ---------- 2) locate: a bútorok megkeresése a kész képen (a render jegyével) ----------
    if (body?.action === "locate") {
      const url = String(body?.url ?? ""), exp = Number(body?.exp), sig = String(body?.ticket ?? "");
      if (!OUTPUT_HOST.test(url) || !(exp > Date.now()) || !same(sig, await hmac(`${codeHash}|${url}|${exp}|${items.length}`))) return json({ error: "ticket" }, 403);
      const deadline = Date.now() + 140_000;
      const found = await Promise.all(items.map(async (it) => {
        for (const opts of [{ thinking_level: "high" }, {}]) {   // a próbakör sorrendje: Gemini 3 Pro (alapos), majd egyszerűbben
          try {
            const out = await predict(JUDGE.id, { prompt: itemCheckPrompt(it, null, pinsOf(c, it)), images: [url, it.image], ...opts }, deadline);
            const txt = Array.isArray(out) ? out.join("") : String(out ?? ""), m = txt.match(/\{[\s\S]*\}/), v = JSON.parse(m ? m[0] : txt);
            return { slot: it.slot, found: v.found !== false, box_2d: Array.isArray(v.box_2d) ? v.box_2d.slice(0, 4).map(Number) : null, score: Number(v.score) || null, count: v.count == null ? null : Number(v.count) };
          } catch (_) { await sleep(3000); }
        }
        return { slot: it.slot, found: false, box_2d: null, score: null, count: null };
      }));
      return json({ found });
    }

    if (body?.action !== "render") return json({ error: "input" }, 400);
    const photo = body?.photo, guide = body?.guide, size = { w: num(body?.w, 64, 8192), h: num(body?.h, 64, 8192) };
    for (const d of [photo, guide]) if (typeof d !== "string" || !/^data:image\/(jpeg|png);base64,/.test(d) || d.length > MAX_IMAGE) return json({ error: "input" }, 400);
    if (!size.w || !size.h) return json({ error: "input" }, 400);

    // ---------- 1) render: atomi foglalás (a locate díjával együtt) → feltöltés → generálás ----------
    const cents = GEN.cents + JUDGE.cents * items.length;
    const { data: used, error: rerr } = await admin.rpc("reserve_latvany", { p_code: codeHash, p_cents: cents, p_daily: DAILY, p_monthly_cents: MONTHLY_CENTS });
    if (rerr) { console.error("reserve", rerr); return json({ error: "server" }, 500); }
    if (used === -1) return json({ error: "limit", limit: DAILY }, 429);
    if (used === -2) return json({ error: "budget" }, 429);
    reserved = { code: codeHash, cents, count: true };

    const deadline = Date.now() + 140_000;
    const [photoUrl, guideUrl] = [await upload(photo, "foto.jpg"), await upload(guide, "vazlat.jpg")];
    const want = size.w / size.h, aspect = ASPECTS.map((v) => { const [a, b] = v.split(":").map(Number); return { v, d: Math.abs(Math.log(a / b / want)) }; }).sort((x, y) => x.d - y.d)[0].v;
    const prompt = promptFor(c, items, true);
    const out = await predict(GEN.id, { prompt, image_input: [photoUrl, guideUrl, ...items.map((i) => i.image)], aspect_ratio: aspect, resolution: "2K", output_format: "png" }, deadline);
    const url = Array.isArray(out) ? out[0] : out;
    if (typeof url !== "string" || !OUTPUT_HOST.test(url)) throw new Error("render");
    reserved = null;   // sikeres: a foglalás marad (ez a költség)
    const exp = Date.now() + 30 * 60_000;
    return json({ url, exp, ticket: await hmac(`${codeHash}|${url}|${exp}|${items.length}`), remaining: Math.max(0, DAILY - (used as number)) });
  } catch (e) {
    console.error("latvany error", e);
    const msg = String((e as Error)?.message ?? "");
    return json({ error: ["timeout", "render", "input", "upload"].includes(msg) ? msg : "server" }, msg === "input" ? 400 : 502);
  } finally {
    if (reserved) await admin.rpc("release_latvany", { p_code: reserved.code, p_cents: reserved.cents }).then(() => {}, () => {});
    for (const id of uploaded) await fetch(`https://api.replicate.com/v1/files/${id}`, { method: "DELETE", headers: R }).catch(() => {});
  }
});
