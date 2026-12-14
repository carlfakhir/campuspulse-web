// Sends one noon reminder a day to each phone in the reminder group and logs each send.
import { buildPushPayload } from '@block65/webcrypto-web-push';

const ELIGIBLE = /^(B\d{2}|TEST[A-Z0-9]*)$/;   // reminder group, plus the team's test phones (any code starting with TEST)
const MESSAGE = { title: 'CampusPulse', body: 'Free for a bit? See what is happening near you.' };

// Midnight in Atlanta on the day that contains ms.
function etDayStart(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(ms).map(x => [x.type, x.value]));
  const sinceMidnight = ((+p.hour * 60 + +p.minute) * 60 + +p.second) * 1000 + (ms % 1000);
  return ms - sinceMidnight;
}

export async function sendReminders(env, now = Date.now()) {
  const dayStart = etDayStart(now);
  // Phones that subscribed today start tomorrow. The participant code comes from the phone's latest coded log row.
  const { results } = await env.DB.prepare(`SELECT s.endpoint, s.device, s.p256dh, s.auth,
      (SELECT l.tester FROM logs l WHERE l.device = s.device AND l.tester IS NOT NULL ORDER BY l.ts DESC, l.id DESC LIMIT 1) AS tester
    FROM push_subscriptions s WHERE s.created < ?1 ORDER BY s.created`)
    .bind(dayStart).all();
  const vapid = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  let sent = 0;
  for (const s of results) {
    if (!ELIGIBLE.test(s.tester || '')) continue;
    const already = await env.DB.prepare(`SELECT 1 FROM logs WHERE type='notify' AND device=?1 AND ts>=?2 LIMIT 1`).bind(s.device, dayStart).first();
    if (already) continue;
    const n = crypto.randomUUID();
    try {
      const payload = await buildPushPayload({ data: { ...MESSAGE, url: '/?n=' + n, n }, options: { ttl: 4 * 3600, urgency: 'normal' } },
        { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } }, vapid);
      const r = await fetch(s.endpoint, payload);
      if (!r.ok) continue;
      await env.DB.prepare(`INSERT INTO logs (ts,device,tester,session,type,event_id,meta) VALUES (?,?,?,NULL,'notify',NULL,?)`)
        .bind(Date.now(), s.device, s.tester, JSON.stringify({ n })).run();
      sent++;
    } catch {}
  }
  return { sent };
}

export default {
  async scheduled(_evt, env, ctx) {
    ctx.waitUntil(sendReminders(env));
  },
};
