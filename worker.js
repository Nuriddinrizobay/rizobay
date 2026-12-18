// Rizo Bay — ilovadan kelgan buyurtmani darhol Telegram botga yuboradi.
// Cloudflare Workers'da ishlaydi. BOT_TOKEN — maxfiy o'zgaruvchi (Settings → Variables and Secrets).
const OWNER = "7642006608";
const HELP = "1 qabul qilindi, 2 yuklanmoqda, 3 yo'lga chiqdi, 4 yetib keldi, 5 yetkazildi, 6 mahsulot qolmagan, 7 naqd to'lov tasdiqlandi, 8 pul o'tkazish tasdiqlandi";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "*" };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const str = (v, max = 300) => (v == null ? "" : String(v)).trim().slice(0, max);
const num = (v) => { const n = Math.round(Number(String(v ?? "").replace(/[^\d.]/g, ""))); return Number.isFinite(n) ? n : 0; };
const fmt = (n) => n.toLocaleString("en-US").replace(/,/g, " ");

async function tg(env, chat_id, text) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
  });
  return r.ok;
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (req.method !== "POST") return new Response("Rizo Bay buyurtma xizmati ishlayapti", { headers: CORS });
    let d = {};
    try { d = Object.fromEntries(await req.formData()); } catch { return new Response("bad", { status: 400, headers: CORS }); }

    const uid = str(d.uid, 20).replace(/[^\d-]/g, "");
    const name = str(d.name, 80) || str(d.tgname, 80) || "Mijoz";
    const who = uid ? `<a href="tg://user?id=${uid}">${esc(name)}</a>` : esc(name);
    const user = str(d.username, 40).replace(/[^\w]/g, "");
    const oid = str(d.oid, 20).replace(/\D/g, "");

    // Mijoz ilovada "Ha, oldim" yoki "Muammo bor" ni bosdi
    if (str(d.kind, 20) === "feedback") {
      const ok = str(d.ans, 10) === "ok";
      const note = str(d.note, 400);
      await tg(env, OWNER,
        (ok ? "✅ <b>Mijoz buyurtmani oldi</b>" : "⚠️ <b>Mijozda muammo bor!</b>") + (oid ? ` №${oid}` : "") + "\n\n" +
        `👤 ${who}\n` + (note ? `📝 ${esc(note)}\n` : "") +
        (uid ? `🆔 Mijoz ID: ${uid}\n\n↩️ <i>Mijozga holat yuborish: shu xabarga javob qilib yozing — ${HELP}</i>` : ""));
      return new Response("ok", { headers: CORS });
    }

    // Yangi buyurtma
    let items = [];
    try { items = JSON.parse(str(d.items, 6000) || "[]"); } catch {}
    if (!Array.isArray(items)) items = [];
    items = items.slice(0, 20).map((i) => ({ n: str(i?.n, 60), kg: num(i?.kg), price: num(i?.price) })).filter((i) => i.n && i.kg > 0);
    const phone = str(d.phone, 40);
    if (!items.length || (phone.match(/\d/g) || []).length < 9) return new Response("bad-order", { status: 400, headers: CORS });

    const pay = str(d.pay, 10) === "per" ? "Pul o'tkazish" : "Naqd pul";
    const naqd = num(d.naqd), per = num(d.per);
    const lines = items.map((i) => `• ${esc(i.n)} — ${fmt(i.kg)} kg × ${fmt(i.price)} = <b>${fmt(i.kg * i.price)} so'm</b>`).join("\n");

    const ownerText =
      `🆕 <b>YANGI BUYURTMA (ilovadan)</b>${oid ? ` №${oid}` : ""}\n\n${lines}\n\n` +
      `💵 Jami naqd: <b>${fmt(naqd)} so'm</b>\n💳 Jami pul o'tkazish: <b>${fmt(per)} so'm</b>\n💰 Tanlagan to'lov: <b>${pay}</b>\n\n` +
      `👤 ${who}${user ? ` (@${user})` : ""}\n📞 ${esc(phone)}\n📍 ${esc(str(d.address, 300) || "Manzil yozilmagan")}\n` +
      (uid ? `🆔 Mijoz ID: ${uid}\n\n↩️ <i>Mijozga holat yuborish: shu xabarga javob qilib yozing — ${HELP}</i>` : "⚠️ Mijoz Telegram'dan tashqarida buyurtma berdi — telefon orqali bog'laning.");

    const sent = await tg(env, OWNER, ownerText);
    if (uid) {
      const total = pay === "Naqd pul" ? naqd : per;
      await tg(env, uid,
        `✅ <b>Buyurtmangiz qabul qilindi!</b>${oid ? ` №${oid}` : ""}\n\n${lines}\n\n💰 ${pay}: <b>${fmt(total)} so'm</b>\n\n` +
        `Tez orada siz bilan bog'lanamiz. Rahmat!\nBuyurtma holatini ilovadagi «Buyurtmalar» bo'limida kuzatib boring.\n📞 +998 77 235 72 71\n🕗 Ish vaqti: 08:00 dan 16:30 gacha`);
    }
    return new Response(sent ? "ok" : "telegram-error", { status: sent ? 200 : 502, headers: CORS });
  },
};
