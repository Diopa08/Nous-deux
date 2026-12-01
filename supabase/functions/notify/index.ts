// Envoie une notification push au partenaire de l'utilisateur connecté.
import { createClient } from "npm:@supabase/supabase-js@2.119.1";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const KINDS: Record<string, string> = { call: "📞", note: "💌", ping: "❤️", chat: "💬", game: "🎮", book: "📖", letter: "✉️", mood: "🌤️", photo: "📷" };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const admin = createClient(url, service);
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return new Response("unauthorized", { status: 401, headers: cors });
    const { kind = "ping", text = "", tag = "" } = await req.json().catch(() => ({}));
    const k = KINDS[kind] ? kind : "ping";
    const { data: me } = await admin.from("members").select("couple_id, display_name").eq("user_id", user.id).maybeSingle();
    if (!me) return new Response("no couple", { status: 400, headers: cors });
    const { data: subs } = await admin.from("push_subscriptions").select("*").eq("couple_id", me.couple_id).neq("user_id", user.id);
    if (!subs?.length) return new Response(JSON.stringify({ sent: 0 }), { headers: { ...cors, "Content-Type": "application/json" } });
    const [{ data: pub }, { data: priv }] = await Promise.all([admin.rpc("get_app_config", { p_key: "vapid_public" }), admin.rpc("get_app_config", { p_key: "vapid_private" })]);
    webpush.setVapidDetails("mailto:nous-deux@example.com", pub, priv);
    const name = me.display_name || "Ton cœur";
    const titles: Record<string, string> = { call: `${name} t'appelle`, note: `Mot doux de ${name}`, ping: `${name} pense à toi`, chat: `${name}`, game: `${name} t'attend pour jouer`, book: `${name} a écrit dans votre livre`, letter: `${name} t'a écrit une lettre`, mood: `Humeur de ${name}`, photo: `${name} a ajouté un souvenir` };
    const views: Record<string, string> = { call: "appel", note: "mots", ping: "nous", chat: "appel", game: "jeux", book: "livre", letter: "lettres", mood: "nous", photo: "souvenirs" };
    const payload = JSON.stringify({ title: `${KINDS[k]} ${titles[k]}`, body: String(text).slice(0, 160), view: views[k], tag: tag || k, urgent: k === "call" });
    let sent = 0;
    await Promise.all(subs.map(async (s) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: k === "call" ? 60 : 86400, urgency: k === "call" ? "high" : "normal" }); sent++; }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
    }));
    return new Response(JSON.stringify({ sent }), { headers: { ...cors, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...cors, "Content-Type": "application/json" } });
  }
});
