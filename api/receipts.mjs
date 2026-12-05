// The receipts endpoint (David 12/4/2026): a receipt that reaches the Ledger lands here, in
// project-files/receipts/items.json, the Financial Items To Reconcile list in the HUD. It hangs
// there whole for now; parsing comes later. Texts are the first source; others can post here too.
//   POST /api/receipts   Authorization: Bearer <CRON_SECRET>
//     { items: [{ id, source, at, from, name, text, kind }] }    source: 'text' (the HUD Texts helper on his Mac)
//   -> { added, total }
// One writer: only this endpoint writes items.json. An item already there (same source and id) is skipped.
import { readJson, writeJson } from './_canvass.mjs'

export const config = { maxDuration: 60 }

const PATH = 'receipts/items.json'
const KEEP = 5000
const str = (v, max) => String(v ?? '').slice(0, max)

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST' })
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!process.env.CRON_SECRET || token !== process.env.CRON_SECRET) return res.status(401).json({ error: 'unauthorized' })
  const incoming = Array.isArray(req.body?.items) ? req.body.items.filter(i => i && i.id && i.source).slice(0, 500) : []
  try {
    const doc = await readJson(PATH, { v: 1, items: [] })
    const items = Array.isArray(doc.items) ? doc.items : []
    const have = new Set(items.map(i => `${i.source}:${i.id}`))
    let added = 0
    for (const i of incoming) {
      const key = `${i.source}:${i.id}`
      if (have.has(key)) continue
      have.add(key)
      added += 1
      items.push({ id: str(i.id, 120), source: str(i.source, 20), at: i.at ? str(i.at, 40) : null, from: str(i.from, 200), name: str(i.name, 120), text: str(i.text, 4000), kind: str(i.kind, 40), received_at: new Date().toISOString() })
    }
    if (added) {
      items.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')))
      await writeJson(PATH, { v: 1, items: items.slice(-KEEP) })
    }
    return res.status(200).json({ added, total: Math.min(items.length, KEEP) })
  } catch (e) {
    return res.status(500).json({ error: str(e.message || e, 200) })
  }
}
