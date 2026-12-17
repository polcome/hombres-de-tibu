-- Sala Arcade: joc destacat «Policho: Missió Cervesa».
-- Amplia el check de arcade_scores.game perquè accepti 'policho'.
-- Idempotent: es pot executar més d'un cop sense trencar res.
-- ⚠️ Cal executar-lo a Supabase → SQL Editor; fins llavors el joc
-- funciona igual, però les seves puntuacions no es guarden a la BD real.

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'arcade_scores'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%game%'
  loop
    execute format('alter table arcade_scores drop constraint %I', c.conname);
  end loop;
end $$;

alter table arcade_scores
  add constraint arcade_scores_game_check
  check (game in ('policho', 'topos', 'memori', 'globus', 'diana', 'atrapa', 'vol'));

notify pgrst, 'reload schema';
