-- Phase 3, étape 3 : taux USD/HTG du jour, saisi à la main, et prix entiers.
--   - table taux_change : un taux par jour, saisi dans l'éditeur SQL ;
--   - taux_du_jour() : le dernier taux saisi ;
--   - prix_htg : n'est plus une colonne au taux fixe de 131, mais un champ
--     calculé (fonction prix_htg(annonces)) au taux du jour. PostgREST le
--     filtre comme une colonne : ?prix_htg=gte.1000 marche comme avant ;
--   - prix en nombre entier (PRD EF-13), arrondi pour les annonces existantes.
-- Rejouable sans erreur.

-- ---------- Taux ----------
create table if not exists public.taux_change (
  jour date primary key default current_date,
  -- Nombre de gourdes pour 1 dollar US. Bornes larges : elles attrapent
  -- seulement une faute de frappe (1.31 ou 1310 au lieu de 131).
  usd_htg numeric(8, 2) not null check (usd_htg between 50 and 1000),
  saisi_le timestamptz not null default now()
);

-- Premier taux : celui qui était écrit en dur jusqu'ici
insert into public.taux_change (jour, usd_htg)
select current_date, 131
where not exists (select 1 from public.taux_change);

alter table public.taux_change enable row level security;
drop policy if exists "taux lisible par tous" on public.taux_change;
create policy "taux lisible par tous" on public.taux_change for select using (true);
revoke all on public.taux_change from anon, authenticated;
grant select on public.taux_change to anon, authenticated;

create or replace function public.taux_du_jour()
returns numeric
language sql stable
set search_path = ''
as $$
  select usd_htg from public.taux_change
  where jour <= current_date
  order by jour desc
  limit 1
$$;

-- ---------- Prix entiers ----------
-- La colonne générée dépend de prix : elle part avant le changement de type.
alter table public.annonces drop column if exists prix_htg;
alter table public.annonces alter column prix type bigint using round(prix);

-- ---------- Prix en gourdes, au taux du jour ----------
create or replace function public.prix_htg(a public.annonces)
returns numeric
language sql stable
set search_path = ''
as $$
  select case when a.devise = 'USD' then round(a.prix * public.taux_du_jour()) else a.prix end
$$;

revoke all on function public.taux_du_jour() from public;
revoke all on function public.prix_htg(public.annonces) from public;
grant execute on function public.taux_du_jour() to anon, authenticated;
grant execute on function public.prix_htg(public.annonces) to anon, authenticated;

-- ---------- Contrôles (lecture seule) ----------
do $$
begin
  if public.taux_du_jour() is null then
    raise exception 'taux_change : aucun taux saisi';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.taux_change'::regclass) then
    raise exception 'taux_change : RLS manquante';
  end if;
  if has_table_privilege('anon', 'public.taux_change', 'insert')
     or has_table_privilege('authenticated', 'public.taux_change', 'update') then
    raise exception 'taux_change : écriture ouverte à l''API';
  end if;
end $$;
