# Hombres de Tibu — context per a Claude

App web del grup d'amics del gimnàs "Los Hombres de Tibu" (13 membres). Serveix per a la votació mensual de MVP i anti-MVP, el recompte d'entrenos, un dossier d'expedients i cartes de jugador (estil FIFA, però a la UI es diuen només «cartes»: mai «FIFA»). Tot és comèdia entre amics.

- **Idioma:** tota la UI, els textos i els missatges de commit en **català** (col·loquial i amb humor). Parla en català amb l'usuari.
- **Admin / propietari:** Come (usuari `come`, GitHub `polcome`). Ell decideix. És el **superadmin** (`members.is_owner`, trigger `protect_owner`): ningú li pot treure l'admin, desactivar-lo, reiniciar-li el compte ni esborrar-lo, i només ell pot donar o treure l'admin als altres. No surt enlloc de la UI, excepte que només ell veu el **registre d'activitat** a Admin (taula `audit_log`, omplerta per triggers `audit_row` a trainings, expedients, comentaris, membres, mesos, awards, èxits, fotos de cartes i votants; RLS: només el pot llegir l'`is_owner`, ningú el pot modificar ni esborrar; textos a `src/logic/audit.ts`). Respecta l'anonimat: els INSERT d'expedients i comentaris no guarden l'autor, i les RPC `delete_own_*` marquen `tibu.anon` perquè l'autor que esborra el seu també surti com a anònim. Les paperetes no es registren mai.
- **Web:** https://polcome.github.io/hombres-de-tibu/
- **Cost:** ha de ser 100% gratuït. Res de serveis de pagament ni d'APIs d'IA de pagament.

## Stack
- Vite + React 19 + TypeScript, CSS propi (`src/index.css`, tema fosc). No hi ha cap framework CSS.
- `react-router-dom` amb **HashRouter** (perquè funcioni a GitHub Pages) i `html-to-image` per descarregar les cartes.
- Backend: **Supabase** (Postgres + Auth + Storage), pla gratuït, cridat directament des del client amb la clau anon. La seguretat la donen **RLS i funcions RPC** (`supabase/schema.sql`).
- **App instal·lable (PWA):** `public/manifest.webmanifest` + icones PNG (`icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon` per a l'iPhone) i metes a `index.html`. Es fa servir en mode standalone, així que la barra de dalt té `env(safe-area-inset-top)`. Sense notificacions de moment.
- Deploy: GitHub Actions → GitHub Pages (`.github/workflows/deploy.yml`) a cada push a `main`. Les variables de repo `SUPABASE_URL` i `SUPABASE_ANON_KEY` s'injecten com a `VITE_SUPABASE_*`.
- Sense aquestes variables, l'app arrenca en **mode demo** (`src/api/demo.ts`): dades d'exemple a localStorage, contrasenya "tibu" per a tothom, i Come és l'admin.

## Estructura
- `src/api/types.ts`: interfície `Api`. N'hi ha dues implementacions, `supabase.ts` i `demo.ts`, que **s'han de mantenir en paral·lel**.
- `src/store.tsx`: carrega tota la BD d'un cop (`loadAll`), exposa `useStore()` i `useAction()`, i després de cada acció recarrega les dades.
- `src/logic/stats.ts`: totals, valoració FIFA (`rating`), cartes especials (`CARD_DEFS`, `unlockedCards`) i `photoFor`. Tot es **calcula al client**.
- `src/logic/acta.ts`: genera l'acta del mes amb plantilles (sense IA, `generateActa`) i el prompt per a la IA (`aiPrompt`, amb 24 estils a `AI_STYLES`: `pickStyle` en tria un a l'atzar que no s'hagi fet servir els últims 23 mesos, i es desa a `months.acta_style`. Ha de ser impredictible: no l'assignis per mes).
- `src/logic/months.ts`: utilitats de mesos (`'YYYY-MM'`).
- `src/pages/*`: Home, Dossier, Vote, Trainings, Cards, Palmares, MonthPage, Player, Admin, Login, Kings.
- `src/components/*`: FifaCard + CardArt (plantilles SVG) + fifa.css, CardZoom (pop-up de cartes, amb controls de foto), ActaView (acta publicada amb format visual a partir del text de WhatsApp), CardPack (sobre de carta nova: `PackWatcher` + `PackOpening`), Album (àlbum de cromos), PhotoEditor (encuadrar), PhotoControls, CameraCapture (càmera dins l'app amb getUserMedia), PhotoPicker (adjuntar foto: càmera o galeria), TrainingItem, ui.

## Decisions de disseny (no les canviïs sense preguntar)
- **Vot 100% secret:** la taula `ballots` no té votant ni data, i `voters` només guarda qui ha votat. Es vota per la RPC `cast_vote`.
  - No et pots votar a tu mateix, el MVP i l'anti han de ser persones diferents i cada motiu ha de tenir mínim 15 caràcters.
  - **Ningú veu les paperetes fins que es tanca el mes**, ni l'admin (RLS de `ballots`: només mesos tancats). L'admin només veu qui ha votat i si té la papereta guardada (✅, RPC `vote_check`).
  - L'admin pot esborrar el vot d'algú (RPC `admin_remove_vote`): s'esborren el votant i la seva papereta, i pot tornar a votar. Per saber quina papereta és, `cast_vote` guarda l'enllaç a `ballot_links`, una taula **oculta** sense cap política de lectura (només hi accedeixen les RPC). Es conserva per sempre perquè l'usuari ho va demanar: només es pot consultar des del SQL Editor de Supabase (hi ha la consulta comentada al final de `migracio-vot-secret.sql`). L'app no ho ha de mostrar mai.
  - Ja no es poden anul·lar paperetes (la columna `annulled` es manté per a dades antigues).
- **Acta amb IA:** en tancar el mes, el client crida l'Edge Function `acta-ia` (`supabase/functions/acta-ia/index.ts`), que comprova que és admin i passa el prompt a **Gemini** (pla gratuït de Google; secret `GEMINI_API_KEY` a Supabase, model opcional `GEMINI_MODEL`, per defecte `gemini-flash-latest`; si està saturat prova `gemini-2.5-flash` i `gemini-flash-lite-latest`). L'acta es desa a `months.acta`. Si falla, es mostra l'automàtica de plantilles. Des d'Admin → Editar acta es pot tornar a generar. En mode demo no hi ha IA.
- **Tancar el mes:** ho fa la RPC `close_month`. Empat al MVP: guanya qui tingui menys vots d'anti aquell mes. Empat a l'anti: se l'emporta qui tingui menys vots de MVP. Si continuen empatats, guanyen tots. Després s'obre el mes següent.
- **Comptes:** login amb usuari + contrasenya. L'email és fictici (`<slug>@hombresdetibu.app`) i a Supabase la confirmació d'email està desactivada.
  - L'alta es fa amb un codi d'activació (`member_secrets`) que valida el trigger `handle_new_user`.
- **Expedients:** cal sessió per publicar-los (RPC `post_expedient`), però el text surt anònim o signat amb un nom lliure. **Màxim 2 al dia per usuari** (dia de Madrid). La taula `expedient_posts` guarda qui i quin dia, però no quin expedient, perquè el xivato continuï sent anònim.
- **Reaccions:** cal sessió, i només **una per usuari i expedient** (`expedient_reactions`; tocar la mateixa la treu, tocar-ne una altra la canvia). El jsonb `expedients.reactions` és llegat (es va posar a zero).
- **Foto als expedients** (opcional): càmera de l'app o galeria (`PhotoPicker`), comprimida a 900px. Es guarda a la BD (`expedient_photos`, data URL) i **no al Storage**, perquè el Storage apunta qui puja cada fitxer i trencaria l'anonimat. `expedients.has_photo` diu si n'hi ha; l'app la baixa només en tocar «📷 Veure foto» (`expedientPhoto`). Es pot veure sempre (no és d'una sola visualització). Només s'afegeix amb `post_expedient` (`p_photo`).
- **Signar:** al dossier (expedients i comentaris) o és anònim o signat amb **el teu nom** (botó, no text lliure). Ho garanteix la BD: `post_expedient` posa el nom amb `signed_name()` i la RLS dels comentaris només accepta `author` buit o igual a `signed_name()`.
- **Comentaris:** il·limitats; anònims sense sessió, o signats amb el teu nom si has entrat.
- **Esborrar el que és teu:** els entrenos propis (no el recompte inicial) es poden treure (RLS de `trainings`). Els expedients i comentaris propis també, sense trencar l'anonimat: en publicar, el mòbil genera un codi secret (`src/logic/own.ts`, localStorage) i a la BD només en va el hash (`delete_token`); les RPC `delete_own_expedient` / `delete_own_comment` el comproven. Només funciona des del mòbil on es va publicar. **Al dossier, el que no és teu només ho pot esborrar el superadmin** (RLS amb `is_owner()`); els altres admins no. Els entrenos d'altres sí que els pot esborrar qualsevol admin.
- **Entrenos:** format "gym (fora)".
  - Hi ha un recompte inicial de 2026 amb `baseline = true` (fins al 31/10/2026; els de novembre s'apunten a l'app perquè comptin al mes), que compta per a l'any però no per a cap mes.
  - Els mesos i les setmanes (Fantasma, Rei Fantasma, IronMan, SuperMan, CON) només es compten des de `trackingStart`: el primer entreno apuntat a l'app, però mai abans de l'endemà del recompte inicial (si no, un entreno apuntat amb data antiga donava Fantasmes falsos a tothom). CON comença a la primera setmana sencera.
  - **Foto obligatòria per a gym** (només ho controla el client) i opcional per a fora. Es pot fer amb la càmera de l'app o triar de la galeria.
  - Les fotos es comprimeixen a 1080px abans de pujar-les.
  - Les fotos de prova són **d'una sola visualització per usuari** (taula `training_views`, només les pròpies; també es guarda al mòbil). Es marca com a vista **en obrir-la**. Cal haver entrat per obrir-la. L'autor i els admins les poden veure sempre.
  - Validació del grup amb ✅/❓ (abans era 🧢). Un entreno és "dubtós" amb 3 o més ❓ i més ❓ que ✅. Continua comptant fins que l'admin l'esborri.
- **Cartes FIFA:** 5 estadístiques. La mitjana és 35% ENT + 15% CON + 20% MVP + 20% COM + 10% FOR (`WEIGHTS` a `stats.ts`). VOT i CAR es van treure.
  - **Tot és per any natural:** ENT = 40 + gym de l'any ÷ 4 i FOR = 35 + (fora de l'any + entrenos virtuals d'èxits) ÷ 3, acumulatius: s'omplen durant l'any (el recompte inicial es prorrateja per a dates anteriors a la seva), MVP = 63 + 9·MVPs de l'any, COM = 88 − 13·antis de l'any, CON amb les setmanes que comencen dins l'any. L'1 de gener tothom torna a zero. Les cartes guanyades es queden.
  - CON (constància): setmanes senceres de l'any amb 3+ entrenos **de gym** (`CON_WEEK_GYM`), només des que es registren entrenos a l'app. CON = 40 + 59·(½·bones/setmanes + ½·min(1, bones/52)) (`CON_FULL_WEEKS`): meitat % i meitat acumulat lineal, així un 2/2 (71) val menys que un 15/15 (78) i un 52/52 arriba a 99. Sense setmanes: 70.
  - L'explicació completa de les fórmules és a Cartes → Com funciona (`Cards.tsx`): si canvies una fórmula, actualitza-la també allà.
  - Nivells (`TIERS`): bronze <65, plata 65–69, plata brillant 70–74, or 75–79, or brillant ≥80.
  - Les bàsiques (bronze, plata, or i les seves versions brillants) són senzilles; les brillants porten reflex hologràfic i espurnes. Les especials tenen **disseny propi** fet amb SVG a `src/components/CardArt.tsx` (forma, fons i ornaments segons el concepte: carpa de circ, llorer d'icona, gespa del hat-trick, dorsal de cursa, llençol de fantasma…). Estils de text a `src/components/fifa.css`.
  - Cartes automàtiques: TOTM, Anti-MVP, Icona (3 MVPs), Anti-Icona (3 antis), Hat-trick (3 MVPs seguits), Pilota d'Or i Pilota de Platja (anuals, quan el desembre està tancat), Redemption, Doble Cara, GymRat (200 gym/any), Centurió (100 gym/any), 4x4 (100 fora/any), IronMan (15+ gym 3 mesos seguits), SuperMan (20+ gym 3 mesos seguits), Fantasma (mes sense gym) i Rei Fantasma (mes sense cap entreno; no dona també Fantasma).
  - **Versions PLUS i ULTRA** (`LEVEL_RULES` a `stats.ts`; mateix disseny + afegits a `LEVEL_BG`/`LEVEL_FG` de `CardArt.tsx`: PLUS = marc cromat lila, gemmes i cinta; ULTRA = marc irisat animat, flames, llamps, cinta negra i brillantor pulsant). Ids `<base>-plus` / `<base>-ultra`, amb `family` = id base. Llindars: Icona/Anti-Icona 4 i 5 (la base és 3); Hat-trick 4 i 5 mesos seguits (es diuen **Pòquer** i **Repòquer**, `LEVEL_NAMES`, també a l'etiqueta de la carta); Doble Cara 2+2 i 3+3 el mateix any; GymRat 225 i 250; 4x4 150 i 200; IronMan i SuperMan 5 i 8 mesos seguits; Fantasma i Rei Fantasma 2 i 3 mesos seguits. A la col·lecció es mostren al costat de la base, bloquejades fins que algú les aconsegueix. A la col·lecció les cartes van en mida petita (`size="xs"`, 3 per fila al mòbil) i en clicar-les s'obren en gran.
  - Les ratxes donen una carta per cada bloc complet de n mesos seguits (`streakHits`), no una per cada finestra.
  - Cartes especials: el `boost` se suma a la mitjana d'aquella carta i es reparteix entre les stats (`boostedStats`, ho fa `FifaCard`): 60% a la stat principal (30% + 30% si en té dues, `CARD_FOCUS`) i 10% a cada altra, escalat perquè la mitjana ponderada pugi just el boost. La carta base no es toca mai.
  - Valoració de les cartes especials: la de final del mes de la carta (congelada). Les anuals, o les d'un any sense cap dada d'entrenos a l'app, fan servir la valoració actual (`unlockMonth`).
  - **Les cartes només compten des de `CARDS_FROM` = '2026-01'** (`unlockedCards` ignora awards i mesos anteriors): el palmarès del 2025 és només històric (surt al Palmarès i als totals de cadascú).
  - Els ids de `CARD_DEFS` no es canvien encara que canviï el nom (hi van lligades les fotos de cartes).
  - **Èxits esportius** (manuals, taula `achievements`): ascens, mitja marató, marató i Hyrox. L'admin els dona des d'Admin a una o diverses persones amb el nom de l'esdeveniment (tots els que hi van tenen la mateixa carta). Tenen boost propi com les altres especials (Ascens i Mitja +3, Hyrox +4, Marató +6) i, a més, sumen entrenos fora **virtuals** al càlcul de FOR de la carta base durant l'any natural de l'èxit (`ACHIEVEMENT_FOR_BONUS`: 12/12/15/25); al recompte d'entrenos no hi surten.
- **Fotos de membres i cartes:** n'hi ha una de base i una opcional per a cada carta especial (`card_photos`, clau `defId:mes|any`).
  - La **foto base** (carta base i avatar) se la pot posar cadascú al seu perfil o al pop-up de la seva carta base; l'admin pot canviar la de tothom. Va per la RPC `set_member_photo` (si no existeix, el client fa servir `updateMember`, que només funciona per a admins).
  - Les **fotos de cartes especials** només les posen els admins: des de l'àlbum o des del pop-up de qualsevol carta (`CardZoom` amb `photoKey`).
  - El perfil mostra sempre la carta base. A Inici i a Cartes (Carta base i Col·lecció) totes les cartes van petites i en clicar-les s'obren en gran en un pop-up, que té el botó "Veure perfil". La pestanya "Carta base" mostra sempre la carta base actual de cadascú (sense TOTM ni Anti-MVP).
- **Sobres de cartes noves** (`src/components/CardPack.tsx`): quan un membre guanya una carta especial, el primer cop que entra (o a l'instant si ja hi és) li surt un sobre que s'obre lliscant el dit. Ordre: sobre → **escena pròpia de la carta** (`CardScene`, ~3 s; n'hi ha per a totes les famílies, `SCENES`) → revelació tipus FIFA (emoji i raresa → stats → nom → foto) → carta final amb partícules temàtiques de fons (`FAMILY_PRESET`; PLUS = espurnes liles, ULTRA = flames). Temes del sobre: daurat i maleït (pluja i sacsejada). Les vistes es guarden a `seen_cards` (cadascú només les seves); la fila `__init__` marca que les que ja tenia en estrenar-ho no surten. Si la taula no existeix, no surt res. A Admin → «Prova del sobre» (tots els admins) es pot provar amb qualsevol carta sense guardar res. Si s'afegeix una carta nova, cal afegir-li escena i partícules. **Sobre de temporada:** abans de qualsevol altre, cadascú rep un sobre amb la seva carta base (`basePack`, clau `base:<any>` a `seen_cards`): el primer cop que entra a l'app i el primer cop que entra cada any des de l'1 de gener. Surt fins que l'obre. Abans del sobre surt una **benvinguda** (`Welcome`): el primer cop a l'app, 5 pantalles molt curtes (app, entrenos, dossier, votació, cartes) i «Obre el sobre…»; cada 1 de gener, només «Comença la temporada <any>!» i el sobre.
- **Àlbum de cromos** (`src/components/Album.tsx`): al perfil hi ha una vista prèvia que obre un àlbum a pantalla completa. La portada té la carta base actual, el progrés (X/40) i un índex. Hi ha una pàgina per família (base + PLUS + ULTRA) i una per als èxits esportius, amb els buits bloquejats. Es passa pàgina lliscant o amb fletxes. L'admin hi posa les fotos de cada carta.
- **KINGS** (`src/pages/Kings.tsx`, ruta `/kings`, corona 👑 a la barra de dalt): torneig anual de futsal **extern als Tibus** on hi juguen molts Tibus (juny, format tipus Kings League; es diu «els Tibus de la Kings», mai «la Kings dels Tibus»). De moment només és una pantalla de «PROPERAMENT…». Idea pendent: temporada Kings amb pachangues (assistents, equips, resultat, gols i assistències), notes dels companys 1–10 anònimes, stats pròpies separades del gym, rànquing, carta Kings, cartes noves i ocultes, convidats sense compte, i més endavant draft i dia de la competició. Abans de fer-ho cal que l'usuari decideixi: qui apunta les pachangues, com van els convidats, l'anonimat i el mínim de les notes, i la puntuació del rànquing.
- **Descartat de moment** (l'usuari ho ha dit): porra/Tibucoins, premis, comodins, rol "editor de fotos" i blindar la foto obligatòria a la BD.
- **Sala Arcade (2026-12-16):** l'usuari ha revertit el descart dels minijocs. Entrada discreta 🕹️ a la barra de dalt (al costat de Kings, sense pestanya al menú inferior), ruta `/arcade` amb càrrega lazy. Joc destacat **Policho: Missió Cervesa** (branca `arcade-juegos`): nivell 1 al Bar Bufalvent amb cerveses i roncoles (la roncola omple l'estómac el doble; en vomitar pringa en Marc Sierra, en Bernat o en Peña), nivell 2 a la discoteca WOW (només roncoles; vomitar = lavabo), nivell 3 barreja ràpida i nivell 4 boss final contra en Pitu (duel de roncoles; en Pitu no és membre, avatar genèric). Registre central a `src/arcade/registry.ts` (el primer és el destacat) i guia + plantilla per afegir jocs a `src/arcade/README.md`. Migració `migracio-arcade-policho.sql` ⚠️ pendent d'executar a Supabase. I sis jocs d'habilitat amb les cares dels membres i 4 nivells cadascun: **Topos** (picar cares; el Rei de les faltes val més, el Rei dels mèrits daurat no es pica, bombes), **Memori** (parelles amb frases del dossier), **Globus** (rebentar globus, bombes), **Diana** (punteria/reflexos), **Atrapa** (arrossegar la cistella) i **Vol** (tipus Flappy). Codi aïllat a `src/pages/Arcade.tsx` + `src/arcade/` (amb `arcade.css` propi; no tocar `index.css` per l'Arcade). Historial a la taula `arcade_scores` (migració `migracio-arcade.sql` executada per l'usuari; els jocs nous necessiten `migracio-arcade-jocs.sql`, ⚠️ pendent que l'usuari l'executi a Supabase; fins llavors els jocs nous funcionen però no guarden puntuacions a la BD real, Topos i Memori sí). El progrés (millors marques, estrelles, desbloqueig) es deriva al client de l'historial. Res de cartes/èxits/dossier derivats de l'Arcade fins que l'usuari ho demani.

## Supabase: scripts ja executats a producció
1. `supabase/schema.sql`
2. `supabase/seed.sql`: 13 membres, recompte 2026, mes 2026-10 i Come admin.
3. `supabase/palmares-2026.sql`: MVPs i antis de gener a setembre de 2026.
4. `supabase/migracio-fotos-cartes.sql`: taula `card_photos`.
5. `supabase/migracio-proves-entrenos.sql`: `trainings.photo_url`, `training_votes` i el bucket `proofs`.
6. `supabase/migracio-exits-esportius.sql`: taula `achievements`.
7. `supabase/migracio-limits-dossier.sql`: límit de 2 expedients/dia i 1 reacció per usuari.
8. `supabase/migracio-foto-propia.sql`: cadascú es pot posar la seva foto base.
9. `supabase/migracio-vot-secret.sql`: paperetes ocultes fins al tancament, esborrar vot + papereta.
10. `supabase/migracio-desempat.sql`: desempat del MVP per menys vots d'anti.
11. `supabase/migracio-desempat-anti.sql`: afegeix el desempat de l'anti per menys vots de MVP.
12. `supabase/migracio-estil-acta.sql`: columna `months.acta_style`.
13. `supabase/migracio-esborrar-propi.sql`: esborrar els propis expedients i comentaris amb codi secret.
14. `supabase/migracio-superadmin.sql`: el Come és superadmin.
15. `supabase/neteja-novembre-2026.sql`: neteja de dades de prova, recompte d'entrenos a 2/11/2026 com a recompte inicial, octubre (MVP Ferran, anti Policho).
16. `supabase/migracio-cartes-vistes.sql`: taula `seen_cards` per als sobres.
17. `supabase/recompte-2026-11-03.sql`: recompte d'entrenos actualitzat a 3/11/2026.
18. `supabase/recompte-fins-octubre.sql`: el recompte inicial passa a ser fins al 31/10.
19. `supabase/recompte-inicial-2026.sql`: recompte inicial definitiu fins al 31/10/2026 (valors absoluts; Bernat 159).
20. `supabase/palmares-2025.sql`: MVPs i antis del 2025 (l'anti, des del març).
21. `supabase/migracio-fotos-vistes.sql`: taula `training_views` (fotos d'una sola visualització per usuari).
22. `supabase/migracio-registre.sql`: registre d'activitat `audit_log` per al superadmin.
23. `supabase/migracio-dossier-nomes-owner.sql`: al dossier, només el superadmin esborra el que no és seu.
24. `supabase/migracio-signar-nom-propi.sql`: només es pot signar amb el teu nom.
25. `supabase/migracio-fotos-dossier.sql`: foto opcional als expedients (⚠️ pendent de confirmar que l'usuari l'ha executat).

Quan un canvi necessiti BD:
- Crea una **migració nova** `supabase/migracio-*.sql` que sigui idempotent (`if not exists`, `drop policy if exists`).
- Afegeix-la també a `schema.sql` per a instal·lacions noves.
- Fes que el client **no peti** si la migració encara no s'ha executat (vegeu com `loadAll` tolera `card_photos` i `training_votes`).
- Després digues a l'usuari que l'executi a Supabase → SQL Editor. Claude no té accés a la BD de producció.

Correspondència de noms (per al palmarès): Pol Come = `come`, Pol Sainz = `polsy`, Pol Guerra = `policho`, Jordi Borderies = `jordi`, Bernat Aloy = `bernat`, Andrés Peña = `pena`, Ferran Quintana = `fq`, Ferran Mateu Dos Santos = `ferran`, Arnau Deig = `deig`, Gerard Morales = `gerard`, Eduard Papaseit = `eduard`, Marc Sierra = `marc`, Josep Pareja = `josep`.

## Com treballar-hi
- **No facis servir `confirm()` ni `alert()` a les pantalles dels membres:** el navegador intern del WhatsApp i d'Instagram no els mostra i el botó no fa res. Fes servir `ConfirmButton` (`components/ui.tsx`, confirmació amb un segon toc) o una confirmació dins la pantalla (com el vot).
- `npm install`, `npm run dev` (mode demo) i `npm run build` (inclou `tsc -b`, que ha de passar sense errors ni variables sense usar).
- Prova els canvis visuals amb Playwright contra `npx vite preview` en mode demo, amb viewport de mòbil (390×844). L'usuari ho fa servir sobretot des del mòbil.
- Commits petits en català i push a `main` (desplega sol).
- Mantén l'estil del codi existent: components funcionals, sense punt i coma, cometes simples, text de la UI en català. Hi ha `.prettierrc` amb aquest estil (no formatis fitxers que no toques).
