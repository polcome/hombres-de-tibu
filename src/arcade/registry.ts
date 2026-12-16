// Registre central de jocs de la Sala Arcade.
// Per afegir un joc nou: mira src/arcade/README.md (plantilla inclosa).
import type { ComponentType } from 'react'
import type { ArcadeGame } from '../types'
import type { GameProps } from './logic'
import Policho from './Policho'
import Topos from './Topos'
import Memori from './Memori'
import Globus from './Globus'
import Diana from './Diana'
import Atrapa from './Atrapa'
import Vol from './Vol'

export interface ArcadeGameDef {
  id: ArcadeGame
  icon: string
  name: string
  desc: string
  component: ComponentType<GameProps>
}

/** Ordre de la Sala Arcade: el primer és el joc destacat */
export const ARCADE_GAMES: ArcadeGameDef[] = [
  {
    id: 'policho',
    icon: '🍺',
    name: 'Policho: Missió Cervesa',
    desc: 'Del Bar Bufalvent a la discoteca WOW contra el boss Pitu. Cerveses, roncoles i vomitades amb víctimes.',
    component: Policho,
  },
  { id: 'topos', icon: '🔨', name: 'Topos', desc: 'Pica les cares que surtin. El Rei de les faltes val or; el dels mèrits, ni tocar-lo.', component: Topos },
  { id: 'memori', icon: '🃏', name: 'Memori', desc: 'Parelles de cares amb les gràcies del dossier de cadascú.', component: Memori },
  { id: 'globus', icon: '🎈', name: 'Globus', desc: 'Rebenta globus abans que s’escapin. Les bombes, ni mirar-les.', component: Globus },
  { id: 'diana', icon: '🎯', name: 'Diana', desc: 'Punteria i reflexos: toca les dianes abans que desapareguin.', component: Diana },
  { id: 'atrapa', icon: '🧺', name: 'Atrapa', desc: 'Arrossega la cistella i atrapa tot el que cau, menys les bombes.', component: Atrapa },
  { id: 'vol', icon: '🪽', name: 'Vol', desc: 'Toca per pujar i passa entre els obstacles sense estavellar-te.', component: Vol },
]
