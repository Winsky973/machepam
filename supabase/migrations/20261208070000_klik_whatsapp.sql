-- Phase 3, étape 7 : nombre de contacts WhatsApp par annonce, pour le vendeur
-- (Anons mwen : « 6 klik WhatsApp »). Le journal evenements_contact reste
-- fermé à l'API : cette fonction ne renvoie que des totaux, et seulement pour
-- les annonces du compte connecté. Jamais l'identité des acheteurs.
-- Rejouable sans erreur.

create or replace function public.klik_mes_annonces()
returns table (annonce_id uuid, klik int)
language sql
stable
security definer
set search_path = ''
as $$
  select e.annonce_id, count(*)::int
  from public.evenements_contact e
  join public.annonces a on a.id = e.annonce_id
  where a.vendeur_id = auth.uid()
  group by e.annonce_id
$$;

revoke all on function public.klik_mes_annonces() from public, anon;
grant execute on function public.klik_mes_annonces() to authenticated;
