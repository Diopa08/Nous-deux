// Prévient les administrateurs (notification push) quand un nouveau compte est créé.
// Appelée par l'app juste après une inscription, et rattrapée par la fonction quotidienne.
import { createClient } from "npm:@supabase/supabase-js@2.119.1";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: pending } = await admin.rpc("pending_signups");
    if (!pending?.length) return new Response(JSON.stringify({ alerted: 0 }), { headers: { ...cors, "Content-Type": "application/json" } });
    await admin.from("signup_seen").upsert(pending.map((p: { user_id: string }) => ({ user_id: p.user_id })));
    const { data: admins } = await admin.from("app_admins").select("user_id");
    const ids = (admins || []).map((a: { user_id: string }) => a.user_id);
    const { data: subs } = ids.length ? await admin.from("push_subscriptions").select("*").in("user_id", ids) : { data: [] };
    const { count } = await admin.from("signup_seen").select("*", { count: "exact", head: true });
    const [{ data: pub }, { data: priv }] = await Promise.all([admin.rpc("get_app_config", { p_key: "vapid_public" }), admin.rpc("get_app_config", { p_key: "vapid_private" })]);
    webpush.setVapidDetails("mailto:nous-deux@example.com", pub, priv);
    const n = pending.length;
    const payload = JSON.stringify({ title: n > 1 ? `${n} nouveaux utilisateurs` : "Nouvel utilisateur", body: `Quelqu'un vient de créer un compte sur « Nous deux ». ${count ?? ""} comptes au total.`, view: "style", tag: "signup" });
    await Promise.all((subs || []).map(async (s) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 }); }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
    }));
    return new Response(JSON.stringify({ alerted: n }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
