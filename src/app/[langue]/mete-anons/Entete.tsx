// Titre de la page, posé en haut de la colonne du formulaire (la colonne
// « Jan l ap parèt » s'aligne dessus sur ordinateur)
export default function Entete({ titre, sousTitre }: { titre: string; sousTitre?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold md:text-[30px]">{titre}</h1>
      {sousTitre && <p className="mt-1 text-muted">{sousTitre}</p>}
    </div>
  );
}
