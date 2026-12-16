# Sala Arcade: com afegir el teu joc 🕹️

Tots els jocs viuen a `src/arcade/` i es registren en un sol lloc:
`src/arcade/registry.ts`. La pàgina `src/pages/Arcade.tsx` ja s'encarrega
dels nivells (1–4), les estrelles, el desbloqueig, el rànquing i de guardar
la puntuació a la taula `arcade_scores`. Tu només fas el joc.

## Passos (10 minuts)

1. **Copia la plantilla**: `Plantilla.tsx.txt` → `src/arcade/ElTeuJoc.tsx`
   (treu-li el `.txt`). Canvia el nom del component i fes la teva mecànica.
   El contracte és `GameProps` (`src/arcade/logic.ts`):
   - `level` (1–4), `fun` (membres amb cares i dades del dossier),
     `onFinish(resultat)` quan s'acaba, `onExit()` per tornar.
   - El resultat porta `score`, `stars` (0–3), `durationMs`, `detail`
     (el que vulguis, es guarda com a jsonb) i `lines` (frases del resum).
2. **Afegeix el teu id** al tipus `ArcadeGame` de `src/types.ts`
   (p. ex. `'elteujoc'`).
3. **Registra'l** a `ARCADE_GAMES` de `src/arcade/registry.ts`:
   id, icona, nom, descripció graciosa i component. L'ordre de la llista
   és l'ordre a la Sala; el primer és el joc destacat.
4. **Estils**: només a `src/arcade/arcade.css`, amb prefix `arc-`.
   No toquis `src/index.css` per l'Arcade.
5. **Puntuacions**: copia `supabase/migracio-arcade-policho.sql` a una
   migració nova `supabase/migracio-arcade-<joc>.sql`, afegeix el teu id
   al check i actualitza també el check a `supabase/schema.sql`.
   Avisa que cal executar-la a Supabase → SQL Editor: fins llavors el joc
   funciona, però no guarda puntuacions a la BD real (i no ha de petar).
6. **Prova-ho**: `npm install`, `npm run build` (TypeScript sense errors),
   `npm run lint` i `npm run dev` en mode demo (contrasenya `tibu`),
   amb viewport de mòbil. Sense sessió es poden provar tots els nivells.

## Normes de la casa

- UI i commits en català, amb humor. Sense punt i coma, cometes simples.
- Res de `confirm()` ni `alert()` (el navegador de WhatsApp no els mostra).
- Fes servir les cares dels membres (`Avatar`, `memberFun`) sempre que puguis:
  és la gràcia de la Sala.
- Treballa en una branca i no toquis `main` fins que estigui provat.
