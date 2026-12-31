/* --------------------------------------------------------------------------
   Closet Orbit — Supabase Client Bootstrap (Phase 1)
   Reads public config from window.__CLOSET_ORBIT_CONFIG__ (generated from .env).
   Never accepts a service_role or secret key.
   Exposes window.closetOrbitSupabase (null when unconfigured).
   -------------------------------------------------------------------------- */
(function () {
  "use strict";

  function decodeJwtRole(token) {
    if (typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    try {
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      return payload && typeof payload.role === "string" ? payload.role : null;
    } catch (_err) {
      return null;
    }
  }

  function isSafePublicKey(key) {
    if (!key || typeof key !== "string") return false;
    if (/service_role/i.test(key)) return false;
    if (/^sb_secret_/i.test(key)) return false;
    const role = decodeJwtRole(key);
    if (role && role !== "anon") return false;
    return true;
  }

  const rawCfg = window.__CLOSET_ORBIT_CONFIG__ || {};
  const url = typeof rawCfg.SUPABASE_URL === "string" ? rawCfg.SUPABASE_URL.trim().replace(/\/+$/, "") : "";
  const anonKey = typeof rawCfg.SUPABASE_ANON_KEY === "string" ? rawCfg.SUPABASE_ANON_KEY.trim() : "";
  const turnstileSiteKey = typeof rawCfg.TURNSTILE_SITE_KEY === "string" ? rawCfg.TURNSTILE_SITE_KEY.trim() : "";

  window.closetOrbitConfig = Object.freeze({
    supabaseUrl: url,
    turnstileSiteKey,
    configured: Boolean(url && anonKey && isSafePublicKey(anonKey)),
  });

  if (!url || !anonKey) {
    window.closetOrbitSupabase = null;
    return;
  }

  if (!isSafePublicKey(anonKey)) {
    console.error("[Closet Orbit] Refusing to initialize Supabase: only the public anon key is allowed.");
    window.closetOrbitSupabase = null;
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("[Closet Orbit] Supabase client library failed to load.");
    window.closetOrbitSupabase = null;
    return;
  }

  window.closetOrbitSupabase = window.supabase.createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
})();
