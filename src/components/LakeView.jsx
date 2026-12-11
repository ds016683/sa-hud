// The Data Lake, drawn as a neighborhood (David 12/11): the lake is the neighborhood, a schema is a
// house, a table is a room (a lit window), and the roles that can open a house are its keys.
// Read live from api/lake on open, on window focus and every minute, so a pull shows up on its own.
import { useCallback, useEffect, useState } from 'react'
import { KeyRound, RefreshCw, X, ExternalLink } from 'lucide-react'
import { supabase } from '../lib/supabase'

const LIVE = 'var(--hud-accent)'
const SYNTH = 'var(--hud-purple)'
const INK = 'var(--hud-ink)', INK2 = 'var(--hud-ink-2)', INK3 = 'var(--hud-ink-3)', LINE = 'var(--hud-border)'
const tc = (s) => String(s || '').replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase())
const num = (n) => Number(n || 0).toLocaleString()
const size = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round((b || 0) / 1e3))} KB`)
const when = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const toneOf = (room) => (room.catalog?.kind === 'synthetic' ? SYNTH : LIVE)

const W = 200, H = 210, COLS = 4, MAXWIN = 12

function House({ house, on, pick, pickRoom, selRoom }) {
  const rooms = house.rooms || []
  const shown = rooms.slice(0, MAXWIN)
  return (
    <div className={`lake-house${on ? ' on' : ''}`} onClick={() => pick(house.name)} role="button" tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && pick(house.name)}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden>
        <path d={`M14 78 L${W / 2} 14 L${W - 14} 78`} fill="none" stroke={on ? LIVE : INK2} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <rect x="28" y="78" width={W - 56} height={H - 90} rx="3" fill="var(--hud-fill)" stroke={on ? LIVE : INK2} strokeWidth="2" />
        {shown.map((r, i) => {
          const x = 40 + (i % COLS) * 31, y = 90 + Math.floor(i / COLS) * 30
          const lit = selRoom === r.name && on
          return (
            <rect key={r.name} x={x} y={y} width="22" height="22" rx="2" fill={toneOf(r)} opacity={lit ? 1 : 0.78}
              stroke={lit ? INK : 'none'} strokeWidth="2" className="lake-win"
              onClick={(e) => { e.stopPropagation(); pickRoom(house.name, r.name) }}>
              <title>{tc(r.name)}</title>
            </rect>
          )
        })}
        {rooms.length > MAXWIN && <text x={W - 36} y={H - 20} textAnchor="end" fontSize="13" fill={INK2}>+{rooms.length - MAXWIN}</text>}
        <line x1="6" y1={H - 11} x2={W - 6} y2={H - 11} stroke={LINE} strokeWidth="2" />
      </svg>
      <div className="lake-name">{tc(house.name)}</div>
      <div className="lake-keys">
        <KeyRound size={14} />
        <span>{(house.key_holders || []).length ? house.key_holders.map(tc).join(', ') : 'Owner Only'}</span>
      </div>
    </div>
  )
}

function Lot() {
  return (
    <div className="lake-house lot">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden>
        <path d={`M14 78 L${W / 2} 14 L${W - 14} 78`} fill="none" stroke={INK3} strokeWidth="2" strokeDasharray="6 7" strokeLinecap="round" />
        <rect x="28" y="78" width={W - 56} height={H - 90} rx="3" fill="none" stroke={INK3} strokeWidth="2" strokeDasharray="6 7" />
        <line x1="6" y1={H - 11} x2={W - 6} y2={H - 11} stroke={LINE} strokeWidth="2" />
      </svg>
    </div>
  )
}

function Row({ k, children }) {
  return <div className="lake-row"><span className="k">{k}</span><span className="v">{children}</span></div>
}

function Panel({ house, room, pickRoom, close }) {
  const c = room?.catalog
  return (
    <aside className="lake-panel">
      <button className="lake-x" onClick={close} aria-label="Close"><X size={18} /></button>
      <h2>{tc(room ? (c?.title || room.name) : house.name)}</h2>
      {!room && (
        <>
          {house.about && <p className="lake-about">{house.about}</p>}
          <Row k="Keys">{(house.key_holders || []).length ? house.key_holders.map(tc).join(', ') : 'Owner Only'}</Row>
          <div className="lake-rooms">
            {(house.rooms || []).map((r) => (
              <button key={r.name} onClick={() => pickRoom(house.name, r.name)}>
                <i style={{ background: toneOf(r) }} />
                <span className="n">{tc(r.catalog?.title || r.name)}</span>
                <span className="m">{num(r.rows)} Rows</span>
              </button>
            ))}
          </div>
        </>
      )}
      {room && (
        <>
          <button className="lake-back" onClick={() => pickRoom(house.name, null)}>{tc(house.name)}</button>
          <Row k="Table"><code>{house.name}.{room.name}</code></Row>
          <Row k="Data">{c?.kind === 'synthetic' ? 'Synthetic' : c ? 'Live' : 'Not In The Catalog'}</Row>
          <Row k="Rows">{num(room.rows)}</Row>
          <Row k="Size">{size(room.bytes)}</Row>
          {c?.source && <Row k="Source">{c.source_url ? <a href={c.source_url} target="_blank" rel="noreferrer">{c.source} <ExternalLink size={13} /></a> : c.source}</Row>}
          {c?.pulled_at && <Row k="Pulled">{when(c.pulled_at)}{c.pulled_by ? ` · ${c.pulled_by}` : ''}</Row>}
          {(c?.notes || room.about) && <p className="lake-about">{c?.notes || room.about}</p>}
          <div className="lake-cols">
            {(room.columns || []).map((col) => <div key={col.name}><span>{col.name}</span><em>{col.type}</em></div>)}
          </div>
        </>
      )}
    </aside>
  )
}

export default function LakeView() {
  const [lake, setLake] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [sel, setSel] = useState({ house: null, room: null })

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const r = await fetch('/api/lake', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token || ''}` } })
      if (!r.ok) throw new Error(`The lake did not answer (${r.status})`)
      setLake(await r.json()); setErr(null)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    window.addEventListener('focus', load)
    return () => { clearInterval(t); window.removeEventListener('focus', load) }
  }, [load])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setSel((s) => (s.room ? { ...s, room: null } : { house: null, room: null }))
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const houses = lake?.houses || []
  const house = houses.find((h) => h.name === sel.house) || null
  const room = house?.rooms?.find((r) => r.name === sel.room) || null
  const rooms = houses.reduce((n, h) => n + (h.rooms?.length || 0), 0)
  const lots = Math.max(0, 4 - houses.length)

  return (
    <div className="lake">
      <div className="lake-bar">
        <span className="nm">{lake?.name || 'David_Data_Lake'}</span>
        {lake && <span>{houses.length} {houses.length === 1 ? 'House' : 'Houses'}</span>}
        {lake && <span>{rooms} {rooms === 1 ? 'Room' : 'Rooms'}</span>}
        {lake && <span>{size(lake.bytes)}</span>}
        <span className="leg"><i style={{ background: LIVE }} />Live</span>
        <span className="leg"><i style={{ background: SYNTH }} />Synthetic</span>
        <span className="sp" />
        {err ? <span className="err">{err}</span> : lake && <span>{when(lake.as_of)}</span>}
        <button className={`lake-refresh${busy ? ' spin' : ''}`} onClick={load} aria-label="Refresh"><RefreshCw size={16} /></button>
      </div>
      <div className="lake-stage">
        <div className="lake-street" onClick={(e) => e.target === e.currentTarget && setSel({ house: null, room: null })}>
          {houses.map((h) => (
            <House key={h.name} house={h} on={sel.house === h.name} selRoom={sel.room}
              pick={(n) => setSel({ house: n, room: null })} pickRoom={(n, r) => setSel({ house: n, room: r })} />
          ))}
          {lake && Array.from({ length: lots }, (_, i) => <Lot key={i} />)}
        </div>
        {house && <Panel house={house} room={room} pickRoom={(n, r) => setSel({ house: n, room: r })} close={() => setSel({ house: null, room: null })} />}
      </div>
    </div>
  )
}
