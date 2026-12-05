// Financial Items To Reconcile (David 12/4/2026): "is there a way we could route those to a Financial Items
// to Reconcile area of the hud and just kind of let it hang there for a bit." Receipts the Ledger caught
// (texts first, back six months), shown whole. Nothing to rule yet; parsing comes later.
import { useEffect, useState } from 'react'
import { loadReceipts } from '../../lib/receipts'
import { stamp } from '../../lib/path'
import { S, INK, MUTED, PANEL_BORDER, LABEL } from './canon'

const SOURCE = { text: 'Text' }

const who = (it) => {
  if (it.name) return it.name
  const h = String(it.from || '')
  if (h.includes('@')) return h
  const d = h.replace(/\D/g, '')
  const ten = d.length === 11 && d[0] === '1' ? d.slice(1) : d
  return ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : h
}

export default function FinancialItems() {
  const [items, setItems] = useState(null)
  useEffect(() => { let on = true; loadReceipts().then(x => { if (on) setItems(x) }); return () => { on = false } }, [])

  if (!items) return <div style={S.page}><h1 style={S.h1}>Financial Items To Reconcile</h1><div style={{ fontSize: 14, color: MUTED, marginTop: 14 }}>Reading the receipts.</div></div>
  const shown = [...items].sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
        <h1 style={{ ...S.h1, flex: 1 }}>Financial Items To Reconcile</h1>
        <div style={{ fontSize: 12.5, color: MUTED }}>{items.length} {items.length === 1 ? 'Item' : 'Items'}</div>
      </div>
      {!shown.length && <div style={{ fontSize: 14, color: MUTED, marginTop: 18 }}>Nothing here yet.</div>}
      <div style={{ marginTop: 18, borderLeft: `1.5px solid ${PANEL_BORDER}`, marginLeft: 4 }}>
        {shown.map(it => (
          <div key={`${it.source}:${it.id}`} style={{ position: 'relative', padding: '10px 0 14px 20px' }}>
            <span style={{ position: 'absolute', left: -4.5, top: 17, width: 7, height: 7, borderRadius: 99, background: 'var(--hud-surface)', border: '1.5px solid rgba(234,241,248,0.55)' }} />
            <div style={{ fontSize: 12.5, color: MUTED }}>{it.at ? stamp(it.at) : ''} <span style={{ color: LABEL, marginLeft: 6 }}>{[SOURCE[it.source] || it.source, it.kind].filter(Boolean).join(' · ')}</span></div>
            <div style={{ fontSize: 15, fontWeight: 600, color: INK, marginTop: 3 }}>{who(it)}</div>
            <div style={{ fontSize: 15, lineHeight: 1.5, color: INK, marginTop: 3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{it.text}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
