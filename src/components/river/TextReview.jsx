// Pulled Texts (David 12/4/2026): "when the ledger sees a text from a number i don't recognize or
// any type of solicitation, it pulls the message, copies the details, creates a reconciliation list
// that goes to the right of these others. It should have the same list with a green check or red x.
// if a green check, that should tell the system to flag the number as okay for the moment and it
// should restore the text from the deleted texts."
// The quiet route (David 12/4/2026): nothing touches Messages or his screen. His iPhone's unknown-sender
// filter moves those texts out of his main list; the HUD Texts helper on his Mac copies them here whole.
// A green check marks the number okay (its later texts are not pulled); a red X keeps it out.
// To answer one, he texts back from his phone.
import { useCallback, useEffect, useState } from 'react'
import { Check, X as XIcon } from 'lucide-react'
import { loadTexts, ruleText } from '../../lib/texts'
import { stamp } from '../../lib/path'
import { S, INK, INK2, MUTED, PANEL_BORDER, PANEL_BG, LABEL, SUCCESS, RED, alpha } from './canon'

const LEDGER = { loadTexts, ruleText }
const VIEWS = [['open', 'To Clear'], ['okay', 'Okay'], ['out', 'Kept Out']]

const who = (it) => {
  if (it.name) return it.name
  const d = String(it.handle || '').replace(/\D/g, '')
  if (String(it.handle).includes('@')) return it.handle
  const ten = d.length === 11 && d[0] === '1' ? d.slice(1) : d
  return ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : it.handle
}

const where = (r) => {
  if (r?.verdict === 'okay') return { text: `Number Marked Okay ${stamp(r.at)}`, color: SUCCESS }
  if (r?.verdict === 'out') return { text: `Kept Out ${stamp(r.at)}`, color: INK2 }
  return null
}

const iconBtn = (color, off) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, borderRadius: 99,
  cursor: off ? 'default' : 'pointer', opacity: off ? 0.45 : 1, border: `1.5px solid ${alpha(color, 70)}`, background: alpha(color, 12), color,
})

export default function TextReview({ api = LEDGER }) {
  const [data, setData] = useState(null)
  const [view, setView] = useState('open')
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState(null)

  const load = useCallback(async () => { try { setData(await api.loadTexts()) } catch (e) { setErr(e.message) } }, [api])
  useEffect(() => { Promise.resolve().then(load) }, [load])
  useEffect(() => { const t = setInterval(load, 30_000); return () => clearInterval(t) }, [load])

  const rule = async (it, verdict) => {
    if (busy) return
    setBusy(it.id); setErr(null)
    try { const rulings = await api.ruleText(it.id, verdict); setData(d => ({ ...d, rulings })) }
    catch (e) { setErr(`Could not save that: ${e.message}`) } finally { setBusy(null) }
  }

  if (!data) return <div style={S.page}><h1 style={S.h1}>Pulled Texts</h1><div style={{ fontSize: 14, color: MUTED, marginTop: 14 }}>{err || 'Reading the pulled texts.'}</div></div>

  const verdictOf = (it) => data.rulings[it.id]?.verdict || 'open'
  const counts = { open: 0, okay: 0, out: 0 }
  for (const it of data.items) counts[verdictOf(it)] += 1
  const shown = data.items.filter(it => verdictOf(it) === view).sort((a, b) => String(b.at).localeCompare(String(a.at)))
  const st = data.status
  const blocked = st?.fda === false ? 'HUD Texts needs Full Disk Access on the Mac.' : null

  return (
    <div style={S.page}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
        <h1 style={{ ...S.h1, flex: 1 }}>Pulled Texts</h1>
        {st?.ran_at && <div style={{ fontSize: 12.5, color: MUTED }}>The Mac last read Messages {stamp(st.ran_at)}</div>}
      </div>
      {blocked && <div style={{ marginTop: 14, padding: '10px 14px', border: `1px solid ${alpha(RED, 45)}`, borderRadius: 10, fontSize: 14, color: INK }}>{blocked}</div>}
      {err && <div style={{ fontSize: 13.5, color: RED, marginTop: 14 }}>{err}</div>}

      <div role="tablist" style={{ display: 'inline-flex', gap: 4, padding: 4, border: `1px solid ${PANEL_BORDER}`, borderRadius: 10, background: PANEL_BG, margin: '20px 0 6px' }}>
        {VIEWS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)} style={{ fontSize: 14, fontWeight: 600, padding: '7px 14px', borderRadius: 7, cursor: 'pointer', border: `1px solid ${view === id ? PANEL_BORDER : 'transparent'}`, background: view === id ? 'rgba(255,255,255,0.07)' : 'transparent', color: view === id ? INK : INK2 }}>
            {label} <span style={{ color: MUTED, fontWeight: 500, marginLeft: 4 }}>{counts[id]}</span>
          </button>
        ))}
      </div>

      {!shown.length && <div style={{ fontSize: 14, color: MUTED, marginTop: 18 }}>{view === 'open' ? 'Nothing to clear.' : view === 'okay' ? 'Nothing marked okay yet.' : 'Nothing kept out yet.'}</div>}

      <div style={{ marginTop: 12, borderLeft: `1.5px solid ${PANEL_BORDER}`, marginLeft: 4 }}>
        {shown.map(it => {
          const v = data.rulings[it.id]?.verdict
          const w = where(data.rulings[it.id])
          return (
            <div key={it.id} style={{ position: 'relative', padding: '10px 0 14px 20px' }}>
              <span style={{ position: 'absolute', left: -4.5, top: 17, width: 7, height: 7, borderRadius: 99, background: v === 'okay' ? SUCCESS : 'var(--hud-surface)', border: `1.5px solid ${v === 'okay' ? SUCCESS : v === 'out' ? RED : 'rgba(234,241,248,0.55)'}` }} />
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ fontSize: 12.5, color: MUTED }}>{stamp(it.at)} <span style={{ color: LABEL, marginLeft: 6 }}>{it.reason}{it.kind ? ` · ${it.kind}` : ''}</span></div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: INK, marginTop: 3 }}>{who(it)}</div>
                  <div style={{ fontSize: 15, lineHeight: 1.5, color: INK, marginTop: 3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{it.text}</div>
                  {w && <div style={{ fontSize: 12.5, lineHeight: 1.45, color: w.color, marginTop: 5 }}>{w.text}</div>}
                </div>
                {v !== 'okay' && (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={() => rule(it, 'okay')} disabled={busy === it.id} aria-label="Okay: mark this number okay" title="Okay: mark this number okay" style={iconBtn(SUCCESS, busy === it.id)}><Check size={18} strokeWidth={2.5} /></button>
                    {v !== 'out' && <button onClick={() => rule(it, 'out')} disabled={busy === it.id} aria-label="Keep it out" title="Keep it out" style={iconBtn(RED, busy === it.id)}><XIcon size={18} strokeWidth={2.5} /></button>}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
