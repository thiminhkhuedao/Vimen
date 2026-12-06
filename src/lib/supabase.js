// src/lib/supabase.js — mobile, using Clerk for auth
import { createClient } from "@supabase/supabase-js";

const supabaseUrl     = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "[Vimen] Missing Supabase env vars.\n" +
    "Copy .env.example → .env and fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY"
  );
}

let clerkGetToken = null;

export function setClerkTokenGetter(fn) {
  clerkGetToken = fn;
}

// ── Erreur « JWT not yet valid » ─────────────────────────────────────────────
// Un jeton Clerk neuf porte une heure de début de validité (nbf / iat). Si l'horloge de Supabase retarde de
// quelques secondes sur l'heure de ce jeton, Supabase le refuse. On mesure donc l'heure de Supabase (en-tête
// « Date » d'une requête légère, une seule fois) et, si le jeton est « trop neuf », on attend avant de l'utiliser.
// Les jetons déjà en cache (début de validité passé) ne provoquent aucune attente.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Décodage du contenu d'un jeton JWT (sans dépendance : atob n'existe pas partout en React Native)
function decodeJwtPayload(token) {
  try {
    let b64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    b64 += "=".repeat((4 - (b64.length % 4)) % 4);
    let bits = "";
    for (const ch of b64) {
      if (ch === "=") break;
      bits += B64.indexOf(ch).toString(2).padStart(6, "0");
    }
    let text = "";
    for (let i = 0; i + 8 <= bits.length; i += 8) text += String.fromCharCode(parseInt(bits.slice(i, i + 8), 2));
    return JSON.parse(decodeURIComponent(escape(text)));
  } catch {
    return null;
  }
}

let serverOffsetMs = null; // heure de Supabase − heure du téléphone, en millisecondes

// Mesure l'heure réelle du serveur. Précautions : réponse jamais mise en cache (en-tête et paramètre uniques),
// et on ajoute l'en-tête « Age » s'il existe (une réponse gardée en cache par un relais aurait une date trop ancienne).
async function syncServerClock() {
  if (serverOffsetMs !== null) return;
  try {
    const t0 = Date.now();
    const res = await fetch(`${supabaseUrl}/auth/v1/health?t=${t0}`, {
      method: "GET",
      cache: "no-store",
      headers: { apikey: supabaseAnonKey, "Cache-Control": "no-cache" },
    });
    const t1 = Date.now();
    const serverDate = res.headers.get("date");
    const ageSec = Number(res.headers.get("age")) || 0;
    if (serverDate) {
      const offset = new Date(serverDate).getTime() + ageSec * 1000 - (t0 + t1) / 2;
      if (__DEV__) console.log(`[supabase] mesure d'horloge : Date=${serverDate} Age=${ageSec}s → écart ${Math.round(offset / 1000)} s`);
      // Un écart de plus de 2 minutes n'est pas un simple décalage d'horloge : on ignore cette mesure.
      if (Math.abs(offset) <= 120000) serverOffsetMs = offset;
    }
  } catch {
    // pas de réseau pour l'instant : on réessaiera à la prochaine requête
  }
}

async function waitUntilTokenIsValid(token) {
  const claims = decodeJwtPayload(token);
  const startsAt = Math.max(claims?.nbf ?? 0, claims?.iat ?? 0); // secondes : le plus tardif des deux
  if (!startsAt) return;
  await syncServerClock();
  if (serverOffsetMs === null) return;
  const serverNowSec = (Date.now() + serverOffsetMs) / 1000;
  const waitSec = startsAt - serverNowSec + 3; // +3 s de marge (l'en-tête Date n'a qu'une seconde de précision)
  if (__DEV__) console.log(`[supabase] jeton valable à partir de ${Math.round(startsAt - serverNowSec)} s (attente : ${Math.max(0, Math.round(waitSec))} s)`);
  if (waitSec > 0) await sleep(Math.min(waitSec, 15) * 1000);
}

// Jeton Clerk prêt à l'emploi (on attend qu'il soit valable si besoin)
async function getUsableToken() {
  if (!clerkGetToken) return null;
  const token = await clerkGetToken();
  if (token) await waitUntilTokenIsValid(token);
  return token;
}

// Toutes les requêtes vers Supabase (base, fonctions, stockage) passent par ici : si Supabase répond
// « JWT not yet valid », on affiche le détail du jeton en développement, on attend un peu, puis on renvoie
// la requête avec un jeton redemandé. Le refus a lieu avant toute exécution : aucun risque de doublon.
async function fetchWithJwtRetry(input, init) {
  let res = await fetch(input, init);
  for (let attempt = 1; attempt <= 2 && res.status === 401; attempt++) {
    const body = await res.clone().text().catch(() => "");
    if (!/JWT not yet valid/i.test(body)) break;

    if (__DEV__) {
      const auth = new Headers(init?.headers).get("Authorization") || "";
      const claims = decodeJwtPayload(auth.replace(/^Bearer\s+/i, ""));
      const serverNowSec = (Date.now() + (serverOffsetMs ?? 0)) / 1000;
      const rel = (v) => (v == null ? "—" : `${Math.round(v - serverNowSec)} s`);
      console.warn(`[supabase] « JWT not yet valid » (essai ${attempt}) — iat: ${rel(claims?.iat)}, nbf: ${rel(claims?.nbf)}, exp: ${rel(claims?.exp)} par rapport à l'heure estimée de Supabase`);
    }

    await sleep(2000 * attempt);
    let token = null;
    try { token = await getUsableToken(); } catch { /* on renvoie quand même avec le jeton d'origine */ }
    const headers = new Headers(init?.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    res = await fetch(input, { ...init, headers });
  }
  return res;
}

export const supabase = createClient(supabaseUrl ?? "", supabaseAnonKey ?? "", {
  global: { fetch: fetchWithJwtRetry },
  accessToken: async () => {
    try {
      return await getUsableToken();
    } catch (err) {
      console.error("[supabase] failed to get Clerk token:", err);
      return null;
    }
  },
});