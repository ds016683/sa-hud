// The Data Lake's layout, live (David 12/11: "a place that mirrors the layout: a neighborhood, the houses,
// the rooms in the houses, the keys to the houses ... what's live in supabase at that moment").
// One read: David_Data_Lake's own public.lake_layout() (schemas as houses, tables as rooms, the roles
// holding USAGE as keys, lake.catalog for where each room came from). Nothing is stored on this side.
import { authorized } from './lumen-hud.mjs'

const LAKE = 'https://zcgyhhugfbmqefwmbath.supabase.co'

export default async function handler(req, res) {
  if (!(await authorized(req))) return res.status(401).json({ error: 'unauthorized' })
  const key = process.env.LAKE_SERVICE_KEY
  if (!key) return res.status(500).json({ error: 'LAKE_SERVICE_KEY is not set' })
  const r = await fetch(`${LAKE}/rest/v1/rpc/lake_layout`, {
    method: 'POST', cache: 'no-store',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: '{}',
  })
  if (!r.ok) return res.status(502).json({ error: `lake -> ${r.status}` })
  res.setHeader('Cache-Control', 'no-store')
  return res.status(200).json({ name: 'David_Data_Lake', ref: 'zcgyhhugfbmqefwmbath', ...(await r.json()) })
}
