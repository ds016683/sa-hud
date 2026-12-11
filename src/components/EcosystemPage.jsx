import { useState, useEffect, useRef } from 'react'
import { ExternalLink, GitBranch, Database, Rocket, Users, ScrollText, ChevronDown, ChevronUp, ShieldAlert, KeyRound, Layers, FolderGit2 } from 'lucide-react'
import { PageHead } from './sa/SaUi'
import { supabase } from '../lib/supabase'
import { GROUPS, SUBGROUPS, PLATFORMS, HEALTH_COLOR, HEALTH_LABEL, LIFECYCLE_LABEL, LIFECYCLE_COLOR, effectiveState } from '../constants/ecosystemArchitecture'
import {
  CATEGORIES, REGISTRY, SNAPSHOT_AS_OF,
  deriveCategory, deriveState, STATE_COLOR, registryOpenItems, registryHealth,
  LANE_LABEL, BUILD_CLASS_LABEL, CONTRACT_STATUS_LABEL,
} from '../constants/thToolsRegistry'
import { CIP_GROUPS, CIP_PLATFORMS } from '../constants/cipPlatforms'
import LakeView from './LakeView'

const GHOST_STATE = Object.fromEntries(PLATFORMS.map((p) => [p.id, effectiveState(p)]))

// House labels (David 11/9, 12/3): labels read in the body face, Title Case, normal tracking; no eyebrow over a title;
// no em dash on screen. tc() Title-Cases a label (an all-caps constant is lowered first); nd() turns an em dash in a
// data string into a comma.
const tc = (s) => { const t = String(s ?? ''); return (/[a-z]/.test(t) ? t : t.toLowerCase()).replace(/(^|[\s(/])([a-z])/g, (m, a, b) => a + b.toUpperCase()) }
const nd = (s) => (typeof s === 'string' ? s.replace(/\s*\u2014\s*/g, ', ') : s)
// a link only for a real address: https as given, a bare host gets https, anything else (a TBD note) stays text
const linkOf = (u) => (!u ? null : /^https?:\/\//.test(u) ? u : /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(u) ? `https://${u}` : null)
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// ---- Geometry, ported from the investor deck's hub-and-spoke surface ------
const HUB_RADIUS = 110
const RX_SPOKE = 330
const RY_SPOKE = 270
const CARD_W = 252
const CARD_H = 128
const CARD_HW = CARD_W / 2
const CARD_HH = CARD_H / 2
const CHIP_W = 186
const CHIP_H = 52
const CHIP_GAP = 40
const CHIP_VSTEP = CHIP_H + 18
const NATURAL_W = 2 * (RX_SPOKE + CARD_HW + CHIP_GAP + CHIP_W) + 170
const NATURAL_H = 2 * (RY_SPOKE + 150) + 150

// The Lab (12/11) sits lower left, under Sandbox; Personal then hangs both its platforms to its right.
const DAVID_ANGLE = { client: 90, sandbox: 270, firm: 0, personal: 180, lab: 225 }
const RIGHT_ONLY = new Set(['personal'])

function edgeInset(dx, dy, hw, hh) {
  const ex = Math.abs(dx) < 1e-6 ? Infinity : hw / Math.abs(dx)
  const ey = Math.abs(dy) < 1e-6 ? Infinity : hh / Math.abs(dy)
  return Math.min(ex, ey)
}

function curvePath(x1, y1, x2, y2) {
  const sign = x2 >= x1 ? 1 : -1
  const k = Math.min(Math.abs(x2 - x1), Math.max(22, Math.abs(x2 - x1) * 0.45))
  return `M${x1},${y1} C${x1 + sign * k},${y1} ${x2 - sign * k},${y2} ${x2},${y2}`
}

const SVG_O = 1000

function geoFor(groups, angleOf, itemsFor, rightOnly = new Set()) {
  return groups.map((g) => {
    const rad = ((angleOf[g.id] - 90) * Math.PI) / 180
    const dx = Math.round(Math.cos(rad))
    const dy = Math.round(Math.sin(rad))
    const vertical = dy !== 0
    const cardX = dx * RX_SPOKE
    const cardY = dy * RY_SPOKE
    const items = itemsFor(g)
    const n = items.length
    let chips
    if (vertical) {
      const half = rightOnly.has(g.id) ? 0 : Math.ceil(n / 2)
      chips = items.map((r, i) => {
        const side = i < half ? -1 : 1
        const m = side === -1 ? half : n - half
        const j = side === -1 ? i : i - half
        return { r, x: cardX + side * (CARD_HW + CHIP_GAP + CHIP_W / 2), y: cardY + (j - (m - 1) / 2) * CHIP_VSTEP }
      })
    } else {
      const chipR = RX_SPOKE + CARD_HW + CHIP_GAP + CHIP_W / 2
      chips = items.map((r, i) => ({ r, x: dx * chipR, y: (i - (n - 1) / 2) * CHIP_VSTEP }))
    }
    const xs = [cardX - CARD_HW, cardX + CARD_HW, ...chips.flatMap(({ x }) => [x - CHIP_W / 2, x + CHIP_W / 2])]
    const ys = [cardY - CARD_HH, cardY + CARD_HH, ...chips.flatMap(({ y }) => [y - CHIP_H / 2, y + CHIP_H / 2])]
    const bbox = {
      cx: (Math.min(...xs) + Math.max(...xs)) / 2,
      cy: (Math.min(...ys) + Math.max(...ys)) / 2,
      w: Math.max(...xs) - Math.min(...xs) + 120,
      h: Math.max(...ys) - Math.min(...ys) + 120,
    }
    return { g, dx, dy, cardX, cardY, chips, bbox }
  })
}

function Hub({ nm, tg }) {
  return (
    <div className="eco2-hub">
      <div className="eco2-hub-inner"></div>
      <div className="nm">{nm}</div>
      {tg && <div className="tg">{tg}</div>}
    </div>
  )
}

function Stage({ geo, hub, hueOf, countLabel, footLegend, chipView, edgeColor, sel, litGroup, litSet, focusBBox, forceUp, onChip, onCard, onClear, onUp, naturalW = NATURAL_W, naturalH = NATURAL_H, children }) {
  const wrapRef = useRef(null)
  const [dims, setDims] = useState({ w: 1, h: 1 })

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setDims({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const hasSel = sel !== null || litGroup !== null

  let transform
  const zoomed = litGroup ? geo.find((x) => x.g.id === litGroup) : null
  if (zoomed) {
    const viewerW = sel ? 400 : 0
    const k = Math.max(0.1, Math.min(1.2, (dims.w - viewerW - 70) / zoomed.bbox.w, (dims.h - 80) / zoomed.bbox.h))
    transform = `translate(${-zoomed.bbox.cx * k - viewerW / 2}px, ${-zoomed.bbox.cy * k}px) scale(${k})`
  } else if (focusBBox) {
    const viewerW = sel ? 400 : 0
    const k = Math.max(0.1, Math.min(1.1, (dims.w - viewerW - 70) / focusBBox.w, (dims.h - 80) / focusBBox.h))
    transform = `translate(${-focusBBox.cx * k - viewerW / 2}px, ${-focusBBox.cy * k}px) scale(${k})`
  } else {
    // with a viewer open the whole scene fits in the room left of it (12/3: a fixed shift pushed the left branch off)
    const viewerW = sel ? 400 : 0
    const k = Math.max(0.1, Math.min(1, (dims.w - viewerW) / naturalW, dims.h / naturalH))
    transform = `translateX(${-viewerW / 2}px) scale(${k})`
  }

  return (
    <div className={`eco2-stage${hasSel ? ' eco2-has-sel' : ''}`} ref={wrapRef} onClick={onClear}>
      {(litGroup || forceUp) && (
        <button className="eco2-up" onClick={(e) => { e.stopPropagation(); onUp() }} title="Back to full tree">
          <ChevronUp size={16} />
        </button>
      )}
      <div className="eco2-scale" style={{ transform }}>
        <div className="eco2-origin">
          <svg className="eco2-edges" aria-hidden="true">
            {geo.map(({ g, cardX, cardY, chips, from }) => {
              const lit = litGroup === g.id || (litSet ? litSet.has(g.id) : false) || chips.some(({ r }) => r.id === sel)
              const dimmed = ((hasSel || !!litSet) && !lit)
              const fx = from ? from.x : 0
              const fy = from ? from.y : 0
              const len = Math.hypot(cardX - fx, cardY - fy) || 1
              const ux = (cardX - fx) / len
              const uy = (cardY - fy) / len
              const srcInset = from ? edgeInset(ux, uy, CARD_HW, CARD_HH) : HUB_RADIUS
              const dstInset = edgeInset(ux, uy, CARD_HW, CARD_HH)
              return (
                <g key={g.id}>
                  <path
                    className={`${lit ? 'eco2-edge-active' : 'eco2-edge'}${dimmed ? ' eco2-dim' : ''}`}
                    d={curvePath(SVG_O + fx + ux * srcInset, SVG_O + fy + uy * srcInset, SVG_O + (cardX - ux * dstInset), SVG_O + (cardY - uy * dstInset))}
                    fill="none" stroke={hueOf(g.id)}
                    strokeWidth={lit ? 2.4 : 1.6} strokeLinecap="round" strokeOpacity={lit ? 1 : 0.6}
                  />
                  {chips.map(({ r, x, y }) => {
                    const on = sel === r.id
                    const sign = x >= cardX ? 1 : -1
                    return (
                      <path
                        key={r.id}
                        className={`${on || lit ? 'eco2-edge-active' : 'eco2-edge'}${(dimmed || (hasSel && !on && !lit)) ? ' eco2-dim' : ''}`}
                        d={curvePath(SVG_O + cardX + sign * CARD_HW, SVG_O + cardY, SVG_O + x - sign * (CHIP_W / 2), SVG_O + y)}
                        fill="none" stroke={edgeColor(r)}
                        strokeWidth={on ? 2.4 : 1.6} strokeLinecap="round" strokeOpacity={on || lit ? 1 : 0.6}
                      />
                    )
                  })}
                </g>
              )
            })}
          </svg>

          <Hub {...hub} />

          {geo.map(({ g, cardX, cardY, chips }) => (
            <div key={g.id}>
              <div
                className={`eco2-card${litGroup === g.id ? ' lit' : ''}${hasSel && litGroup !== g.id && !chips.some(({ r }) => r.id === sel) ? ' eco2-dim' : ''}`}
                style={{ left: cardX, top: cardY, width: CARD_W, transform: 'translate(-50%, -50%)', '--node-hue': hueOf(g.id) }}
                onClick={(e) => { e.stopPropagation(); onCard(g.id) }}
              >
                <div className="nm">{tc(g.label)}</div>
                {g.desc && <div className="ds">{nd(g.desc)}</div>}
                <div className="ct">{countLabel(g, chips.length)}</div>
              </div>
              {chips.map(({ r, x, y }) => {
                const cv = chipView(r)
                return (
                  <div
                    key={r.id}
                    className={`eco2-chip${sel === r.id ? ' on' : ''}${hasSel && sel !== r.id && litGroup !== g.id ? ' eco2-dim' : ''}`}
                    style={{ left: x, top: y, width: CHIP_W, transform: 'translate(-50%, -50%)' }}
                    onClick={(e) => { e.stopPropagation(); onChip(r.id) }}
                  >
                    <div className="nm"><span className="dia">◆</span>{r.label}
                      {cv.url && (
                        <a className="eco2-chip-out" href={cv.url} target="_blank" rel="noopener noreferrer"
                          title={`Open ${cv.url.replace('https://', '')}`} onClick={(e) => e.stopPropagation()}>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                    <div className="st"><i style={{ background: cv.dot }}></i>{cv.label}</div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {children}
      <div className="eco2-foot">{footLegend}</div>
    </div>
  )
}

/* ---------------- viewers ---------------- */
function KV({ k, children, link }) {
  return (
    <div className="kv">
      <span className="k">{k}</span>
      {link
        ? <a className="v link" href={link} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>{children}</a>
        : <span className="v">{nd(children)}</span>}
    </div>
  )
}

function ViewerShell({ eyebrow, eyebrowColor, health, name, url, note, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    if (window.matchMedia('(max-width: 1040px)').matches) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [name])
  const href = linkOf(url)
  return (
    <div className="eco2-viewer" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button className="eco2-viewer-x" onClick={onClose} aria-label="Close viewer">×</button>
      <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid rgba(255,255,255,0.09)' }}>
        <div className="sa-serif" style={{ fontSize: 24, color: '#fff', lineHeight: 1.15, paddingRight: 34 }}>{name}</div>
        <div className="eco2-vmeta">
          <span style={{ color: eyebrowColor }}>{eyebrow}</span>
          {health && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: HEALTH_COLOR[health] }}>
              <i style={{ width: 7, height: 7, borderRadius: '50%', background: HEALTH_COLOR[health], display: 'inline-block' }}></i>
              {tc(HEALTH_LABEL[health])}
            </span>
          )}
        </div>
        {url && !href && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 10 }}>{nd(url)}</div>}
        {href && (
          <a href={href} target="_blank" rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 10, fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--sa-accent)', textDecoration: 'none' }}>
            <ExternalLink size={12} /> {url.replace('https://', '').replace('http://', '')}
          </a>
        )}
        {note && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>{nd(note)}</div>}
      </div>
      <div style={{ padding: '6px 20px 20px' }}>{children}</div>
    </div>
  )
}

function AttentionPanel({ items }) {
  if (!items.length) return null
  return (
    <div className="dpanel" style={{ borderColor: 'rgba(248,199,97,0.35)' }}>
      <div className="ph" style={{ color: HEALTH_COLOR.warn }}><ShieldAlert size={13} /> Needs Attention · {items.length}</div>
      {items.map((it, i) => (
        <div key={i} style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', padding: '3px 0', lineHeight: 1.45 }}>· {nd(it)}</div>
      ))}
    </div>
  )
}

function RegistryViewer({ r, onClose }) {
  const g = CATEGORIES.find((x) => x.id === deriveCategory(r))
  const st = deriveState(r)
  const items = registryOpenItems(r)
  const nullField = 'Null, Needs Triage'
  return (
    <ViewerShell
      eyebrow={`${tc(g.label)} · ${tc(st.label)}`}
      eyebrowColor={g.color}
      health={registryHealth(r)}
      name={r.name}
      url={r.url || null}
      note={`th-tools Registry · Snapshot ${SNAPSHOT_AS_OF}`}
      onClose={onClose}
    >
      <AttentionPanel items={items} />
      <div className="dpanel">
        <div className="ph"><ShieldAlert size={13} /> Governance (State Is Derived From These)</div>
        <KV k="Lane">{r.lane ? tc(LANE_LABEL[r.lane]) : nullField}</KV>
        <KV k="Build Class">{r.buildClass ? tc(BUILD_CLASS_LABEL[r.buildClass]) : nullField}</KV>
        <KV k="Contract">{r.contractStatus ? tc(CONTRACT_STATUS_LABEL[r.contractStatus]) : nullField}</KV>
        {r.dataClass && <KV k="Data Class">{r.dataClass}</KV>}
        {r.retired && <KV k="Retirement">Retirement date set</KV>}
      </div>
      <div className="dpanel">
        <div className="ph"><Users size={13} /> Stewardship</div>
        <KV k="Steward">{r.steward || nullField}</KV>
        {r.client && <KV k="Client">{r.client}</KV>}
        <KV k="Updated">{r.updatedAt}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><GitBranch size={13} /> GitHub</div>
        {r.github
          ? <KV k="Repo" link={`https://github.com/${r.github}`}>{r.github}</KV>
          : <KV k="Repo">{nullField}</KV>}
      </div>
      <div className="dpanel">
        <div className="ph"><Database size={13} /> Supabase</div>
        <KV k="Project">{r.supabase || nullField}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><Rocket size={13} /> Vercel</div>
        <KV k="Project">{r.vercel || nullField}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><Users size={13} /> Users · {(r.users || []).length}</div>
        {(r.users || []).length
          ? r.users.map((u, i) => <div key={i} style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', padding: '4px 0' }}>{u}</div>)
          : <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', padding: '4px 0' }}>None registered</div>}
      </div>
    </ViewerShell>
  )
}

function GhostViewer({ p, onClose, unregistered = true }) {
  const [logOpen, setLogOpen] = useState(false)
  const st = GHOST_STATE[p.id]
  const g = GROUPS.find((x) => x.id === p.group)
  const inGit = !!p.github && !/^none/i.test(p.github.repo)
  const commitsUrl = inGit ? `https://github.com/${p.github.repo}/commits/${p.github.branch}` : null
  return (
    <ViewerShell
      eyebrow={unregistered ? `Unregistered · Observed (${tc(g?.label || '')})` : `${tc(g?.label || '')} · ${tc(LIFECYCLE_LABEL[st.lifecycle])}`}
      eyebrowColor={unregistered ? 'rgba(255,255,255,0.55)' : g?.color}
      health={unregistered ? 'warn' : st.health}
      name={p.name}
      url={p.production?.url || null}
      note={p.production?.note || null}
      onClose={onClose}
    >
      <AttentionPanel items={unregistered ? ['Not in the th-tools registry. Register it (build_class covers personal tools) to bring it under surveillance', ...st.openItems] : st.openItems} />
      <div className="dpanel">
        <div className="ph"><GitBranch size={13} /> GitHub (Observed)</div>
        <KV k="Repo" link={inGit ? `https://github.com/${p.github.repo}` : undefined}>{p.github.repo}</KV>
        <KV k="Branch">{p.github.branch}</KV>
        <KV k="Visibility">{p.github.visibility}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><Database size={13} /> Supabase (Observed)</div>
        <KV k="Project">{p.supabase.project}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><Rocket size={13} /> Vercel (Observed)</div>
        <KV k="Project">{p.vercel.project}</KV>
        <KV k="Deploy">{p.vercel.deploy}</KV>
      </div>
      <div className="dpanel">
        <div className="ph"><Users size={13} /> Co-Collaborators · {p.collaborators.length}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 4 }}>
          {p.collaborators.map((c) => (
            <span key={c} style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 999, padding: '3px 9px' }}>{c}</span>
          ))}
        </div>
      </div>
      {p.changelog.length > 0 && (
        <div className="dpanel">
          <button onClick={() => setLogOpen(!logOpen)}
            style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'transparent', border: 0, cursor: 'pointer', padding: 0 }}>
            <span className="ph" style={{ marginBottom: 0, flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ScrollText size={13} /> Change Log · {p.changelog.length}
            </span>
            <ChevronDown size={14} style={{ color: 'rgba(255,255,255,0.5)', transform: logOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
          </button>
          {logOpen && (
            <div style={{ marginTop: 10 }}>
              {p.changelog.map((c, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: i ? '1px solid rgba(255,255,255,0.07)' : 'none' }}>
                  <span style={{ fontSize: 12, color: 'var(--sa-accent)', flex: '0 0 74px' }}>{c.date}</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', lineHeight: 1.45 }}>{nd(c.entry)}</span>
                </div>
              ))}
              {commitsUrl && (
                <a href={commitsUrl} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 12, color: 'var(--sa-accent)', textDecoration: 'none' }}>
                  Full History On GitHub <ExternalLink size={11} />
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </ViewerShell>
  )
}

/* CIP view: one platform's access points, way in, build stack and home, as on the access sheet (12/3) */
const lines = (s) => String(s || '').split(' · ').map((t, i) => <div key={i}>{nd(t)}</div>)

function CipViewer({ p, code, onClose }) {
  const g = CIP_GROUPS.find((x) => x.id === p.group)
  return (
    <ViewerShell eyebrow={g?.label} eyebrowColor={g?.color} name={p.label} onClose={onClose}>
      <div className="dpanel">
        <div className="ph"><ExternalLink size={13} /> Access Points</div>
        {p.links.map((l) => (
          <a key={l.url} className="eco2-cip-link" href={l.url} target="_blank" rel="noopener noreferrer">
            <span className="u">{l.url.replace('https://', '').replace('http://', '')}</span>
            <span className="k">{nd(l.label)}</span>
          </a>
        ))}
      </div>
      <div className="dpanel">
        <div className="ph"><KeyRound size={13} /> Way In</div>
        <div className="eco2-cip-text">{nd(p.way)}{code && <> <b>{code}</b></>}</div>
      </div>
      <div className="dpanel">
        <div className="ph"><Layers size={13} /> Build Stack</div>
        <div className="eco2-cip-text">{lines(p.stack)}</div>
      </div>
      <div className="dpanel">
        <div className="ph"><FolderGit2 size={13} /> Where It Lives</div>
        <div className="eco2-cip-text">{lines(p.where)}</div>
      </div>
    </ViewerShell>
  )
}

/* ---------------- narrow fallback ---------------- */
function FallbackList({ groups, rowsOf, countText, chipView, sel, onChip }) {
  return (
    <div className="eco2-list">
      {groups.map((g) => {
        const rows = rowsOf(g)
        if (!rows.length) return null
        return (
          <div key={g.id} className="eco2-list-node">
            <div className="eco2-list-head">
              <span className="eco2-list-title">{tc(g.label)}</span>
              <span className="eco2-list-dom" style={{ color: g.color }}>{countText(g, rows.length)}</span>
            </div>
            {rows.map((r) => {
              const cv = chipView(r)
              return (
                <div key={r.id} className={`eco2-chip${sel === r.id ? ' on' : ''}`} onClick={() => onChip(r.id)}>
                  <div className="nm"><span className="dia">◆</span>{r.label}</div>
                  <div className="st"><i style={{ background: cv.dot }}></i>{cv.label}</div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- page ---------------- */
const VIEWS = [
  { id: 'th', label: 'Third Horizon' },
  { id: 'david', label: 'David' },
  { id: 'cip', label: 'CIP' },
  { id: 'lake', label: 'Data Lake' },
]

const TH_HUB = {
  nm: 'Third Horizon Platforms',
  tg: `tools.thirdhorizon.com · snapshot ${SNAPSHOT_AS_OF}`,
}
const DAVID_HUB = {
  nm: "David's Architecture",
  tg: 'Built, operated, and evolving',
}

const CIP_HUB = { nm: 'CIP' }

const TH_HUE = Object.fromEntries(CATEGORIES.map((g) => [g.id, g.color]))
const CIP_HUE = Object.fromEntries(CIP_GROUPS.map((g) => [g.id, g.color]))
const DAVID_HUE = Object.fromEntries(GROUPS.map((g) => [g.id, g.color]))

// ---- TH view: the SAME six nodes off the nucleus as the th-tools map —
// Unclassified upper-left, Subscription upper-right, Sandboxes left,
// Deployed right, Internal lower-left, Business development lower-right.
// Chips fill outward columns per node (cols listed inner→outer).
const TH_ROWS = REGISTRY.map((r) => ({ ...r, label: r.name, cat: deriveCategory(r) }))
const TH_LAYOUT = {
  unclassified: { x: -260, y: -330, cols: [{ x: -519, n: 3 }, { x: -1, n: 3 }] },
  subscription: { x: 260, y: -330, cols: [{ x: 519, n: 2 }] },
  sandbox: { x: -430, y: 0, cols: [{ x: -689, n: 6 }, { x: -882, n: 6 }] },
  deployed: { x: 430, y: 0, cols: [{ x: 689, n: 6 }, { x: 882, n: 6 }] },
  internal: { x: -260, y: 330, cols: [{ x: -519, n: 2 }] },
  business_development: { x: 260, y: 330, cols: [{ x: 519, n: 2 }] },
  // Defensive slot: no registered rows today; hides while empty.
  client_platform: { x: 0, y: 540, cols: [{ x: 259, n: 99 }] },
}
const TH_GEO = CATEGORIES
  .map((g) => ({ g, items: TH_ROWS.filter((r) => r.cat === g.id) }))
  .filter(({ items }) => items.length > 0)
  .map(({ g, items }) => {
    const L = TH_LAYOUT[g.id]
    const chips = []
    let idx = 0
    for (const col of L.cols) {
      const take = items.slice(idx, idx + col.n)
      take.forEach((r, j) => chips.push({ r, x: col.x, y: L.y + (j - (take.length - 1) / 2) * CHIP_VSTEP }))
      idx += take.length
      if (idx >= items.length) break
    }
    const xs = [L.x - CARD_HW, L.x + CARD_HW, ...chips.flatMap(({ x }) => [x - CHIP_W / 2, x + CHIP_W / 2])]
    const ys = [L.y - CARD_HH, L.y + CARD_HH, ...chips.flatMap(({ y }) => [y - CHIP_H / 2, y + CHIP_H / 2])]
    const bbox = {
      cx: (Math.min(...xs) + Math.max(...xs)) / 2,
      cy: (Math.min(...ys) + Math.max(...ys)) / 2,
      w: Math.max(...xs) - Math.min(...xs) + 120,
      h: Math.max(...ys) - Math.min(...ys) + 120,
    }
    return { g, cardX: L.x, cardY: L.y, chips, bbox }
  })
// Measured scene bounds (collision-checked below via node script): x ±975.
const TH_NATURAL_W = 2 * (975 + 40) + 170
const TH_NATURAL_H = 860 + 300

// David root level: Sandbox shows its three child branches as folder nodes.
const SUB_COUNT = Object.fromEntries(SUBGROUPS.map((sg) => [sg.id, PLATFORMS.filter((p) => p.subgroup === sg.id).length]))
const DAVID_GEO = geoFor(GROUPS, DAVID_ANGLE, (g) =>
  g.id === 'sandbox'
    ? SUBGROUPS.map((sg) => ({ id: `sub:${sg.id}`, folder: true, label: sg.label, color: sg.color, count: SUB_COUNT[sg.id] }))
    : PLATFORMS.filter((p) => p.group === g.id), RIGHT_ONLY)

// David focused level: the SAME scene with Sandbox's subtree expanded in
// place. Children hang off the Sandbox card (outward, away from the hub);
// the camera glides to frame the subtree — hub and siblings stay in the
// world, dimmed, exactly like a branch zoom.
const SUB_HUE = Object.fromEntries(SUBGROUPS.map((sg) => [sg.id, sg.color]))
const SBX = -RX_SPOKE // sandbox card center x (left spoke)
const SUB_POS = {
  tl: { x: SBX, y: -320 },
  bd: { x: SBX, y: 320 },
  global: { x: SBX - 470, y: 0 },
}
function subChips(sgId, cx, cy) {
  const items = PLATFORMS.filter((p) => p.subgroup === sgId)
  const n = items.length
  if (sgId === 'bd') {
    // flank left/right of the card
    const half = Math.ceil(n / 2)
    return items.map((p, i) => {
      const side = i < half ? -1 : 1
      const m = side === -1 ? half : n - half
      const j = side === -1 ? i : i - half
      return { r: p, x: cx + side * (CARD_HW + CHIP_GAP + CHIP_W / 2), y: cy + (j - (m - 1) / 2) * CHIP_VSTEP }
    })
  }
  // column outward-left
  return items.map((p, i) => ({ r: p, x: cx - (CARD_HW + CHIP_GAP + CHIP_W / 2), y: cy + (i - (n - 1) / 2) * CHIP_VSTEP }))
}
const SUB_ENTRIES = SUBGROUPS.map((sg) => {
  const pos = SUB_POS[sg.id]
  const chips = subChips(sg.id, pos.x, pos.y)
  const xs = [pos.x - CARD_HW, pos.x + CARD_HW, ...chips.flatMap(({ x }) => [x - CHIP_W / 2, x + CHIP_W / 2])]
  const ys = [pos.y - CARD_HH, pos.y + CARD_HH, ...chips.flatMap(({ y }) => [y - CHIP_H / 2, y + CHIP_H / 2])]
  return {
    g: sg, cardX: pos.x, cardY: pos.y, chips, from: { x: SBX, y: 0 },
    bbox: {
      cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2,
      w: Math.max(...xs) - Math.min(...xs) + 120, h: Math.max(...ys) - Math.min(...ys) + 120,
    },
    _xs: xs, _ys: ys,
  }
})
// Expanded scene = root scene with Sandbox's folder chips removed + subtree.
const DAVID_GEO_EXPANDED = [
  ...DAVID_GEO.filter((e) => e.g.id !== 'lab').map((e) => (e.g.id === 'sandbox' ? { ...e, chips: [] } : e)),
  ...SUB_ENTRIES,
]
// Camera frame: sandbox card + whole subtree, biased toward the sandbox card.
const _fx = [SBX - CARD_HW, SBX + CARD_HW, ...SUB_ENTRIES.flatMap((e) => e._xs)]
const _fy = [-CARD_HH, CARD_HH, ...SUB_ENTRIES.flatMap((e) => e._ys)]
const _bb = {
  minX: Math.min(..._fx), maxX: Math.max(..._fx),
  minY: Math.min(..._fy), maxY: Math.max(..._fy),
}
const SANDBOX_FOCUS_BBOX = {
  cx: ((_bb.minX + _bb.maxX) / 2) * 0.6 + SBX * 0.4,
  cy: (_bb.minY + _bb.maxY) / 2,
  w: _bb.maxX - _bb.minX + 140,
  h: _bb.maxY - _bb.minY + 140,
}
const SANDBOX_LIT = new Set(['sandbox', 'bd', 'tl', 'global'])

// CIP view: the four exhibits of the access sheet, clockwise from the top in exhibit order.
const CIP_ANGLE = { investor: 0, operations: 90, proposals: 180, client: 270 }
const CIP_GEO = geoFor(CIP_GROUPS, CIP_ANGLE, (g) => CIP_PLATFORMS.filter((p) => p.group === g.id))
const CIP_EXT = CIP_GEO.reduce((m, e) => ({
  x: Math.max(m.x, Math.abs(e.cardX) + CARD_HW, ...e.chips.map(({ x }) => Math.abs(x) + CHIP_W / 2)),
  y: Math.max(m.y, Math.abs(e.cardY) + CARD_HH, ...e.chips.map(({ y }) => Math.abs(y) + 36)),
}), { x: HUB_RADIUS, y: HUB_RADIUS })
const CIP_NATURAL_W = 2 * CIP_EXT.x + 80
const CIP_NATURAL_H = 2 * CIP_EXT.y + 90

// The CIP view's access codes load from Ledger storage with the signed-in session, never from the bundle (12/3).
function useCipCodes(on) {
  const [codes, setCodes] = useState({})
  useEffect(() => {
    if (!on) return
    let alive = true
    ;(async () => {
      try {
        const { data, error } = await supabase.storage.from('project-files').createSignedUrl('ecosystem/cip-access.json', 60)
        if (error || !data?.signedUrl) return
        const res = await fetch(`${data.signedUrl}&cb=${Date.now()}`, { cache: 'no-store' })
        if (!res.ok) return
        const d = await res.json()
        if (alive && d && d.codes && typeof d.codes === 'object') setCodes(d.codes)
      } catch { /* no session or no file: the chips read Access Code */ }
    })()
    return () => { alive = false }
  }, [on])
  return codes
}

export default function EcosystemPage() {
  const [view, setView] = useState('th')
  const [davidFocus, setDavidFocus] = useState(null) // null | 'sandbox'
  const [sel, setSel] = useState(null)
  const [selKind, setSelKind] = useState(null) // 'registered' | 'ghost'
  const [litGroup, setLitGroup] = useState(null)

  const isTH = view === 'th'
  const isCIP = view === 'cip'
  const isLake = view === 'lake'
  const regRow = isTH && selKind === 'registered' ? TH_ROWS.find((r) => r.id === sel) : null
  const davidRow = view === 'david' && selKind === 'david' ? PLATFORMS.find((p) => p.id === sel) : null
  const cipRow = isCIP && selKind === 'cip' ? CIP_PLATFORMS.find((p) => p.id === sel) : null
  const triageCount = TH_ROWS.reduce((n, r) => n + registryOpenItems(r).length, 0)

  useEffect(() => {
    if (!sel && !litGroup && !davidFocus) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (sel) { setSel(null); setSelKind(null) }
      else if (litGroup) setLitGroup(null)
      else setDavidFocus(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sel, litGroup, davidFocus])

  const cipCodes = useCipCodes(isCIP)
    const davidChip = (p) => p.folder
    ? ({ url: null, dot: p.color, label: plural(p.count, 'Platform', 'Platforms') })
    : ({ url: linkOf(p.production?.url), dot: HEALTH_COLOR[GHOST_STATE[p.id].health], label: tc(LIFECYCLE_LABEL[GHOST_STATE[p.id].lifecycle]) })
  const chipView = isTH
    ? (r) => ({ url: linkOf(r.url), dot: HEALTH_COLOR[registryHealth(r)], label: tc(deriveState(r).label) })
    : isCIP
      ? (p) => ({ url: linkOf(p.links[0]?.url), dot: CIP_HUE[p.group], label: cipCodes[p.id] ? `Code ${cipCodes[p.id]}` : p.short })
      : davidChip
  const pickKind = isTH ? 'registered' : isCIP ? 'cip' : 'david'

  const clearAll = () => { setSel(null); setSelKind(null); setLitGroup(null) }

  return (
    <div className="eco2-wrap">
      <PageHead
        title="Ecosystem,"
        em={isLake ? 'the data lake' : isTH ? 'the firm platform map' : isCIP ? 'the CIP platforms' : "David's architecture"}
        desc={isLake ? null : isCIP
          ? `The platforms at hand for fundraising: ${CIP_PLATFORMS.length} platforms across ${CIP_GROUPS.length} categories.`
          : isTH
          ? `One-for-one mirror of the th-tools platform registry (live pull ${SNAPSHOT_AS_OF}). ${TH_ROWS.length} platforms · ${TH_GEO.length} categories · category and state derived, never stored · ${triageCount} open triage items.`
            : `The full observed inventory: every platform in your repos, on your own frame. ${PLATFORMS.length} platforms across ${GROUPS.length} branches.`}
        right={
          <div className="pill-toggle">
            {VIEWS.map((v) => (
              <button key={v.id} className={view === v.id ? 'on' : ''} onClick={() => { setView(v.id); clearAll(); setDavidFocus(null) }}>
                {v.label}
              </button>
            ))}
          </div>
        }
      />
      <div className="eco2-body">
      {isLake ? <LakeView /> : (<>
      <Stage
        key={view}
        geo={isTH ? TH_GEO : isCIP ? CIP_GEO : davidFocus ? DAVID_GEO_EXPANDED : DAVID_GEO}
        hub={isTH ? TH_HUB : isCIP ? CIP_HUB : DAVID_HUB}
        hueOf={(id) => (isTH ? TH_HUE : isCIP ? CIP_HUE : { ...DAVID_HUE, ...SUB_HUE })[id]}
        litSet={view === 'david' && davidFocus ? SANDBOX_LIT : null}
        focusBBox={view === 'david' && davidFocus ? SANDBOX_FOCUS_BBOX : null}
        countLabel={isTH
          ? (g, n) => `${n} Registered`
          : isCIP
            ? (g, n) => plural(n, 'Platform', 'Platforms')
            : (g, n) => (g.id === 'sandbox' ? plural(davidFocus ? SUBGROUPS.length : n, 'Branch', 'Branches') : plural(n, 'Platform', 'Platforms'))}
        forceUp={view === 'david' && !!davidFocus}
        naturalW={isTH ? TH_NATURAL_W : isCIP ? CIP_NATURAL_W : undefined}
        naturalH={isTH ? TH_NATURAL_H : isCIP ? CIP_NATURAL_H : undefined}
        chipView={chipView}
        edgeColor={isTH
          ? (r) => STATE_COLOR[deriveState(r).state]
          : isCIP
            ? (p) => CIP_HUE[p.group]
          : (p) => p.folder ? p.color : LIFECYCLE_COLOR[GHOST_STATE[p.id].lifecycle]}
        footLegend={isCIP ? (
          <span>Esc Releases</span>
        ) : isTH ? (
          <>
            <span style={{ marginRight: 22 }}>State Is Derived, Never Stored · Esc Releases</span>
            <span className="eco2-leg"><i style={{ background: STATE_COLOR.production }}></i>Production</span>
            <span className="eco2-leg"><i style={{ background: STATE_COLOR.bd_demo }}></i>Pilot / BD / Building</span>
            <span className="eco2-leg"><i style={{ background: STATE_COLOR.sandbox }}></i>Sandbox</span>
            <span className="eco2-leg"><i style={{ background: STATE_COLOR.needs_review }}></i>Needs Review / Retired</span>
          </>
        ) : (
          <>
            <span style={{ marginRight: 22 }}>Observed Inventory · Esc Releases</span>
            <span className="eco2-leg"><i style={{ background: LIFECYCLE_COLOR.live }}></i>Live</span>
            <span className="eco2-leg"><i style={{ background: LIFECYCLE_COLOR.dev }}></i>In Development</span>
            <span className="eco2-leg"><i style={{ background: LIFECYCLE_COLOR.inactive }}></i>Suspended</span>
          </>
        )}
        sel={selKind === 'registered' || selKind === 'david' || selKind === 'cip' ? sel : null}
        litGroup={litGroup}
        onChip={(id) => {
          if (view === 'david' && id.startsWith('sub:')) { setDavidFocus('sandbox'); setSel(null); setSelKind(null); setLitGroup(null); return }
          setSel(id); setSelKind(pickKind)
        }}
        onCard={(id) => {
          if (view === 'david' && id === 'sandbox' && !davidFocus) { setDavidFocus('sandbox'); setSel(null); setSelKind(null); setLitGroup(null); return }
          setLitGroup(litGroup === id ? null : id); setSel(null); setSelKind(null)
        }}
        onClear={clearAll}
        onUp={() => { clearAll(); setDavidFocus(null) }}
      />
      <FallbackList
        groups={isTH ? CATEGORIES : isCIP ? CIP_GROUPS : GROUPS}
        rowsOf={isTH ? (g) => TH_ROWS.filter((r) => r.cat === g.id) : isCIP ? (g) => CIP_PLATFORMS.filter((p) => p.group === g.id) : (g) => PLATFORMS.filter((p) => p.group === g.id)}
        countText={(g, n) => (isTH ? `${n} Registered` : plural(n, 'Platform', 'Platforms'))}
        chipView={chipView}
        sel={sel}
        onChip={(id) => { setSel(id); setSelKind(pickKind) }}
      />
      {regRow && <RegistryViewer r={regRow} onClose={() => { setSel(null); setSelKind(null) }} />}
      {davidRow && <GhostViewer p={davidRow} unregistered={false} onClose={() => { setSel(null); setSelKind(null) }} />}
      {cipRow && <CipViewer p={cipRow} code={cipCodes[cipRow.id]} onClose={() => { setSel(null); setSelKind(null) }} />}
      </>)}
      </div>
    </div>
  )
}
