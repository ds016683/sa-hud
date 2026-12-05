// Financial Items To Reconcile (David 12/4/2026): the receipts the Ledger has caught, hanging here whole
// until parsing comes. Written only by /api/receipts (project-files/receipts/items.json); this file only reads.
import { supabase } from './supabase'

const PATH = 'receipts/items.json'

export async function loadReceipts() {
  try {
    const { data, error } = await supabase.storage.from('project-files').createSignedUrl(PATH, 60)
    if (error || !data?.signedUrl) return []
    const res = await fetch(`${data.signedUrl}&cb=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return []
    const d = await res.json()
    return Array.isArray(d?.items) ? d.items : []
  } catch { return [] }
}
