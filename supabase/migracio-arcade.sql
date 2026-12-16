-- Sala Arcade (Fase 1): historial de partides de Topos i Memori.
-- El progrés de cada membre (millor puntuació, estrelles, nivell desbloquejat)
-- es deriva al client d'aquest historial; no cal cap altra taula.
-- Idempotent: es pot executar més d'un cop sense trencar res.

create table if not exists arcade_scores (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  game text not null check (game in ('topos', 'memori')),
  level int not null check (level between 1 and 4),
  score int not null check (score >= 0 and score <= 100000),
  stars int not null default 0 check (stars between 0 and 3),
  duration_ms int,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists arcade_scores_game_level_score_idx
  on arcade_scores (game, level, score desc);
create index if not exists arcade_scores_member_idx
  on arcade_scores (member_id);

alter table arcade_scores enable row level security;

-- Tothom veu les puntuacions (rànquings), com la resta de l'app
drop policy if exists "read arcade scores" on arcade_scores;
create policy "read arcade scores" on arcade_scores for select using (true);

-- Només pots guardar partides teves (cal sessió)
drop policy if exists "own arcade scores insert" on arcade_scores;
create policy "own arcade scores insert" on arcade_scores for insert
  with check (member_id = current_member_id());

-- Sense update per a ningú; esborrar, només admins (per netejar trampes)
drop policy if exists "admin deletes arcade scores" on arcade_scores;
create policy "admin deletes arcade scores" on arcade_scores for delete using (is_admin());

notify pgrst, 'reload schema';
