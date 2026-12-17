// Policho: Missió Cervesa. Joc destacat de la Sala Arcade.
// Nivell 1: Bar Bufalvent (cerveses i roncoles, amics pringats).
// Nivell 2: discoteca WOW (només roncoles, vomitar = anar al lavabo).
// Nivell 3: barreja ràpida bar + WOW. Nivell 4: boss final contra en Pitu.
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '../components/Avatar'
import type { Member } from '../types'
import { POLICHO_LEVELS, starsFor, type GameProps, type MemberFun } from './logic'

type Kind = 'cervesa' | 'roncola' | 'aigua' | 'compte'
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

const ICON: Record<Kind, string> = { cervesa: '🍺', roncola: '🥃', aigua: '💧', compte: '🧾' }
const POINTS: Record<Kind, number> = { cervesa: 10, roncola: 20, aigua: -15, compte: -30 }
// La roncola omple l'estómac el doble que la cervesa
const STOMACH: Record<Kind, number> = { cervesa: 9, roncola: 18, aigua: -25, compte: 0 }

const FRIENDS = [
  { slug: 'marc', name: 'Marc Sierra', phrase: '¡El meu gorrooo! 🧢🤮' },
  { slug: 'bernat', name: 'Bernat', phrase: '¡Això no estava al pla! 🤮' },
  { slug: 'pena', name: 'Peña', phrase: '¡M’has batejat, cabró! 🤮' },
] as const

const genericMember = (slug: string, name: string): Member => ({
  id: slug,
  slug,
  name,
  nickname: null,
  photo_url: null,
  is_admin: false,
  active: true,
})

export default function Policho({ level, fun, onFinish, onExit }: GameProps) {
  const cfg = POLICHO_LEVELS[level - 1]
  const [phase, setPhase] = useState<'ready' | 'playing'>('ready')
  const [items, setItems] = useState<Falling[]>([])
  const [pops, setPops] = useState<Pop[]>([])
  const [x, setX] = useState(50)
  const [score, setScore] = useState(0)
  const [stomach, setStomach] = useState(0)
  const [timeLeft, setTimeLeft] = useState(cfg.seconds)
  const [phrase, setPhrase] = useState('')
  const [friendIdx, setFriendIdx] = useState(0)
  const [splashed, setSplashed] = useState<string | null>(null)
  const [bathroom, setBathroom] = useState(false)
  const [duel, setDuel] = useState({ policho: 0, pitu: 0 })
  const state = useRef({
    score: 0,
    stomach: 0,
    beers: 0,
    roncolas: 0,
    vomits: 0,
    splashed: [] as string[],
    dropped: 0,
    startedAt: 0,
    done: false,
    x: 50,
    stunnedUntil: 0,
    pituFloat: 0,
    pitu: 0,
    polichoDrinks: 0,
  })
  const timers = useRef<number[]>([])
  const idRef = useRef(0)

  const bySlug = (slug: string, name: string): MemberFun | { member: Member; name: string } =>
    fun.find((f) => f.member.slug === slug) ?? { member: genericMember(slug, name), name }
  const policho = bySlug('policho', 'Policho')
  // En Pitu és en Josep: foto real de la seva carta, nom visible «Pitu»
  const josep = bySlug('josep', 'Pitu')
  const pitu = { member: { ...josep.member, nickname: 'Pitu' }, name: 'Pitu' }
  const friend = FRIENDS[friendIdx % FRIENDS.length]
  const friendFun = bySlug(friend.slug, friend.name)

  useEffect(() => () => timers.current.forEach((t) => window.clearInterval(t)), [])

  function addPop(px: number, text: string, bad: boolean) {
    const p: Pop = { id: ++idRef.current, x: px, text, bad }
    setPops((cur) => [...cur, p])
    window.setTimeout(() => setPops((cur) => cur.filter((v) => v.id !== p.id)), 800)
  }

  function spawn() {
    const r = Math.random()
    let kind: Kind
    if (cfg.onlyRoncola) kind = r < 0.12 ? 'aigua' : r < 0.18 ? 'compte' : 'roncola'
    else kind = r < 0.1 ? 'compte' : r < 0.2 ? 'aigua' : r < 0.55 ? 'roncola' : 'cervesa'
    setItems((cur) => [...cur, { id: ++idRef.current, kind, x: 6 + Math.random() * 88, y: -6, spin: Math.random() * 40 - 20 }])
  }

  function vomit(now: number) {
    const s = state.current
    s.vomits++
    s.stomach = 0
    s.score = Math.max(0, s.score - 20)
    setStomach(0)
    setScore(s.score)
    if (cfg.bathroom) {
      s.stunnedUntil = now + 3000
      setBathroom(true)
      setPhrase('🚪 ¡Ocupat! ¡Un momentooo! 🤮')
      window.setTimeout(() => setBathroom(false), 3000)
    } else {
      s.stunnedUntil = now + 2000
      const f = FRIENDS[Math.floor((now - s.startedAt) / 7000) % FRIENDS.length]
      if (!s.splashed.includes(f.name)) s.splashed.push(f.name)
      setSplashed(f.slug)
      setPhrase(`${f.name}: ${f.phrase}`)
      window.setTimeout(() => setSplashed(null), 2200)
    }
  }

  function finish() {
    if (state.current.done) return
    state.current.done = true
    timers.current.forEach((t) => window.clearInterval(t))
    const s = state.current
    const wonBoss = cfg.boss && s.polichoDrinks > s.pitu
    const finalScore = Math.max(0, s.score + (wonBoss ? 150 : 0))
    const lines = [
      `🍺 ${s.beers} cerveses · 🥃 ${s.roncolas} roncoles · 🤮 ${s.vomits} vomitades`,
    ]
    if (s.splashed.length) lines.push(`💦 Pringats: ${s.splashed.join(', ')}`)
    if (cfg.boss)
      lines.push(
        wonBoss
          ? `🏆 Duel guanyat: Policho ${s.polichoDrinks} — ${s.pitu} Pitu. ¡El boss ha caigut!`
          : `💀 Duel perdut: Policho ${s.polichoDrinks} — ${s.pitu} Pitu. En Pitu continua dempeus.`,
      )
    onFinish({
      score: finalScore,
      stars: starsFor(finalScore, cfg.stars),
      durationMs: Date.now() - s.startedAt,
      detail: {
        beers: s.beers,
        roncolas: s.roncolas,
        vomits: s.vomits,
        splashed: s.splashed,
        dropped: s.dropped,
        ...(cfg.boss ? { duel: { policho: s.polichoDrinks, pitu: s.pitu } } : {}),
      },
      lines,
    })
  }

  function start() {
    state.current = {
      score: 0,
      stomach: 0,
      beers: 0,
      roncolas: 0,
      vomits: 0,
      splashed: [],
      dropped: 0,
      startedAt: Date.now(),
      done: false,
      x: 50,
      stunnedUntil: 0,
      pituFloat: 0,
      pitu: 0,
      polichoDrinks: 0,
    }
    setScore(0)
    setStomach(0)
    setX(50)
    setTimeLeft(cfg.seconds)
    setItems([])
    setPops([])
    setPhrase('')
    setSplashed(null)
    setBathroom(false)
    setDuel({ policho: 0, pitu: 0 })
    setPhase('playing')
    spawn()
    const spawner = window.setInterval(spawn, cfg.spawnMs)
    let last = Date.now()
    const ticker = window.setInterval(() => {
      const now = Date.now()
      const dt = (now - last) / 1000
      last = now
      const s = state.current
      const elapsed = (now - s.startedAt) / 1000
      const left = cfg.seconds - elapsed
      setTimeLeft(Math.max(0, left))
      setFriendIdx(Math.floor(elapsed / 7))
      if (left <= 0) {
        finish()
        return
      }
      if (cfg.boss) {
        // En Pitu beu sol, cada cop més ràpid; si en Policho és al lavabo, ell continua
        s.pituFloat += dt * (0.42 + elapsed / cfg.seconds / 2)
        const pituNow = Math.floor(s.pituFloat)
        if (pituNow !== s.pitu) {
          s.pitu = pituNow
          setDuel({ policho: s.polichoDrinks, pitu: s.pitu })
        }
      }
      const stunned = now < s.stunnedUntil
      setItems((cur) => {
        const next: Falling[] = []
        for (const it of cur) {
          const moved = { ...it, y: it.y + cfg.speed * dt }
          if (moved.y >= 86) {
            const caught = !stunned && Math.abs(moved.x - s.x) <= 13
            if (caught) {
              const points = POINTS[moved.kind]
              s.score = Math.max(0, s.score + points)
              s.stomach = Math.min(100, Math.max(0, s.stomach + STOMACH[moved.kind]))
              if (moved.kind === 'cervesa') s.beers++
              if (moved.kind === 'roncola') {
                s.roncolas++
                if (cfg.boss) {
                  s.polichoDrinks++
                  setDuel({ policho: s.polichoDrinks, pitu: s.pitu })
                }
              }
              setScore(s.score)
              setStomach(s.stomach)
              addPop(moved.x, `${points > 0 ? '+' : ''}${points} ${ICON[moved.kind]}`, points < 0)
              if (s.stomach >= 100) vomit(now)
              else if (s.stomach >= 75) setPhrase('🥴 «Crec que ve…»')
            } else if (moved.kind === 'cervesa' || moved.kind === 'roncola') {
              s.dropped++
            }
          } else next.push(moved)
        }
        return next
      })
    }, 50)
    timers.current.push(spawner, ticker)
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (phase !== 'playing' || Date.now() < state.current.stunnedUntil) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100))
    state.current.x = nx
    setX(nx)
  }

  if (phase === 'ready')
    return (
      <div className="arc-card arc-center">
        <div className="arc-big">🍺</div>
        <h2>
          Policho: Missió Cervesa · Nivell {level}
        </h2>
        <p className="arc-policho-place">{cfg.place}</p>
        <p className="muted">{cfg.desc}</p>
        <p className="muted small">
          {cfg.seconds} segons · estrelles a {cfg.stars.join(' / ')} punts · la roncola 🥃 val +20 i omple l’estómac el
          doble que la cervesa 🍺
        </p>
        <button className="btn btn-primary btn-big" onClick={start}>
          ▶ ¡A beure!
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
        <span className={`arc-pill ${timeLeft <= 5 ? 'arc-pill-danger' : ''}`}>⏱️ {Math.ceil(timeLeft)}s</span>
        {cfg.boss && (
          <span className="arc-pill arc-pill-duel">
            🥃 POLICHO {duel.policho} — {duel.pitu} PITU
          </span>
        )}
      </div>
      <div className="arc-policho-stomach" aria-label="Estómac d’en Policho">
        <span>🤢 Estómac</span>
        <div className="arc-progress arc-progress-stomach">
          <div style={{ width: `${stomach}%` }} />
        </div>
        <span>{Math.round(stomach)}%</span>
      </div>
      <div
        className={`arc-stage ${cfg.bathroom ? 'arc-stage-wow' : 'arc-stage-bar'}`}
        onPointerDown={(e) => {
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') move(e)
        }}
      >
        <div className="arc-policho-sign">{cfg.place}</div>
        {cfg.bathroom && <div className="arc-policho-wc">🚪 WC</div>}
        {items.map((it) => (
          <span
            key={it.id}
            className="arc-falling"
            style={{ left: `${it.x}%`, top: `${it.y}%`, transform: `translate(-50%, -50%) rotate(${it.spin}deg)` }}
          >
            {ICON[it.kind]}
          </span>
        ))}
        {!cfg.bathroom && (
          <div className={`arc-policho-friend ${splashed === friend.slug ? 'arc-policho-splashed' : ''}`}>
            <Avatar member={friendFun.member} size={44} />
            <span>{friend.name}</span>
            {splashed === friend.slug && <span className="arc-policho-splash">🤮💦</span>}
          </div>
        )}
        {cfg.boss && (
          <div className="arc-policho-boss">
            <Avatar member={pitu.member} size={52} />
            <span>👑 Pitu · {duel.pitu} 🥃</span>
          </div>
        )}
        <div className="arc-catcher arc-policho" style={{ left: `${bathroom ? 88 : x}%` }}>
          <Avatar member={policho.member} size={54} />
          <span className="arc-basket">{bathroom ? '🤮' : stomach >= 75 ? '🥴' : '🍺'}</span>
          <span className="arc-up-name">Policho</span>
        </div>
        {pops.map((p) => (
          <span key={p.id} className={`arc-float-pop arc-catch-pop ${p.bad ? 'arc-pop-bad' : ''}`} style={{ left: `${p.x}%` }}>
            {p.text}
          </span>
        ))}
      </div>
      {phrase && <p className="arc-policho-phrase">{phrase}</p>}
      <p className="muted small center">
        Arrossega en Policho per beure 🍺🥃 · Evita l’aigua 💧 i el compte 🧾
        {cfg.bathroom ? ' · Si vomita, cap al lavabo 🚪' : ' · Si vomita, algú quedarà pringat 🤮'}
      </p>
    </div>
  )
}
