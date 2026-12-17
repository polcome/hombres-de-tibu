// Sala Arcade (Fase 1): lògica compartida de Topos i Memori.
// Tot es deriva de les dades que ja té l'app: dossier, premis i entrenos.
import type { ArcadeGame, ArcadeScore, DB, Member } from '../types'
import { displayName } from '../logic/stats'

export interface MemberFun {
  member: Member
  name: string
  faltes: number
  merits: number
  mvps: number
  antis: number
  entrenos: number
  /** El de més faltes del dossier: pica'l, que s'ho ha guanyat */
  reiFaltes: boolean
  /** El de més mèrits: daurat, NO el piquis */
  reiMerits: boolean
  /** Anti-MVP del mes tancat més recent */
  antiVigent: boolean
  mvpVigent: boolean
  /** Malnom curt per posar sota la cara */
  etiqueta: string
}

export function memberFun(db: DB): MemberFun[] {
  const actius = db.members.filter((m) => m.active)
  const stats = actius.map((member) => {
    const faltes = db.expedients.filter((e) => e.target_id === member.id && e.kind === 'falta').length
    const merits = db.expedients.filter((e) => e.target_id === member.id && e.kind === 'merit').length
    const mvps = db.awards.filter((a) => a.member_id === member.id && a.type === 'mvp').length
    const antis = db.awards.filter((a) => a.member_id === member.id && a.type === 'anti').length
    const entrenos = db.trainings.filter((t) => t.member_id === member.id).reduce((s, t) => s + t.count, 0)
    return { member, name: displayName(member), faltes, merits, mvps, antis, entrenos }
  })
  const maxFaltes = Math.max(0, ...stats.map((s) => s.faltes))
  const maxMerits = Math.max(0, ...stats.map((s) => s.merits))
  const lastAward = (type: 'mvp' | 'anti') =>
    db.awards.filter((a) => a.type === type).sort((a, b) => b.month_id.localeCompare(a.month_id))[0]?.member_id
  const antiVigentId = lastAward('anti')
  const mvpVigentId = lastAward('mvp')
  return stats.map((s) => {
    const reiFaltes = maxFaltes > 0 && s.faltes === maxFaltes
    const reiMerits = maxMerits > 0 && s.merits === maxMerits && !reiFaltes
    const antiVigent = s.member.id === antiVigentId
    const mvpVigent = s.member.id === mvpVigentId
    const etiqueta = reiFaltes
      ? `👑 Rei de les faltes (${s.faltes})`
      : reiMerits
        ? `✨ Rei dels mèrits (${s.merits})`
        : antiVigent
          ? '🤡 Anti-MVP vigent'
          : mvpVigent
            ? '⭐ MVP vigent'
            : s.faltes > s.merits && s.faltes > 0
              ? `📁 ${s.faltes} ${s.faltes === 1 ? 'falta' : 'faltes'}`
              : s.merits > 0
                ? `💎 ${s.merits} ${s.merits === 1 ? 'mèrit' : 'mèrits'}`
                : s.antis > 0
                  ? `💀 ${s.antis} anti${s.antis === 1 ? '' : 's'}`
                  : '🦈 Expedient net'
    return { ...s, reiFaltes, reiMerits, antiVigent, mvpVigent, etiqueta }
  })
}

/** Frase graciosa en encertar la parella del Memori, només amb dades de l'app */
export function fraseMemori(f: MemberFun): string {
  if (f.reiFaltes) return `${f.name}: ${f.faltes} faltes al dossier. Un perill públic. 👑`
  if (f.reiMerits) return `${f.name}: ${f.merits} mèrits. El nen bo del grup. ✨`
  if (f.antiVigent) return `${f.name}: anti-MVP vigent. Encara fa vergonya. 🤡`
  if (f.mvpVigent) return `${f.name}: MVP vigent. Respecte. ⭐`
  if (f.mvps > 0 && f.antis > 0) return `${f.name}: ${f.mvps} MVP i ${f.antis} anti. Doble cara total. 🎭`
  if (f.faltes > 0) return `${f.name}: ${f.faltes} ${f.faltes === 1 ? 'falta' : 'faltes'} i ${f.merits} ${f.merits === 1 ? 'mèrit' : 'mèrits'}. El dossier parla sol. 📁`
  if (f.entrenos >= 150) return `${f.name}: ${f.entrenos} entrenos. Viu al gym, literalment. 🏋️`
  if (f.entrenos > 0) return `${f.name}: ${f.entrenos} entrenos i expedient net. De moment. 🦈`
  return `${f.name}: sense faltes ni mèrits. O és un sant o no el vigilem prou. 👀`
}

export const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface ToposLevel {
  spawnMs: number
  visibleMs: number
  maxUp: number
  bombChance: number
  cols: number
  rows: number
  stars: [number, number, number]
}

export const TOPOS_LEVELS: ToposLevel[] = [
  { spawnMs: 900, visibleMs: 1150, maxUp: 1, bombChance: 0.08, cols: 3, rows: 3, stars: [180, 300, 450] },
  { spawnMs: 740, visibleMs: 950, maxUp: 2, bombChance: 0.12, cols: 3, rows: 3, stars: [280, 450, 650] },
  { spawnMs: 600, visibleMs: 800, maxUp: 2, bombChance: 0.16, cols: 4, rows: 3, stars: [380, 580, 800] },
  { spawnMs: 470, visibleMs: 640, maxUp: 3, bombChance: 0.2, cols: 4, rows: 3, stars: [450, 700, 950] },
]

export interface MemoriLevel {
  pairs: number
  cols: number
  peekMs: number
  parSeconds: number
  stars: [number, number, number]
}

export const MEMORI_LEVELS: MemoriLevel[] = [
  { pairs: 6, cols: 3, peekMs: 2600, parSeconds: 60, stars: [500, 750, 950] },
  { pairs: 8, cols: 4, peekMs: 2000, parSeconds: 90, stars: [700, 1000, 1300] },
  { pairs: 10, cols: 4, peekMs: 1500, parSeconds: 120, stars: [900, 1250, 1600] },
  { pairs: 12, cols: 4, peekMs: 1000, parSeconds: 150, stars: [1100, 1500, 1900] },
]

export const starsFor = (score: number, thresholds: [number, number, number]) =>
  thresholds.filter((t) => score >= t).length

/** Millor puntuació i estrelles d'un membre en un joc/nivell, derivats de l'historial */
export function bestOf(scores: ArcadeScore[], memberId: string | null, game: ArcadeGame, level: number) {
  if (!memberId) return { score: 0, stars: 0, plays: 0 }
  const mine = scores.filter((s) => s.member_id === memberId && s.game === game && s.level === level)
  return {
    score: mine.reduce((m, s) => Math.max(m, s.score), 0),
    stars: mine.reduce((m, s) => Math.max(m, s.stars), 0),
    plays: mine.length,
  }
}

/** Nivell desbloquejat si l'anterior s'ha superat amb 1 estrella o més */
export function levelUnlocked(scores: ArcadeScore[], memberId: string | null, game: ArcadeGame, level: number) {
  if (level <= 1 || !memberId) return true // sense sessió es pot provar tot, però no es desa
  return bestOf(scores, memberId, game, level - 1).stars >= 1
}

/** Rànquing d'un joc: millor puntuació de cada membre (qualsevol nivell) */
export function ranking(scores: ArcadeScore[], game: ArcadeGame) {
  const best = new Map<string, ArcadeScore>()
  for (const s of scores.filter((x) => x.game === game)) {
    const cur = best.get(s.member_id)
    if (!cur || s.score > cur.score) best.set(s.member_id, s)
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 5)
}

export interface GameResult {
  score: number
  stars: number
  durationMs: number
  detail: Record<string, unknown>
  lines: string[]
}

export interface GameProps {
  level: number
  fun: MemberFun[]
  onFinish: (r: GameResult) => void
  onExit: () => void
}

export interface GlobusLevel {
  spawnMs: number
  speed: number
  bombChance: number
  size: number
  wind: number
  stars: [number, number, number]
}

export const GLOBUS_LEVELS: GlobusLevel[] = [
  { spawnMs: 700, speed: 18, bombChance: 0.1, size: 64, wind: 1.5, stars: [350, 600, 900] },
  { spawnMs: 580, speed: 24, bombChance: 0.14, size: 58, wind: 3, stars: [450, 750, 1100] },
  { spawnMs: 470, speed: 31, bombChance: 0.18, size: 52, wind: 4.5, stars: [550, 900, 1300] },
  { spawnMs: 380, speed: 40, bombChance: 0.22, size: 46, wind: 6, stars: [650, 1050, 1500] },
]

export interface DianaLevel {
  spawnMs: number
  lifeMs: number
  maxUp: number
  bombChance: number
  stars: [number, number, number]
}

export const DIANA_LEVELS: DianaLevel[] = [
  { spawnMs: 800, lifeMs: 1600, maxUp: 2, bombChance: 0.1, stars: [300, 500, 750] },
  { spawnMs: 650, lifeMs: 1300, maxUp: 3, bombChance: 0.14, stars: [400, 650, 950] },
  { spawnMs: 520, lifeMs: 1050, maxUp: 3, bombChance: 0.18, stars: [500, 800, 1150] },
  { spawnMs: 420, lifeMs: 850, maxUp: 4, bombChance: 0.22, stars: [600, 950, 1400] },
]

export interface AtrapaLevel {
  spawnMs: number
  speed: number
  bombChance: number
  stars: [number, number, number]
}

export const ATRAPA_LEVELS: AtrapaLevel[] = [
  { spawnMs: 750, speed: 28, bombChance: 0.12, stars: [300, 500, 800] },
  { spawnMs: 620, speed: 36, bombChance: 0.16, stars: [400, 650, 1000] },
  { spawnMs: 500, speed: 46, bombChance: 0.2, stars: [500, 800, 1200] },
  { spawnMs: 400, speed: 58, bombChance: 0.24, stars: [600, 950, 1400] },
]

export interface VolLevel {
  speed: number
  gap: number
  gravity: number
  flap: number
  spacing: number
  stars: [number, number, number]
}

export const VOL_LEVELS: VolLevel[] = [
  { speed: 128, gap: 168, gravity: 980, flap: 335, spacing: 205, stars: [120, 220, 350] },
  { speed: 152, gap: 152, gravity: 1050, flap: 345, spacing: 195, stars: [150, 280, 450] },
  { speed: 178, gap: 138, gravity: 1120, flap: 355, spacing: 185, stars: [180, 330, 550] },
  { speed: 208, gap: 124, gravity: 1200, flap: 365, spacing: 175, stars: [220, 400, 650] },
]

export interface PolichoLevel {
  place: string
  desc: string
  seconds: number
  spawnMs: number
  speed: number
  onlyRoncola: boolean
  /** A la WOW, vomitar vol dir córrer al lavabo i perdre segons */
  bathroom: boolean
  boss: boolean
  stars: [number, number, number]
}

// Els 4 nivells de l'Arcade fan de fases: bar, WOW, barreja ràpida i boss Pitu
export const POLICHO_LEVELS: PolichoLevel[] = [
  {
    place: '🍺 Bar Bufalvent',
    desc: 'Cerveses i roncoles al Bar Bufalvent. En Marc Sierra, en Bernat i en Peña passegen per allà… i si en Policho vomita, algú quedarà pringat.',
    seconds: 45,
    spawnMs: 650,
    speed: 34,
    onlyRoncola: false,
    bathroom: false,
    boss: false,
    stars: [250, 400, 550],
  },
  {
    place: '🪩 Discoteca WOW',
    desc: 'A la WOW només cauen roncoles. Si l’estómac peta, en Policho surt corrent al lavabo i perd uns segons entre arcades.',
    seconds: 40,
    spawnMs: 600,
    speed: 38,
    onlyRoncola: true,
    bathroom: true,
    boss: false,
    stars: [250, 380, 520],
  },
  {
    place: '🍺🪩 Bar Bufalvent → WOW',
    desc: 'La nit s’escalfa: tot cau més ràpid, els amics tornen a estar en perill i el lavabo de la WOW ja fa cua.',
    seconds: 40,
    spawnMs: 500,
    speed: 46,
    onlyRoncola: false,
    bathroom: false,
    boss: false,
    stars: [300, 450, 600],
  },
  {
    place: '👑 Boss final: Pitu',
    desc: 'Duel de roncoles contra en Pitu, que beu sol cada cop més ràpid. Si en Policho va al lavabo, en Pitu continua sumant.',
    seconds: 30,
    spawnMs: 550,
    speed: 42,
    onlyRoncola: true,
    bathroom: true,
    boss: true,
    stars: [250, 400, 550],
  },
]
