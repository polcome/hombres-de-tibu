// Sala Arcade: jocs d'habilitat amb les cares dels membres.
// Entrada discreta des de la barra de dalt (🕹️, al costat de Kings).
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Avatar } from '../components/Avatar'
import { useStore } from '../store'
import type { ArcadeGame } from '../types'
import Policho from '../arcade/Policho'
import Topos from '../arcade/Topos'
import Memori from '../arcade/Memori'
import Globus from '../arcade/Globus'
import Diana from '../arcade/Diana'
import Atrapa from '../arcade/Atrapa'
import Vol from '../arcade/Vol'
import { bestOf, levelUnlocked, memberFun, ranking, type GameProps, type GameResult } from '../arcade/logic'
import type { ComponentType } from 'react'
import '../arcade/arcade.css'

const GAMES: { id: ArcadeGame; icon: string; name: string; desc: string; component: ComponentType<GameProps> }[] = [
  { id: 'policho', icon: '🍺', name: 'Policho: Missió Cervesa', desc: 'Del Bar Bufalvent a la discoteca WOW contra el boss Pitu. Cerveses, roncoles i vomitades amb víctimes.', component: Policho },
  { id: 'topos', icon: '🔨', name: 'Topos', desc: 'Pica les cares que surtin. El Rei de les faltes val or; el dels mèrits, ni tocar-lo.', component: Topos },
  { id: 'memori', icon: '🃏', name: 'Memori', desc: 'Parelles de cares amb les gràcies del dossier de cadascú.', component: Memori },
  { id: 'globus', icon: '🎈', name: 'Globus', desc: 'Rebenta globus abans que s\'escapin. Les bombes, ni mirar-les.', component: Globus },
  { id: 'diana', icon: '🎯', name: 'Diana', desc: 'Punteria i reflexos: toca les dianes abans que desapareguin.', component: Diana },
  { id: 'atrapa', icon: '🧺', name: 'Atrapa', desc: 'Arrossega la cistella i atrapa tot el que cau, menys les bombes.', component: Atrapa },
  { id: 'vol', icon: '🪽', name: 'Vol', desc: 'Toca per pujar i passa entre els obstacles sense estavellar-te.', component: Vol },
]

const stars = (n: number) => '⭐'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n))

export default function Arcade() {
  const { db, me, reload } = useStore()
  const fun = useMemo(() => memberFun(db), [db])
  const [playing, setPlaying] = useState<{ game: ArcadeGame; level: number } | null>(null)
  const [result, setResult] = useState<(GameResult & { game: ArcadeGame; level: number; saved: boolean; warning: string }) | null>(null)
  const [round, setRound] = useState(0)

  async function onFinish(game: ArcadeGame, level: number, r: GameResult) {
    let saved = false
    let warning = ''
    if (me) {
      try {
        await api.submitArcadeScore({
          game,
          level,
          score: r.score,
          stars: r.stars,
          duration_ms: r.durationMs,
          detail: r.detail,
        })
        saved = true
        await reload()
      } catch (e) {
        warning = (e as Error).message
      }
    } else {
      warning = 'Entra per guardar les puntuacions'
    }
    setResult({ ...r, game, level, saved, warning })
    setPlaying(null)
  }

  if (playing) {
    const props = {
      level: playing.level,
      fun,
      onFinish: (r: GameResult) => onFinish(playing.game, playing.level, r),
      onExit: () => setPlaying(null),
    }
    return (
      <div className="arcade">
        <h1 className="arc-title">🕹️ Arcade</h1>
        {(() => {
          const Game = GAMES.find((g) => g.id === playing.game)?.component ?? Topos
          return <Game key={round} {...props} />
        })()}
      </div>
    )
  }

  return (
    <div className="arcade">
      <h1 className="arc-title">🕹️ Sala Arcade</h1>
      <p className="muted center">En proves. Si ho trobes, és que ets un tafaner. 🦈</p>
      {!me && (
        <p className="arc-warning">
          Pots jugar sense entrar, però les puntuacions no es guarden. <Link to="/login">Entra</Link> per guardar-les.
        </p>
      )}

      {result && (
        <div className="arc-card arc-center arc-result">
          <div className="arc-big">{result.stars >= 3 ? '🏆' : result.stars >= 1 ? '🎉' : '💀'}</div>
          <h2>
            {GAMES.find((g) => g.id === result.game)?.name} · Nivell {result.level}
          </h2>
          <div className="arc-score">{result.score} punts</div>
          <div className="arc-stars">{stars(result.stars)}</div>
          {result.lines.map((l) => (
            <p key={l} className="muted small">
              {l}
            </p>
          ))}
          {result.saved ? (
            <p className="ok small">Puntuació guardada ✅</p>
          ) : (
            <p className="arc-warning">{result.warning}</p>
          )}
          <div className="row center">
            <button
              className="btn btn-primary"
              onClick={() => {
                setResult(null)
                setRound((r) => r + 1)
                setPlaying({ game: result.game, level: result.level })
              }}
            >
              🔁 Repetir
            </button>
            {result.stars >= 1 && result.level < 4 && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setResult(null)
                  setRound((r) => r + 1)
                  setPlaying({ game: result.game, level: result.level + 1 })
                }}
              >
                ▶ Nivell {result.level + 1}
              </button>
            )}
            <button className="btn" onClick={() => setResult(null)}>
              Tornar
            </button>
          </div>
        </div>
      )}

      {GAMES.map((g) => (
        <section key={g.id} className="arc-card">
          <h2>
            {g.icon} {g.name}
          </h2>
          <p className="muted small">{g.desc}</p>
          <div className="arc-levels">
            {[1, 2, 3, 4].map((level) => {
              const best = bestOf(db.arcadeScores, me?.id ?? null, g.id, level)
              const unlocked = levelUnlocked(db.arcadeScores, me?.id ?? null, g.id, level)
              return (
                <button
                  key={level}
                  className="arc-level"
                  disabled={!unlocked}
                  onClick={() => {
                    setResult(null)
                    setRound((r) => r + 1)
                    setPlaying({ game: g.id, level })
                  }}
                >
                  <span className="arc-level-n">{unlocked ? level : '🔒'}</span>
                  <span className="arc-level-stars">{stars(best.stars)}</span>
                  <span className="arc-level-best">{best.score > 0 ? `${best.score} pts` : 'Sense jugar'}</span>
                </button>
              )
            })}
          </div>
          <h3>🏅 Rànquing</h3>
          {ranking(db.arcadeScores, g.id).length === 0 ? (
            <p className="muted small">Encara no hi ha puntuacions. Sigues el primer, crack.</p>
          ) : (
            <ol className="arc-ranking">
              {ranking(db.arcadeScores, g.id).map((s) => {
                const member = db.members.find((m) => m.id === s.member_id)
                return (
                  <li key={s.id}>
                    <Avatar member={member} size={26} />
                    <span className="grow">{member?.nickname || member?.name || '¿?'}</span>
                    <span className="muted small">Nivell {s.level}</span>
                    <b>{s.score}</b>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      ))}
    </div>
  )
}
