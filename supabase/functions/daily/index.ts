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
    await push(ev.couple_id, null, `${ev.emoji} Aujourd'hui : ${ev.title}`, years > 0 ? `Déjà ${years} an${years > 1 ? "s" : ""}` : "Une journée spéciale pour vous deux", "nous");
    await admin.from("events").update({ notified_on: today }).eq("id", ev.id); reminders++;
  }
  const { data: ls } = await admin.from("letters").select("id, couple_id, author, title").lte("open_at", new Date().toISOString()).eq("notified", false);
  for (const l of ls || []) {
    const { data: m } = await admin.from("members").select("display_name").eq("user_id", l.author).maybeSingle();
    await push(l.couple_id, l.author, `Une lettre de ${m?.display_name || "ton cœur"} peut être ouverte`, l.title, "lettres");
    await admin.from("letters").update({ notified: true }).eq("id", l.id); letters++;
  }
  // Le 1er du mois : le récap des souvenirs du mois précédent est prêt
  let recaps = 0;
  if (today.slice(8) === "01") {
    const d = new Date(today + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 1);
    const k = d.toISOString().slice(0, 7), from = k + "-01T00:00:00Z", to = today + "T00:00:00Z";
    const mois = d.toLocaleDateString("fr-FR", { month: "long", timeZone: "UTC" });
    const { data: mem } = await admin.from("memories").select("couple_id, path").gte("created_at", from).lt("created_at", to);
    const couples: Record<string, number> = {};
    (mem || []).forEach((m) => { if (!/\/t-[^/]+$/.test(m.path)) couples[m.couple_id] = (couples[m.couple_id] || 0) + 1; });
    for (const [c, n] of Object.entries(couples)) {
      const { data: gs } = await admin.from("game_state").select("data").eq("couple_id", c).eq("key", "recap-" + k).maybeSingle();
      if (gs?.data?.notified) continue;
      await push(c, null, `Le récap de ${mois} est prêt`, `${n} photo${n > 1 ? "s" : ""} à télécharger dans Souvenirs`, "souvenirs");
      await admin.from("game_state").upsert({ couple_id: c, key: "recap-" + k, data: { ...(gs?.data || {}), notified: true }, updated_at: new Date().toISOString() });
      recaps++;
    }
  }
  // Rendez-vous des défis : lundi (défi de la semaine), 1er du mois (escape du mois), épisodes spéciaux, anniversaires
  let defis = 0;
  const { data: subsAll } = await admin.from("push_subscriptions").select("couple_id");
  const couples = [...new Set((subsAll || []).map((x: { couple_id: string }) => x.couple_id))];
  const dow = new Date(today + "T12:00:00Z").getUTCDay();
  const SPECIAL: Record<string, string> = { "2026-12-20": "L'escape spécial de Noël est ouvert", "2027-02-07": "L'escape spécial de la Saint-Valentin est ouvert" };
  const { data: sets } = await admin.from("settings").select("couple_id, data");
  const together: Record<string, string> = {}; (sets || []).forEach((r: { couple_id: string; data: { together?: string } }) => { if (r.data?.together) together[r.couple_id] = r.data.together; });
  for (const c of couples) {
    const msgs: [string, string][] = [];
    if (dow === 1) msgs.push(["Nouveau défi de la semaine", "Une nouvelle mission à deux vous attend dans l'onglet Défis."]);
    if (today.slice(8) === "01") msgs.push(["Nouvel escape du mois", "Un nouvel escape game vient de s'ouvrir dans l'onglet Défis."]);
    if (SPECIAL[today]) msgs.push([SPECIAL[today], "Rendez-vous dans l'onglet Défis."]);
    if (together[c] && together[c].slice(5) === today.slice(5) && today > together[c]) msgs.push(["Joyeux anniversaire à vous deux", "Votre escape d'anniversaire est ouvert dans l'onglet Défis."]);
    for (const [t, b] of msgs) { await push(c, null, t, b, "defis"); defis++; }
  }
  return new Response(JSON.stringify({ ok: true, today, reminders, letters, recaps, defis }), { headers: { "Content-Type": "application/json" } });
});
