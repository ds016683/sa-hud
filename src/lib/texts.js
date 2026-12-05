// Pulled Texts (David 12/4/2026): the texts the HUD Texts helper on his Mac pulled out of Messages
// (a number he does not know, or a solicitation), waiting on his green check or red X.
// The Mac writes review.json and status.json; this file is the only writer of rulings.json.
// A green check ('okay') marks the number okay, so its later texts are not pulled; a red X ('out')
// keeps it out. Nothing touches Messages (the quiet route, 12/4). See ~/.claude/hud-board/texts/texts_watch.py.
import { supabase } from './supabase'

const BUCKET = 'project-files'
const REVIEW = 'texts/review.json'
const RULINGS = 'texts/rulings.json'
const STATUS = 'texts/status.json'

async function readJson(path) {
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60)
    if (error || !data?.signedUrl) return null
    const res = await fetch(`${data.signedUrl}&cb=${Date.now()}`, { cache: 'no-store' })
    return res.ok ? await res.json() : null
  } catch { return null }
}
const rulingsOf = (d) => (d && typeof d.rulings === 'object' && d.rulings) ? d.rulings : {}

// { items, rulings, status }: everything the page shows.
export async function loadTexts() {
  const [r, g, s] = await Promise.all([readJson(REVIEW), readJson(RULINGS), readJson(STATUS)])
  return { items: Array.isArray(r?.items) ? r.items : [], rulings: rulingsOf(g), status: s || null }
}

// How many are waiting on his ruling (the count on the Loadout's button).
export async function textsWaiting() {
  const { items, rulings } = await loadTexts()
  return items.filter(i => !rulings[i.id]).length
}

// verdict: 'okay' | 'out'. Returns the rulings as saved.
export async function ruleText(id, verdict) {
  const rulings = { ...rulingsOf(await readJson(RULINGS)) }
  rulings[id] = { verdict, at: new Date().toISOString() }
  const { error } = await supabase.storage.from(BUCKET).upload(RULINGS, new Blob([JSON.stringify({ v: 1, rulings })], { type: 'application/json' }), { upsert: true, contentType: 'application/json' })
  if (error) throw new Error(error.message)
  return rulings
}
