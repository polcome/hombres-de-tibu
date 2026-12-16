import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { ATRAPA_LEVELS, starsFor, type GameProps } from './logic'

type Kind = 'moneda' | 'merit' | 'daurat' | 'bomba'
interface Falling {
  id: number
  kind: Kind
  x: number
  y: number
  spin: number
}
interface Pop {
  id: number
  x: number
  text: string
  bad: boolean
}

const ICON: Record<Kind, string> = { moneda: '🪙', merit: '💎', daurat: '⭐', bomba: '💣' }
const BASE: Record<Kind, number> = { moneda: 10, merit: 15, daurat: 30, bomba: -20 }
const ROUND_S = 45

export default function Atrapa({ level, fun, onFinish, onExit }: GameProps) {
  const cfg = ATRAPA_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready')
  const [items, setItems] = useState<Falling[]>([])
  const [pops, setPops] = useState<Pop[]>([])
  const [catcherX, setCatcherX] = useState(50)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_S)
  const [shake, setShake] = useState(false)
  const [catcherIndex] = useState(() => Math.floor(Math.random() * Math.max(1, fun.length)))
  const state = useRef({ score: 0, combo: 0, bestCombo: 0, caught: 0, bombs: 0, dropped: 0, startedAt: 0, done: false, catcherX: 50 })
  const timers = useRef<number[]>([])
  const idRef = useRef(0)
  const mult = 1 + Math.min(3, Math.floor(combo / 5))

  useEffect(() => () => timers.current.forEach((t) => window.clearInterval(t)), [])

  function spawn() {
    const r = Math.random()
    const kind: Kind = r < cfg.bombChance ? 'bomba' : r < cfg.bombChance + 0.08 ? 'daurat' : r < cfg.bombChance + 0.3 ? 'merit' : 'moneda'
    setItems((cur) => [...cur, { id: ++idRef.current, kind, x: 6 + Math.random() * 88, y: -6, spin: Math.random() * 360 }])
  }

  function addPop(x: number, text: string, bad: boolean) {
    const p: Pop = { id: ++idRef.current, x, text, bad }
    setPops((cur) => [...cur, p])
    window.setTimeout(() => setPops((cur) => cur.filter((v) => v.id !== p.id)), 700)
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
      detail: { caught: s.caught, bombs: s.bombs, dropped: s.dropped, bestCombo: s.bestCombo },
      lines: [
        `🧺 ${s.caught} coses atrapades · combo màxim x${1 + Math.min(3, Math.floor(s.bestCombo / 5))}`,
        `💣 ${s.bombs} bombes · 👀 ${s.dropped} han tocat a terra`,
      ],
    })
  }

  function start() {
    state.current = { score: 0, combo: 0, bestCombo: 0, caught: 0, bombs: 0, dropped: 0, startedAt: Date.now(), done: false, catcherX: 50 }
    setScore(0)
    setCombo(0)
    setCatcherX(50)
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
        const next: Falling[] = []
        for (const it of cur) {
          const moved = { ...it, y: it.y + cfg.speed * dt, spin: it.spin + 90 * dt }
          if (moved.y >= 88) {
            const caught = Math.abs(moved.x - state.current.catcherX) <= 12
            const s = state.current
            if (caught) {
              const bad = moved.kind === 'bomba'
              const points = bad ? BASE.bomba : BASE[moved.kind] * (1 + Math.min(3, Math.floor(s.combo / 5)))
              s.score += points
              if (bad) {
                s.bombs++
                s.combo = 0
                setShake(true)
                window.setTimeout(() => setShake(false), 300)
              } else {
                s.caught++
                s.combo++
                s.bestCombo = Math.max(s.bestCombo, s.combo)
              }
              setScore(s.score)
              setCombo(s.combo)
              addPop(moved.x, `${points > 0 ? '+' : ''}${points}`, bad)
            } else if (moved.kind !== 'bomba') {
              s.dropped++
              s.combo = 0
              setCombo(0)
            }
          } else next.push(moved)
        }
        return next
      })
    }, 50)
    timers.current.push(spawner, ticker)
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (phase !== 'playing') return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100))
    state.current.catcherX = x
    setCatcherX(x)
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🧺</div>
        <h2>Atrapa · Nivell {level}</h2>
        <p className="muted">
          Arrossega el Tibu per atrapar monedes, mèrits i estrelles. Les bombes resten 20 i si una cosa bona toca a
          terra, perds el combo.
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

  const catcher = fun[catcherIndex]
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
      <div
        className="arc-stage arc-stage-catch"
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') move(e)
        }}
      >
        {items.map((it) => (
          <span
            key={it.id}
            className={`arc-falling arc-falling-${it.kind}`}
            style={{ left: `${it.x}%`, top: `${it.y}%`, transform: `translate(-50%, -50%) rotate(${it.spin}deg)` }}
          >
            {ICON[it.kind]}
          </span>
        ))}
        <div className="arc-catcher" style={{ left: `${catcherX}%` }}>
          {catcher && <Avatar member={catcher.member} size={48} />}
          <span className="arc-basket">🧺</span>
          {catcher && <span className="arc-up-name">{catcher.name}</span>}
        </div>
        {pops.map((p) => (
          <span key={p.id} className={`arc-float-pop arc-catch-pop ${p.bad ? 'arc-pop-bad' : ''}`} style={{ left: `${p.x}%` }}>
            {p.text}
          </span>
        ))}
      </div>
      <p className="muted small center">Arrossega per moure la cistella 🧺 · Les bombes, que caiguin 💣</p>
    </div>
  )
}
