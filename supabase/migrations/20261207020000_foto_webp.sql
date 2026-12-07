-- =====================================================================
-- MachePam · Migration 7 : le bucket foto n'accepte plus que le WebP
--
-- Règle 2 (pas d'EXIF ni de GPS) : le site réencode toutes les photos en
-- WebP sur le téléphone, ce qui retire les métadonnées. Le bucket acceptait
-- encore JPEG et PNG : un envoi direct par l'API pouvait déposer une photo
-- d'origine, avec sa position GPS.
--
-- Limite : Storage contrôle le type déclaré, pas le contenu du fichier.
-- Bloquer un JPEG déguisé en WebP demanderait une vérification côté serveur
-- (fonction Edge), prévue plus tard si besoin.
-- Les fichiers déjà en ligne ne sont pas touchés.
-- =====================================================================

begin;

update storage.buckets
set allowed_mime_types = array['image/webp']
where id = 'foto';

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'foto' and allowed_mime_types = array['image/webp']) then
    raise exception 'contrôle : le bucket foto accepte encore d''autres formats que le WebP';
  end if;
end;
$$;

commit;
