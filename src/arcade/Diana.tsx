import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { DIANA_LEVELS, starsFor, type GameProps } from './logic'

type Kind = 'normal' | 'daurada' | 'bomba'
interface Target {
  id: number
  kind: Kind
  funIndex: number
  x: number
  y: number
  bornAt: number
}
interface Pop {
  id: number
  x: number
  y: number
  text: string
  bad: boolean
}

const ROUND_S = 30

export default function Diana({ level, fun, onFinish, onExit }: GameProps) {
  const cfg = DIANA_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready')
  const [targets, setTargets] = useState<Target[]>([])
  const [pops, setPops] = useState<Pop[]>([])
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_S)
  const [now, setNow] = useState(0)
  const [shake, setShake] = useState(false)
  const state = useRef({ score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, misses: 0, expired: 0, startedAt: 0, done: false })
  const timers = useRef<number[]>([])
  const idRef = useRef(0)
  const mult = 1 + Math.min(3, Math.floor(combo / 5))

  useEffect(() => () => timers.current.forEach((t) => window.clearInterval(t)), [])

  function spawn() {
    setTargets((cur) => {
      if (cur.length >= cfg.maxUp) return cur
      const r = Math.random()
      const kind: Kind = r < cfg.bombChance ? 'bomba' : r < cfg.bombChance + 0.1 ? 'daurada' : 'normal'
      return [
        ...cur,
        {
          id: ++idRef.current,
          kind,
          funIndex: Math.floor(Math.random() * Math.max(1, fun.length)),
          x: 10 + Math.random() * 80,
          y: 10 + Math.random() * 78,
          bornAt: Date.now(),
        },
      ]
    })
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
      detail: { hits: s.hits, bombs: s.bombs, misses: s.misses, expired: s.expired, bestCombo: s.bestCombo },
      lines: [
        `🎯 ${s.hits} dianes tocades · combo màxim x${1 + Math.min(3, Math.floor(s.bestCombo / 5))}`,
        `💣 ${s.bombs} bombes · 👀 ${s.expired} han desaparegut · 🕳️ ${s.misses} tocs al buit`,
      ],
    })
  }

  function start() {
    state.current = { score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, misses: 0, expired: 0, startedAt: Date.now(), done: false }
    setScore(0)
    setCombo(0)
    setTimeLeft(ROUND_S)
    setTargets([])
    setPops([])
    setPhase('playing')
    spawn()
    const spawner = window.setInterval(spawn, cfg.spawnMs)
    const ticker = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      const left = ROUND_S - (t - state.current.startedAt) / 1000
      setTimeLeft(Math.max(0, left))
      if (left <= 0) {
        finish()
        return
      }
      setTargets((cur) => {
        const alive = cur.filter((x) => t - x.bornAt < cfg.lifeMs)
        const gone = cur.filter((x) => t - x.bornAt >= cfg.lifeMs && x.kind !== 'bomba')
        if (gone.length) {
          state.current.expired += gone.length
          state.current.combo = 0
          setCombo(0)
        }
        return alive
      })
    }, 50)
    timers.current.push(spawner, ticker)
  }

  function addPop(x: number, y: number, text: string, bad: boolean) {
    const p: Pop = { id: ++idRef.current, x, y, text, bad }
    setPops((cur) => [...cur, p])
    window.setTimeout(() => setPops((cur) => cur.filter((v) => v.id !== p.id)), 700)
  }

  function hit(target: Target) {
    if (phase !== 'playing' || state.current.done) return
    const s = state.current
    const ageRatio = Math.min(1, ((now || target.bornAt) - target.bornAt) / cfg.lifeMs)
    const bad = target.kind === 'bomba'
    const base = target.kind === 'daurada' ? 30 : 10 + Math.round(20 * ageRatio)
    const points = bad ? -30 : base * mult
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
    setTargets((cur) => cur.filter((x) => x.id !== target.id))
    addPop(target.x, target.y, `${points > 0 ? '+' : ''}${points}`, bad)
  }

  function miss(e: React.PointerEvent<HTMLDivElement>) {
    if (phase !== 'playing' || state.current.done) return
    const rect = e.currentTarget.getBoundingClientRect()
    const s = state.current
    s.misses++
    s.combo = 0
    s.score -= 5
    setScore(s.score)
    setCombo(0)
    addPop(((e.clientX - rect.left) / rect.width) * 100, 100 - ((e.clientY - rect.top) / rect.height) * 100, '-5', true)
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🎯</div>
        <h2>Diana · Nivell {level}</h2>
        <p className="muted">
          Toca les dianes abans que desapareguin: com més petita, més punts. La daurada val 30. Les bombes resten 30 i
          tocar el buit resta 5.
        </p>
        <p className="muted small">30 segons · estrelles a {cfg.stars.join(' / ')} punts</p>
        <button className="btn btn-primary btn-big" onClick={start}>
          ▶ Comença
        </button>
        <button className="btn" onClick={onExit}>
          ← Tornar
        </button>
      </div>
    )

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
        className="arc-stage arc-stage-range"
        onPointerDown={(e) => {
          e.preventDefault()
          miss(e)
        }}
      >
        {targets.map((t) => {
          const ageRatio = Math.min(1, Math.max(0, (now - t.bornAt) / cfg.lifeMs))
          const size = Math.round(86 - 46 * ageRatio)
          return (
            <button
              key={t.id}
              className={`arc-target arc-target-${t.kind}`}
              style={{ left: `${t.x}%`, top: `${t.y}%`, width: size, height: size }}
              aria-label={t.kind === 'bomba' ? 'Bomba' : 'Diana'}
              onPointerDown={(e) => {
                e.preventDefault()
                e.stopPropagation()
                hit(t)
              }}
            >
              {t.kind === 'bomba' ? (
                '💣'
              ) : t.kind === 'daurada' ? (
                '⭐'
              ) : fun[t.funIndex] ? (
                <Avatar member={fun[t.funIndex].member} size={Math.max(24, Math.round(size * 0.58))} />
              ) : (
                '🎯'
              )}
            </button>
          )
        })}
        {pops.map((p) => (
          <span key={p.id} className={`arc-float-pop ${p.bad ? 'arc-pop-bad' : ''}`} style={{ left: `${p.x}%`, bottom: `${p.y}%` }}>
            {p.text}
          </span>
        ))}
      </div>
      <p className="muted small center">Espera que s'encongeixi per guanyar més 🎯 · Ni bombes ni tocs al buit</p>
    </div>
  )
}
