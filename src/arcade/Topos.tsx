import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { starsFor, TOPOS_LEVELS, type GameResult, type MemberFun } from './logic'

type Kind = 'normal' | 'rei' | 'anti' | 'merit' | 'bomba'
interface Up {
  id: number
  kind: Kind
  fun: MemberFun | null
}
interface Pop {
  id: number
  hole: number
  text: string
  bad: boolean
}

const BASE: Record<Kind, number> = { normal: 10, rei: 25, anti: 20, merit: -20, bomba: -30 }
const ROUND_S = 30

export default function Topos({
  level,
  fun,
  onFinish,
  onExit,
}: {
  level: number
  fun: MemberFun[]
  onFinish: (r: GameResult) => void
  onExit: () => void
}) {
  const cfg = TOPOS_LEVELS[level - 1]
  const holes = cfg.cols * cfg.rows
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready')
  const [ups, setUps] = useState<(Up | null)[]>(Array(holes).fill(null))
  const [pops, setPops] = useState<Pop[]>([])
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_S)
  const [shake, setShake] = useState(false)
  const state = useRef({ score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, merits: 0, misses: 0, startedAt: 0 })
  const timers = useRef<number[]>([])
  const idRef = useRef(0)

  const mult = 1 + Math.min(3, Math.floor(combo / 5))

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  function pickFun(): { kind: Kind; fun: MemberFun } {
    const r = Math.random()
    const rei = fun.find((f) => f.reiFaltes)
    const merit = fun.find((f) => f.reiMerits)
    const anti = fun.find((f) => f.antiVigent)
    if (merit && r < 0.13) return { kind: 'merit', fun: merit }
    if (rei && r < 0.3) return { kind: 'rei', fun: rei }
    if (anti && r < 0.42) return { kind: 'anti', fun: anti }
    const pool = fun.filter((f) => !f.reiMerits)
    return { kind: 'normal', fun: pool[Math.floor(Math.random() * pool.length)] }
  }

  function spawn(current: (Up | null)[]) {
    const empty = current.map((u, i) => (u ? -1 : i)).filter((i) => i >= 0)
    const upCount = current.filter(Boolean).length
    if (!empty.length || upCount >= cfg.maxUp) return current
    const hole = empty[Math.floor(Math.random() * empty.length)]
    const isBomb = Math.random() < cfg.bombChance
    const picked = isBomb ? null : pickFun()
    const up: Up = { id: ++idRef.current, kind: isBomb ? 'bomba' : picked!.kind, fun: picked?.fun ?? null }
    const next = [...current]
    next[hole] = up
    const t = window.setTimeout(() => {
      setUps((cur) => {
        if (cur[hole]?.id !== up.id) return cur
        if (up.kind !== 'bomba' && up.kind !== 'merit') state.current.misses++
        const n = [...cur]
        n[hole] = null
        return n
      })
    }, cfg.visibleMs)
    timers.current.push(t)
    return next
  }

  function start() {
    state.current = { score: 0, combo: 0, bestCombo: 0, hits: 0, bombs: 0, merits: 0, misses: 0, startedAt: Date.now() }
    setScore(0)
    setCombo(0)
    setTimeLeft(ROUND_S)
    setUps(Array(holes).fill(null))
    setPops([])
    setPhase('playing')
    const spawnTimer = window.setInterval(() => setUps((cur) => spawn(cur)), cfg.spawnMs)
    const clock = window.setInterval(() => {
      const left = ROUND_S - (Date.now() - state.current.startedAt) / 1000
      setTimeLeft(Math.max(0, left))
      if (left <= 0) {
        clearInterval(spawnTimer)
        clearInterval(clock)
        finish()
      }
    }, 100)
    timers.current.push(spawnTimer, clock)
  }

  function finish() {
    setPhase('done')
    setUps(Array(holes).fill(null))
    const s = state.current
    const finalScore = Math.max(0, s.score)
    onFinish({
      score: finalScore,
      stars: starsFor(finalScore, cfg.stars),
      durationMs: Date.now() - s.startedAt,
      detail: { hits: s.hits, bombs: s.bombs, merits: s.merits, misses: s.misses, bestCombo: s.bestCombo },
      lines: [
        `🎯 ${s.hits} cops encertats · combo màxim x${1 + Math.min(3, Math.floor(s.bestCombo / 5))}`,
        `💣 ${s.bombs} bombes · ✨ ${s.merits} mèrits picats (això no es fa!)`,
        `👀 ${s.misses} se t'han escapat`,
      ],
    })
  }

  function hit(hole: number) {
    if (phase !== 'playing') return
    const up = ups[hole]
    if (!up) return
    const s = state.current
    const bad = up.kind === 'bomba' || up.kind === 'merit'
    const points = bad ? BASE[up.kind] : BASE[up.kind] * mult
    s.score += points
    if (bad) {
      s.combo = 0
      if (up.kind === 'bomba') s.bombs++
      else s.merits++
      setShake(true)
      window.setTimeout(() => setShake(false), 300)
    } else {
      s.hits++
      s.combo++
      s.bestCombo = Math.max(s.bestCombo, s.combo)
    }
    setScore(s.score)
    setCombo(s.combo)
    const pop: Pop = {
      id: ++idRef.current,
      hole,
      bad,
      text: up.kind === 'merit' ? 'Era un mèrit! -20' : `${points > 0 ? '+' : ''}${points}`,
    }
    setPops((p) => [...p, pop])
    window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== pop.id)), 750)
    setUps((cur) => {
      const n = [...cur]
      if (n[hole]?.id === up.id) n[hole] = null
      return n
    })
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🔨</div>
        <h2>Topos · Nivell {level}</h2>
        <p className="muted">
          Pica les cares que surtin dels forats. El <b>Rei de les faltes</b> val 25 i l'<b>anti-MVP vigent</b> 20.
          Compte: el daurat és el <b>Rei dels mèrits</b> i no es pica, i les bombes resten i trenquen el combo.
        </p>
        <p className="muted small">
          30 segons · estrelles a {cfg.stars.join(' / ')} punts
        </p>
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
        <span className="arc-pill">🔥 Combo {combo} (x{mult})</span>
        <span className={`arc-pill ${timeLeft <= 5 ? 'arc-pill-danger' : ''}`}>⏱️ {Math.ceil(timeLeft)}s</span>
      </div>
      <div className="arc-progress">
        <div style={{ width: `${(timeLeft / ROUND_S) * 100}%` }} />
      </div>
      <div className="arc-holes" style={{ gridTemplateColumns: `repeat(${cfg.cols}, 1fr)` }}>
        {ups.map((up, i) => (
          <button
            key={i}
            className="arc-hole"
            aria-label={up?.fun ? up.fun.name : 'Forat buit'}
            onPointerDown={(e) => {
              e.preventDefault()
              hit(i)
            }}
          >
            <span className="arc-pit" />
            {up && (
              <span className={`arc-up arc-up-${up.kind}`} key={up.id}>
                {up.kind === 'bomba' ? (
                  <span className="arc-bomb">💣</span>
                ) : (
                  <>
                    <Avatar member={up.fun!.member} size={cfg.cols === 4 ? 52 : 62} />
                    <span className="arc-up-name">{up.fun!.name}</span>
                    <span className="arc-up-tag">{up.fun!.etiqueta}</span>
                  </>
                )}
              </span>
            )}
            {pops
              .filter((p) => p.hole === i)
              .map((p) => (
                <span key={p.id} className={`arc-pop ${p.bad ? 'arc-pop-bad' : ''}`}>
                  {p.text}
                </span>
              ))}
          </button>
        ))}
      </div>
      <p className="muted small center">Pica el Rei de les faltes 👑 · No piquis el daurat ✨ ni les bombes 💣</p>
    </div>
  )
}
