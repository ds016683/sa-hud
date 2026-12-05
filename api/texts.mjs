// Lumen's read of David's incoming texts (David 12/4/2026; Lumen Production gate 32, Spam Calls gate 1).
//   POST /api/texts   Authorization: Bearer <CRON_SECRET>   { messages: [{ id, text, from_known, name, short_code }] }
//   -> { verdicts: [{ id, solicitation, code, receipt, kind }] }
//
// Called by the HUD Texts helper on his Mac (~/.claude/hud-board/texts/texts_watch.py) only when
// new texts came in from one person. Nothing is stored here: the Mac writes the Ledger files.
//   solicitation  selling, asking for money or votes, a promotion, a scam, a cold pitch
//   code          a one-time code or sign-in alert: the Mac leaves these alone so sign-ins keep working
//   receipt       money moved (a purchase, payment, charge, refund, transfer): the Mac sends it to /api/receipts
//   kind          a two or three word label in Title Case for the Pulled Texts list
import { parseJson } from './_trail.mjs'
import { MODEL } from './_lumen-brain.mjs'

export const config = { maxDuration: 120 }

const prompt = (msgs) => `You sort the text messages that arrived on David Smith's phone. For each one decide:
- solicitation: true when it sells, promotes, fundraises, asks for a vote or a donation, pitches cold, or is a scam or phishing attempt. A real person writing to him about a real matter is false, even from a business he deals with (an appointment, a delivery, a bill he owes, a reply to him).
- code: true only when the text carries a one-time passcode, verification code or sign-in alert.
- receipt: true when the text is a receipt or a confirmation that money moved: a purchase or order, a payment made or received, a charge on a card, a refund, a transfer or deposit. A promotion, an offer, or a reminder that something is due is false.
- kind: two or three words in Title Case naming what it is (for example Marketing, Political Fundraising, Scam, Delivery Notice, Appointment Reminder, Verification Code, Purchase Receipt, Payment Confirmation, Card Charge, Refund, Personal, Work).

from_known says whether the number is in his contacts or someone he has written to. short_code says the sender is a five or six digit business number.

Reply with JSON only: {"verdicts":[{"id":"<the id as given>","solicitation":false,"code":false,"receipt":false,"kind":"..."}]}, one entry per message, in the same order.

Messages:
${JSON.stringify(msgs.map(m => ({ id: m.id, from_known: !!m.from_known, name: m.name || '', short_code: !!m.short_code, text: String(m.text || '').slice(0, 1500) })))}`

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST' })
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return res.status(401).json({ error: 'unauthorized' })
  const msgs = Array.isArray(req.body?.messages) ? req.body.messages.filter(m => m && m.id).slice(0, 60) : []
  if (!msgs.length) return res.status(200).json({ verdicts: [] })
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL(), max_tokens: 8000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: prompt(msgs) }] }),
    })
    if (!r.ok) return res.status(502).json({ error: `anthropic -> ${r.status}: ${(await r.text()).slice(0, 200)}` })
    const body = await r.json()
    if (body.stop_reason === 'refusal') return res.status(200).json({ verdicts: [], note: 'refused' })
    const text = (body.content || []).filter(c => c.type === 'text').map(c => c.text).join('')
    const out = parseJson(text)
    const ids = new Set(msgs.map(m => String(m.id)))
    const verdicts = (Array.isArray(out.verdicts) ? out.verdicts : []).filter(v => ids.has(String(v.id)))
      .map(v => ({ id: String(v.id), solicitation: v.solicitation === true, code: v.code === true, receipt: v.receipt === true, kind: String(v.kind || '').slice(0, 40) }))
    return res.status(200).json({ verdicts })
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e).slice(0, 200) })
  }
}
