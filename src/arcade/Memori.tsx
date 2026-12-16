import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { fraseMemori, MEMORI_LEVELS, shuffle, starsFor, type GameResult, type MemberFun } from './logic'

interface Card {
  id: number
  fun: MemberFun
}

export default function Memori({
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
  const cfg = MEMORI_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'peek' | 'playing' | 'done'>('ready')
  const [cards, setCards] = useState<Card[]>([])
  const [open, setOpen] = useState<number[]>([])
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [moves, setMoves] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [frase, setFrase] = useState('')
  const state = useRef({ startedAt: 0, moves: 0, streak: 0, bestStreak: 0, comboBonus: 0, lock: false })
  const timers = useRef<number[]>([])

  const pairs = Math.min(cfg.pairs, fun.length)
  const totalPairs = useMemo(() => pairs, [pairs])

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  function start() {
    const chosen = shuffle(fun).slice(0, pairs)
    setCards(shuffle(chosen.flatMap((f, i) => [{ id: i * 2, fun: f }, { id: i * 2 + 1, fun: f }])))
    setOpen([])
    setMatched(new Set())
    setMoves(0)
    setSeconds(0)
    setFrase('Memoritza les cares… 👀')
    state.current = { startedAt: 0, moves: 0, streak: 0, bestStreak: 0, comboBonus: 0, lock: true }
    setPhase('peek')
    timers.current.push(
      window.setTimeout(() => {
        state.current.startedAt = Date.now()
        state.current.lock = false
        setFrase('')
        setPhase('playing')
        const clock = window.setInterval(() => {
          if (state.current.startedAt) setSeconds(Math.floor((Date.now() - state.current.startedAt) / 1000))
        }, 500)
        timers.current.push(clock)
      }, cfg.peekMs),
    )
  }

  function finish(matchedCount: number) {
    const s = state.current
    const elapsed = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000))
    const timeBonus = Math.max(0, (cfg.parSeconds - elapsed) * 5)
    const score = Math.max(0, matchedCount * 100 + timeBonus + s.comboBonus - Math.max(0, s.moves - matchedCount) * 5)
    setPhase('done')
    onFinish({
      score,
      stars: starsFor(score, cfg.stars),
      durationMs: Date.now() - s.startedAt,
      detail: { moves: s.moves, seconds: elapsed, pairs: matchedCount, bestStreak: s.bestStreak },
      lines: [
        `🧠 ${matchedCount} parelles en ${s.moves} moviments i ${elapsed}s`,
        `🔥 Ratxa màxima d'encerts seguits: ${s.bestStreak}`,
        `⏱️ Bonus de temps: +${timeBonus}`,
      ],
    })
  }

  function flip(card: Card) {
    const s = state.current
    if (phase !== 'playing' || s.lock || matched.has(card.fun.member.id) || open.includes(card.id)) return
    const next = [...open, card.id]
    setOpen(next)
    if (next.length < 2) return
    s.moves++
    setMoves(s.moves)
    const [a, b] = next.map((id) => cards.find((c) => c.id === id)!)
    if (a.fun.member.id === b.fun.member.id) {
      s.streak++
      s.bestStreak = Math.max(s.bestStreak, s.streak)
      if (s.streak > 1) s.comboBonus += (s.streak - 1) * 20
      const newMatched = new Set(matched)
      newMatched.add(a.fun.member.id)
      setMatched(newMatched)
      setOpen([])
      setFrase(fraseMemori(a.fun))
      if (newMatched.size >= totalPairs) timers.current.push(window.setTimeout(() => finish(newMatched.size), 650))
    } else {
      s.streak = 0
      s.lock = true
      timers.current.push(
        window.setTimeout(() => {
          setOpen([])
          s.lock = false
        }, 750),
      )
    }
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🃏</div>
        <h2>Memori · Nivell {level}</h2>
        <p className="muted">
          Troba les parelles de cares dels Tibus. Primer les veuràs uns segons; després, a recordar. Encerts seguits
          donen bonus, i cada parella porta la seva gràcia del dossier.
        </p>
        <p className="muted small">
          {pairs} parelles · estrelles a {cfg.stars.join(' / ')} punts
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
    <div className="arc-game">
      <div className="arc-hud">
        <span className="arc-pill arc-pill-score">
          🃏 {matched.size}/{totalPairs}
        </span>
        <span className="arc-pill">👆 {moves} moviments</span>
        <span className="arc-pill">⏱️ {seconds}s</span>
      </div>
      <div className="arc-frase" aria-live="polite">
        {frase || ' '}
      </div>
      <div className="arc-memory" style={{ gridTemplateColumns: `repeat(${cfg.cols}, 1fr)` }}>
        {cards.map((card) => {
          const isOpen = phase === 'peek' || open.includes(card.id) || matched.has(card.fun.member.id)
          const isMatched = matched.has(card.fun.member.id)
          return (
            <button
              key={card.id}
              className={`arc-mem-card ${isOpen ? 'open' : ''} ${isMatched ? 'matched' : ''}`}
              aria-label={isOpen ? card.fun.name : 'Carta girada'}
              onPointerDown={(e) => {
                e.preventDefault()
                flip(card)
              }}
            >
              <span className="arc-mem-inner">
                <span className="arc-mem-back">🦈</span>
                <span className="arc-mem-front">
                  <Avatar member={card.fun.member} size={cfg.cols === 3 ? 58 : 46} />
                  <span className="arc-up-name">{card.fun.name}</span>
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
