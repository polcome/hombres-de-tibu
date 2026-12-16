import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { GLOBUS_LEVELS, starsFor, type GameProps } from './logic'

type Kind = 'normal' | 'cara' | 'daurat' | 'bomba'
interface Globus {
  id: number
  kind: Kind
  funIndex: number
  x: number
  y: number
  phase: number
  color: string
}
interface Pop {
  id: number
  x: number
  y: number
  text: string
  bad: boolean
}

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#ec4899', '#f97316']
const BASE: Record<Kind, number> = { normal: 10, cara: 25, daurat: 50, bomba: -30 }
const ROUND_S = 45

export default function Globus({ level, fun, onFinish, onExit }: GameProps) {
  const cfg = GLOBUS_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready')
  const [items, setItems] = useState<Globus[]>([])
  const [pops, setPops] = useState<Pop[]>([])
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_S)
  const [shake, setShake] = useState(false)
  const state = useRef({ score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, escaped: 0, startedAt: 0, done: false })
  const timers = useRef<number[]>([])
  const idRef = useRef(0)
  const mult = 1 + Math.min(3, Math.floor(combo / 5))

  useEffect(() => () => timers.current.forEach((t) => window.clearInterval(t)), [])

  function spawn() {
    const r = Math.random()
    const kind: Kind = r < cfg.bombChance ? 'bomba' : r < cfg.bombChance + 0.07 ? 'daurat' : r < cfg.bombChance + 0.25 ? 'cara' : 'normal'
    const item: Globus = {
      id: ++idRef.current,
      kind,
      funIndex: Math.floor(Math.random() * Math.max(1, fun.length)),
      x: 8 + Math.random() * 84,
      y: -12,
      phase: Math.random() * Math.PI * 2,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }
    setItems((cur) => [...cur, item])
  }

  function finish() {
    if (state.current.done) return
    state.current.done = true
    timers.current.forEach((t) => window.clearInterval(t))
    const s = state.current
    const finalScore = Math.max(0, s.score)
    onFinish({
      score: finalScore,
      stars: starsFor(finalScore, cfg.stars),
      durationMs: Date.now() - s.startedAt,
      detail: { hits: s.hits, bombs: s.bombs, escaped: s.escaped, bestCombo: s.bestCombo },
      lines: [
        `🎈 ${s.hits} globus rebentats · combo màxim x${1 + Math.min(3, Math.floor(s.bestCombo / 5))}`,
        `💣 ${s.bombs} bombes · 👀 ${s.escaped} se t'han escapat`,
      ],
    })
  }

  function start() {
    state.current = { score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, escaped: 0, startedAt: Date.now(), done: false }
    setScore(0)
    setCombo(0)
    setTimeLeft(ROUND_S)
    setItems([])
    setPops([])
    setPhase('playing')
    spawn()
    const spawner = window.setInterval(spawn, cfg.spawnMs)
    let last = Date.now()
    const ticker = window.setInterval(() => {
      const now = Date.now()
      const dt = (now - last) / 1000
      last = now
      const left = ROUND_S - (now - state.current.startedAt) / 1000
      setTimeLeft(Math.max(0, left))
      if (left <= 0) {
        finish()
        return
      }
      setItems((cur) => {
        const next: Globus[] = []
        for (const it of cur) {
          const moved = { ...it, y: it.y + cfg.speed * dt }
          if (moved.y > 108) {
            if (moved.kind !== 'bomba') {
              state.current.escaped++
              state.current.combo = 0
              setCombo(0)
            }
          } else next.push(moved)
        }
        return next
      })
    }, 50)
    timers.current.push(spawner, ticker)
  }

  function pop(item: Globus) {
    if (phase !== 'playing' || state.current.done) return
    const s = state.current
    const bad = item.kind === 'bomba'
    const points = bad ? BASE.bomba : BASE[item.kind] * mult
    s.score += points
    if (bad) {
      s.bombs++
      s.combo = 0
      setShake(true)
      window.setTimeout(() => setShake(false), 300)
    } else {
      s.hits++
      s.combo++
      s.bestCombo = Math.max(s.bestCombo, s.combo)
    }
    setScore(s.score)
    setCombo(s.combo)
    setItems((cur) => cur.filter((x) => x.id !== item.id))
    const p: Pop = { id: ++idRef.current, x: item.x, y: item.y, text: `${points > 0 ? '+' : ''}${points}`, bad }
    setPops((cur) => [...cur, p])
    window.setTimeout(() => setPops((cur) => cur.filter((x) => x.id !== p.id)), 700)
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🎈</div>
        <h2>Globus · Nivell {level}</h2>
        <p className="muted">
          Rebenta els globus abans que s'escapin: normal 10, amb cara d'un Tibu 25 i daurat 50. Les bombes resten 30 i
          trenquen el combo.
        </p>
        <p className="muted small">45 segons · estrelles a {cfg.stars.join(' / ')} punts</p>
        <button className="btn btn-primary btn-big" onClick={start}>
          ▶ Comença
        </button>
        <button className="btn" onClick={onExit}>
          ← Tornar
        </button>
      </div>
    )

  const elapsed = ROUND_S - timeLeft
  return (
    <div className={`arc-game ${shake ? 'arc-shake' : ''}`}>
      <div className="arc-hud">
        <span className="arc-pill arc-pill-score">⭐ {score}</span>
        <span className="arc-pill">
          🔥 Combo {combo} (x{mult})
        </span>
        <span className={`arc-pill ${timeLeft <= 5 ? 'arc-pill-danger' : ''}`}>⏱️ {Math.ceil(timeLeft)}s</span>
      </div>
      <div className="arc-progress">
        <div style={{ width: `${(timeLeft / ROUND_S) * 100}%` }} />
      </div>
      <div className="arc-stage arc-stage-sky">
        {items.map((it) => {
          const x = Math.min(94, Math.max(6, it.x + Math.sin(elapsed * 1.7 + it.phase) * cfg.wind))
          return (
            <button
              key={it.id}
              className={`arc-balloon arc-balloon-${it.kind}`}
              style={{ left: `${x}%`, bottom: `${it.y}%`, width: cfg.size, height: cfg.size * 1.18 }}
              aria-label={it.kind === 'bomba' ? 'Bomba' : 'Globus'}
              onPointerDown={(e) => {
                e.preventDefault()
                pop(it)
              }}
            >
              <span
                className="arc-balloon-body"
                style={{ background: it.kind === 'daurat' ? 'radial-gradient(circle at 32% 28%, #fff7cc, #f5c84c 62%, #b8860b)' : it.kind === 'bomba' ? '#1f2430' : it.color }}
              >
                {it.kind === 'bomba' ? (
                  '💣'
                ) : it.kind === 'cara' && fun[it.funIndex] ? (
                  <Avatar member={fun[it.funIndex].member} size={Math.round(cfg.size * 0.62)} />
                ) : it.kind === 'daurat' ? (
                  '⭐'
                ) : (
                  ''
                )}
              </span>
              <span className="arc-balloon-string" />
            </button>
          )
        })}
        {pops.map((p) => (
          <span key={p.id} className={`arc-float-pop ${p.bad ? 'arc-pop-bad' : ''}`} style={{ left: `${p.x}%`, bottom: `${p.y}%` }}>
            {p.text}
          </span>
        ))}
      </div>
      <p className="muted small center">Rebenta cares i daurats 🎈 · Ni tocar les bombes 💣</p>
    </div>
  )
}
