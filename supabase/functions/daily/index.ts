// Appelée une fois par jour (GitHub Actions) : garde le projet éveillé,
// envoie les rappels des dates importantes et des lettres qui s'ouvrent.
// Idempotente : un rappel n'est envoyé qu'une fois.
import { createClient } from "npm:@supabase/supabase-js@2.119.1";
import webpush from "npm:web-push@3.6.7";

Deno.serve(async () => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const [{ data: pub }, { data: priv }] = await Promise.all([admin.rpc("get_app_config", { p_key: "vapid_public" }), admin.rpc("get_app_config", { p_key: "vapid_private" })]);
  webpush.setVapidDetails("mailto:nous-deux@example.com", pub, priv);
  const push = async (couple: string, exceptUser: string | null, title: string, body: string, view: string) => {
    let q = admin.from("push_subscriptions").select("*").eq("couple_id", couple);
    if (exceptUser) q = q.neq("user_id", exceptUser);
    const { data: subs } = await q;
    await Promise.all((subs || []).map(async (s) => {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, view, tag: view + title })); }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
    }));
  };
  const today = new Date().toISOString().slice(0, 10), md = today.slice(5);
  let reminders = 0, letters = 0;
  const { data: events } = await admin.from("events").select("*").or(`notified_on.is.null,notified_on.neq.${today}`);
  for (const ev of events || []) {
    const due = ev.yearly ? String(ev.day).slice(5) === md : String(ev.day) === today;
    if (!due) continue;
    const years = ev.yearly ? Number(today.slice(0, 4)) - Number(String(ev.day).slice(0, 4)) : 0;
    await push(ev.couple_id, null, `${ev.emoji} Aujourd'hui : ${ev.title}`, years > 0 ? `Déjà ${years} an${years > 1 ? "s" : ""} ♥` : "Une journée spéciale pour vous deux ♥", "nous");
    await admin.from("events").update({ notified_on: today }).eq("id", ev.id); reminders++;
  }
  const { data: ls } = await admin.from("letters").select("id, couple_id, author, title").lte("open_at", new Date().toISOString()).eq("notified", false);
  for (const l of ls || []) {
    const { data: m } = await admin.from("members").select("display_name").eq("user_id", l.author).maybeSingle();
    await push(l.couple_id, l.author, `✉️ Une lettre de ${m?.display_name || "ton cœur"} peut être ouverte`, l.title, "lettres");
    await admin.from("letters").update({ notified: true }).eq("id", l.id); letters++;
  }
  return new Response(JSON.stringify({ ok: true, today, reminders, letters }), { headers: { "Content-Type": "application/json" } });
});
