import { useEffect, useRef, useState } from 'react'
import { VOL_LEVELS, starsFor, type GameProps } from './logic'

const W = 360
const H = 480
const PLAYER_X = 78
const R = 17
const ROUND_S = 90

interface Pipe {
  x: number
  gapY: number
  passed: boolean
  coin: boolean
  coinTaken: boolean
}

export default function Vol({ level, fun, onFinish, onExit }: GameProps) {
  const cfg = VOL_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready')
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(ROUND_S)
  const [pilotIndex] = useState(() => Math.floor(Math.random() * Math.max(1, fun.length)))
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef(0)
  const state = useRef({ y: H / 2, vy: 0, pipes: [] as Pipe[], score: 0, passed: 0, coins: 0, startedAt: 0, last: 0, done: false })
  const pilot = fun[pilotIndex]

  useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  function finish(crashed: boolean) {
    if (state.current.done) return
    state.current.done = true
    cancelAnimationFrame(rafRef.current)
    const s = state.current
    const finalScore = Math.max(0, s.score)
    onFinish({
      score: finalScore,
      stars: starsFor(finalScore, cfg.stars),
      durationMs: Date.now() - s.startedAt,
      detail: { passed: s.passed, coins: s.coins, crashed },
      lines: [
        crashed ? '💥 T\'has estavellat. El Tibu està bé, l\'orgull no tant.' : '🏁 Has aguantat els 90 segons sencers!',
        `🚪 ${s.passed} obstacles superats · 🪙 ${s.coins} monedes`,
      ],
    })
  }

  function draw(img: HTMLImageElement | null) {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const s = state.current
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#1b2452')
    sky.addColorStop(1, '#0d3b4c')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    for (let i = 0; i < 36; i++) {
      const x = (i * 53 + ((Date.now() / 90) % 53)) % W
      ctx.fillRect(W - x, (i * 37) % 300, 2, 2)
    }
    for (const p of s.pipes) {
      const gapTop = p.gapY - cfg.gap / 2
      const gapBottom = p.gapY + cfg.gap / 2
      ctx.fillStyle = '#14532d'
      ctx.strokeStyle = '#22c55e'
      ctx.lineWidth = 3
      ctx.fillRect(p.x, 0, 58, gapTop)
      ctx.strokeRect(p.x, -3, 58, gapTop + 3)
      ctx.fillRect(p.x, gapBottom, 58, H - gapBottom - 34)
      ctx.strokeRect(p.x, gapBottom, 58, H - gapBottom - 31)
      ctx.font = '22px serif'
      ctx.fillText('🦈', p.x + 17, Math.max(26, gapTop - 10))
      ctx.fillText('🦈', p.x + 17, Math.min(H - 44, gapBottom + 30))
      if (p.coin && !p.coinTaken) {
        ctx.font = '26px serif'
        ctx.fillText('🪙', p.x + 16, p.gapY + 9)
      }
    }
    ctx.fillStyle = '#123524'
    ctx.fillRect(0, H - 34, W, 34)
    ctx.fillStyle = '#22c55e'
    ctx.fillRect(0, H - 34, W, 5)
    ctx.save()
    ctx.translate(PLAYER_X, s.y)
    ctx.rotate(Math.max(-0.45, Math.min(0.75, s.vy / 620)))
    ctx.beginPath()
    ctx.arc(0, 0, R + 3, 0, Math.PI * 2)
    ctx.fillStyle = '#f5c84c'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, R, 0, Math.PI * 2)
    ctx.clip()
    if (img) ctx.drawImage(img, -R, -R, R * 2, R * 2)
    else {
      ctx.fillStyle = '#7c3aed'
      ctx.fillRect(-R, -R, R * 2, R * 2)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 19px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText((pilot?.name ?? '?').slice(0, 1).toUpperCase(), 0, 7)
    }
    ctx.restore()
  }

  function start() {
    const img = pilot?.member.photo_url ? new Image() : null
    if (img && pilot) {
      img.crossOrigin = 'anonymous'
      img.src = pilot.member.photo_url ?? ''
    }
    state.current = {
      y: H / 2,
      vy: -cfg.flap * 0.55,
      pipes: [{ x: W + 90, gapY: 150 + Math.random() * 180, passed: false, coin: true, coinTaken: false }],
      score: 0,
      passed: 0,
      coins: 0,
      startedAt: Date.now(),
      last: performance.now(),
      done: false,
    }
    setScore(0)
    setTimeLeft(ROUND_S)
    setPhase('playing')
    const loop = (t: number) => {
      const s = state.current
      if (s.done) return
      const dt = Math.min(0.033, (t - s.last) / 1000)
      s.last = t
      const left = ROUND_S - (Date.now() - s.startedAt) / 1000
      setTimeLeft(Math.max(0, left))
      if (left <= 0) {
        draw(img)
        finish(false)
        return
      }
      s.vy += cfg.gravity * dt
      s.y += s.vy * dt
      for (const p of s.pipes) {
        p.x -= cfg.speed * dt
        if (!p.passed && p.x + 58 < PLAYER_X - R) {
          p.passed = true
          s.passed++
          s.score += 10
          setScore(s.score)
        }
        if (p.coin && !p.coinTaken && Math.abs(p.x + 29 - PLAYER_X) < 30 && Math.abs(p.gapY - s.y) < 34) {
          p.coinTaken = true
          s.coins++
          s.score += 5
          setScore(s.score)
        }
      }
      s.pipes = s.pipes.filter((p) => p.x > -80)
      const lastPipe = s.pipes[s.pipes.length - 1]
      if (!lastPipe || lastPipe.x < W - cfg.spacing) {
        s.pipes.push({
          x: W + 30,
          gapY: 105 + Math.random() * (H - 245),
          passed: false,
          coin: Math.random() < 0.75,
          coinTaken: false,
        })
      }
      const hitPipe = s.pipes.some(
        (p) =>
          PLAYER_X + R - 4 > p.x &&
          PLAYER_X - R + 4 < p.x + 58 &&
          (s.y - R + 4 < p.gapY - cfg.gap / 2 || s.y + R - 4 > p.gapY + cfg.gap / 2),
      )
      draw(img)
      if (hitPipe || s.y + R >= H - 34 || s.y - R <= 0) {
        finish(true)
        return
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
  }

  function flap() {
    if (phase !== 'playing' || state.current.done) return
    state.current.vy = -cfg.flap
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🪽</div>
        <h2>Vol · Nivell {level}</h2>
        <p className="muted">
          Toca per fer pujar {pilot ? <b>{pilot.name}</b> : 'el Tibu'} i passa entre els obstacles: cada obstacle val 10
          i cada moneda 5. Si xoques, s'acaba.
        </p>
        <p className="muted small">Màxim 90 segons · estrelles a {cfg.stars.join(' / ')} punts</p>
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
        <span className="arc-pill arc-pill-score">⭐ {score}</span>
        <span className="arc-pill">🪽 {pilot?.name ?? 'Tibu'}</span>
        <span className={`arc-pill ${timeLeft <= 5 ? 'arc-pill-danger' : ''}`}>⏱️ {Math.ceil(timeLeft)}s</span>
      </div>
      <div className="arc-progress">
        <div style={{ width: `${(timeLeft / ROUND_S) * 100}%` }} />
      </div>
      <canvas
        ref={canvasRef}
        className="arc-vol-canvas"
        width={W}
        height={H}
        aria-label="Joc Vol: toca per pujar"
        onPointerDown={(e) => {
          e.preventDefault()
          flap()
        }}
      />
      <p className="muted small center">Toca per pujar 🪽 · No toquis els taurons 🦈</p>
    </div>
  )
}
