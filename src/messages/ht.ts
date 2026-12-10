// Textes affichés, en kreyòl (langue par défaut). Clés en anglais, rangées par
// domaine (CLAUDE.md). Les trous s'écrivent {nom} et se remplissent avec
// remplir() (src/messages/remplir.ts) : de simples chaînes, qui passent d'un
// composant serveur à un composant client et se traduisent sans toucher au code.
//
// Ne pas importer ce fichier dans un composant client : il partirait en entier
// dans le JavaScript du navigateur. Le composant serveur parent passe au
// composant client les seuls textes dont il a besoin (props).
//
// Les noms kreyòl des catégories, départements et états viennent de
// src/lib/haiti.ts (recopie de la base) ; fr.ts et en.ts les traduisent.
// Les communes gardent leur nom kreyòl dans toutes les langues.
//
// fr.ts et en.ts ont le type Messages : une clé oubliée ne compile pas.

import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";

const noms = (liste: readonly { slug: string; nom: string }[]): Record<string, string> =>
  Object.fromEntries(liste.map((e) => [e.slug, e.nom]));

export const ht = {
  common: {
    free: "Gratis",
    loading: "Chajman…",
    notFoundTitle: "Anons pa jwenn · MachePam",
    close: "Fèmen",
  },

  // Noms des référentiels, par slug
  names: {
    categories: noms(CATEGORIES),
    departments: noms(DEPARTEMENTS),
    conditions: noms(ETATS),
  },

  status: {
    "poko-pibliye": "Poko pibliye",
    aktif: "Aktif",
    vann: "Vann",
    "ap-verifye": "N ap verifye l",
    ekspire: "Ekspire",
    kache: "Kache otomatikman",
    "kache-ekip": "Ekip la kache l",
  },

  sort: {
    pertinans: "Pi bon rezilta",
    resan: "Plis resan",
    "pri-ba": "Pri ki pi ba",
    "pri-wo": "Pri ki pi wo",
  },

  limits: {
    activeWithQuota: "Ou gen {max} anons aktif deja. Make youn vann oswa efase youn pou w ka mete yon lòt.",
    active: "Ou gen kantite anons aktif ou gen dwa a deja. Make youn vann oswa efase youn pou w ka mete yon lòt.",
    dailyWithQuota: "Ou deja pibliye {max} anons nan 24 èdtan. Tann demen pou w mete yon lòt.",
    daily: "Ou deja pibliye tout anons ou gen dwa nan 24 èdtan. Tann demen pou w mete yon lòt.",
    banned: "Ekip MachePam bloke kont ou. Ou pa ka pibliye ni chanje anons ankò.",
  },

  expiry: {
    reminderSoon: "Ekspire jodi a oswa demen",
    reminderDays: "Ekspire nan {jours} jou",
    inDays: "ekspire nan {jours} jou",
    today: "Ekspire jodi a",
    yesterday: "Ekspire yè",
    daysAgo: "Ekspire {jours} jou de sa",
  },

  // Codes renvoyés par les schémas Zod (src/lib/validation) → message sous le champ
  validation: {
    titleLength: "Tit la dwe gen ant 5 ak 100 karaktè.",
    descriptionLength: "Deskripsyon an twò long (3000 karaktè maksimòm).",
    category: "Chwazi yon kategori.",
    currency: "Chwazi HTG oswa $ US.",
    department: "Chwazi yon depatman.",
    commune: "Ekri komin nan.",
    neighborhoodLength: "Non katye a twò long (60 karaktè maksimòm).",
    neighborhoodShort: "Ekri non katye a an antye.",
    price: "Mete yon pri ki valab, an chif san santim. Egzanp : 185000",
    condition: "Di nan ki eta bagay la ye.",
    email: "Imèl sa a pa bon. Egzanp : non@gmail.com",
    code: "Mete 6 chif kòd la.",
    reason: "Chwazi yon rezon.",
    commentLength: "500 karaktè pou pi plis.",
  },

  // Coordonnées interdites dans une annonce (src/lib/validation/coordonnees.ts)
  contactDetails: {
    telefon: "Pa mete nimewo telefòn : moun yo ap kontakte w sou WhatsApp ak bouton an.",
    whatsapp: "Pa mete lyen WhatsApp : moun yo ap kontakte w sou WhatsApp ak bouton an.",
    imel: "Pa mete adrès imèl : moun yo ap kontakte w sou WhatsApp ak bouton an.",
    adres: "Pa mete adrès egzak ou. Mete sèlman non katye a.",
  },

  report: {
    reasons: {
      eskwokri: "Se yon eskwokri",
      "atik-entedi": "Atik entèdi",
      double: "Anons double",
      "move-kategori": "Move kategori",
      lot: "Lòt rezon",
    },
    notices: {
      ok: "Mèsi. Ekip MachePam ap gade anons lan.",
      limit: "Ou siyale twòp anons jodi a. Eseye ankò demen.",
      ere: "Nou pa t rive voye siyalman an. Eseye ankò.",
    },
    link: "Siyale anons sa a",
    already: "Ou te siyale anons sa a deja. Mèsi.",
    question: "Poukisa w ap siyale l?",
    anonymous: "Vandè a pap konnen se ou.",
    details: "Plis detay (si w vle)",
    submit: "Voye siyalman an",
  },

  duration: {
    minutes: "{n} min",
    hours: "{n} è",
    days: "{n} jou",
    since: "depi {duree}",
  },

  whatsapp: {
    message: "Bonjou, mwen wè anons ou sou MachePam : “{titre}”. Li toujou disponib ?",
  },

  site: {
    title: "MachePam · Achte ak vann an Ayiti",
    description:
      "Anons gratis an Ayiti : moto, machin, kay, tè, telefòn, sèvis. Kontakte vandè a dirèkteman sou WhatsApp.",
    skipToContent: "Ale nan kontni an",
    madeFor: "Fèt pou Ayiti",
    footerSafety: "Achte ak vann an sekirite : rankontre nan yon kote piblik.",
    languages: "Lang",
  },

  header: {
    homeLabel: "MachePam, akèy",
    navLabel: "Kont",
    favorites: "Favori",
    myAccount: "Kont mwen",
    signIn: "Konekte",
    publishShort: "Pibliye",
    publish: "Pibliye yon anons",
    home: "Akèy",
    myListings: "Anons mwen",
    profile: "Pwofil",
    signOut: "Dekonekte",
    mainNav: "Navigasyon",
  },

  favorite: {
    add: "Mete l nan favori",
    remove: "Retire l nan favori",
    save: "Sove",
  },

  home: {
    title: "Achte ak vann fasil, toupre lakay ou.",
    subtitle: "Moto, machin, kay, telefòn, sèvis… nan tout 10 depatman yo.",
    what: "Kisa",
    searchPlaceholder: "Moto, iPhone, kay…",
    category: "Kategori",
    allCategories: "Tout kategori",
    where: "Ki kote",
    allDepartments: "Tout depatman",
    search: "Chèche",
    filters: "Filtè",
    commune: "Komin",
    allCommunes: "Tout komin",
    pickDepartmentFirst: "Chwazi yon depatman anvan",
    price: "Pri",
    priceMin: "Min",
    priceMinLabel: "Pri minimòm",
    priceMax: "Maks",
    priceMaxLabel: "Pri maksimòm",
    condition: "Eta",
    withPhotos: "Sèlman anons avèk foto",
    showResults: "Wè rezilta yo",
    clearAll: "Efase tout",
    otherListings: "Lòt anons yo",
    results: "{n} rezilta",
    resultsFor: "{n} rezilta pou « {q} »",
    latest: "Dènye anons",
    department: "Depatman",
    withPhotosShort: "Avèk foto",
    removeFilter: "Retire « {filtre} »",
    all: "Tout",
    searchPrompt: "Sa w ap chache?",
    allHaiti: "Tout Ayiti",
    searchHint: "Tout Ayiti · tout kategori",
    clearFilters: "Efase filt yo",
    sortBy: "Klase",
    sortLabel: "Klase :",
    emptyTitle: "Poko gen anons sou MachePam.",
    emptyText: "Se ou ki ka mete premye a !",
    publish: "Mete yon anons",
    noResultTitle: "Nou pa jwenn okenn anons.",
    noResultText: "Eseye chanje filt yo oswa chèche yon lòt mo.",
    seeAll: "Wè tout anons yo",
    moreLabel: "Plis anons",
    loadMore: "Chaje plis",
    backToStart: "Tounen nan kòmansman",
  },

  listing: {
    priceNegotiable: "Pri a ka negosye",
    publishedOn: "Pibliye {date}",
    seller: "Vandè",
    sellerLabel: "Vandè : {nom}",
    directContact: "Kontak dirèk sou WhatsApp",
    description: "Deskripsyon",
    safetyTitle: "Konsèy sekirite",
    safetyMeet: "Rankontre vandè a nan yon kote piblik, lajounen.",
    safetyMoney: "Pa janm voye lajan anvan ou wè sa w ap achte a.",
    safetyPapers: "Pou yon tè oswa yon kay, verifye papye yo ak yon notè.",
    contact: "Kontakte sou WhatsApp",
    messageHint: "Mesaj la ap gen tit anons lan ladan l deja.",
    numberHidden: "Nimewo vandè a pa parèt sou sit la.",
    share: "Pataje",
    shareText: "Gade anons sa a sou MachePam : {titre} {url}",
    breadcrumb: "Chemen",
    allPhotos: "Wè {n} foto yo",
    back: "Retounen nan anons yo",
    photos: "Foto ({n})",
    photoAlt: "{titre}, foto {i} sou {n}",
    swipe: "Glise pou wè lòt foto yo",
    contactNotices: {
      limit: "Ou kontakte twòp vandè nan yon èdtan. Tann yon ti tan epi eseye ankò.",
      "san-nimewo": "Vandè sa a poko mete nimewo WhatsApp li. Eseye ankò pita.",
      ere: "Nou pa t rive louvri WhatsApp. Eseye ankò.",
    },
  },

  favorites: {
    title: "Favori mwen",
    metaTitle: "Favori mwen · MachePam",
    emptyTitle: "Ou poko gen favori.",
    emptyText: "Touche ♡ sou yon anons pou w jwenn li isit la pita.",
    browse: "Gade anons yo",
    unavailable: "Anons sa a pa disponib ankò : li vann, li ekspire oswa yo retire l.",
    remove: "Retire l nan favori",
  },

  profile: {
    title: "Pwofil mwen",
    metaTitle: "Pwofil mwen · MachePam",
    beforePublishing: "Anvan ou pibliye, nou bezwen non ou ak nimewo WhatsApp ou.",
    signedInAs: "Konekte ak {email}.",
    yourAccount: "kont ou",
    goToModeration: "Ale nan moderasyon",
    form: {
      name: "Non ou (oswa non biznis ou)",
      namePlaceholder: "Jean-Robert…",
      whatsapp: "Nimewo WhatsApp",
      whatsappHelp: "Achtè ki konekte yo ap kontakte w sou nimewo sa a. Li pa parèt sou anons ou yo.",
      whatsappPlaceholder: "+509 3712 3456…",
      saved: "Pwofil la anrejistre.",
      saving: "Ap anrejistre…",
      save: "Anrejistre pwofil la",
    },
    errors: {
      name: "Mete yon non ant 2 ak 60 karaktè.",
      whatsapp: "Nimewo sa a pa bon. Egzanp : 3712 3456 oswa +509 3712 3456.",
      saveFailed: "Nou pa rive anrejistre pwofil la. Eseye ankò.",
    },
    deleteAccount: {
      title: "Efase kont mwen",
      warning: "Sa ap efase kont ou nèt : non ou, nimewo WhatsApp ou, tout anons ou yo ak foto yo. Ou pa p ka retounen dèyè.",
      // Mot à taper, en majuscules
      confirmWord: "EFASE",
      confirmLabel: "Ekri {mot} pou konfime",
      confirmError: "Ekri {mot} pou konfime.",
      deleting: "Ap efase…",
      submit: "Efase kont mwen nèt",
      failed: "Nou pa rive efase kont lan. Eseye ankò.",
    },
  },

  signIn: {
    metaTitle: "Konekte · MachePam",
    cardTitle: "Konekte oswa enskri",
    title: "Byenveni sou MachePam",
    subtitle: "Konekte pou pibliye ak jere anons ou yo.",
    linkExpired: "Lyen an pa mache ankò (li ekspire oswa li deja itilize). Mande yon nouvo kòd.",
    form: {
      email: "Imèl",
      emailPlaceholder: "non@gmail.com…",
      sending: "Ap voye…",
      send: "Voye kòd la",
      or: "oswa",
      whatsapp: "Resevwa kòd la sou WhatsApp",
      comingSoon: "Ap vini byento",
      later: "Pita",
      terms:
        "Pa gen modpas. Si ou poko gen kont, n ap kreye l pou ou. Lè ou konekte, ou dakò ak kondisyon itilizasyon yo ak règ vi prive MachePam.",
      changeEmail: "Chanje imèl la",
      checkEmail: "Tcheke imèl ou",
      // {email} est affiché en gras
      codeSent: "Nou voye yon kòd {n} chif nan {email}. Si ou pa wè l, gade nan dosye Spam lan.",
      code: "Kòd la",
      verifying: "Ap verifye…",
      confirm: "Konfime",
      linkAlso: "Ou ka klike sou lyen ki nan imèl la tou.",
      resendIn: "Ou ka mande yon lòt kòd nan {temps}",
      resend: "Voye yon lòt kòd",
    },
    errors: {
      tooManyCodes: "Ou mande twòp kòd pou imèl sa a. Tann yon èdtan epi eseye ankò.",
      tooManyRequests: "Twòp demann. Tann kèk minit epi eseye ankò.",
      sendFailed: "Nou pa rive voye imèl la. Verifye adrès la epi eseye ankò.",
      changeEmail: "Chanje imèl la epi mande yon nouvo kòd.",
      tooManyAttempts: "Twòp esè. Tann kèk minit epi eseye ankò.",
      badCode: "Kòd la pa bon oswa li ekspire. Verifye l, oswa mande yon lòt kòd.",
    },
  },

  myListings: {
    metaTitle: "Anons mwen · MachePam",
    title: "Anons mwen",
    publish: "Pibliye yon anons",
    profile: "Pwofil",
    signOut: "Dekonekte",
    empty: "Ou poko gen okenn anons.",
    publishFirst: "Mete premye anons ou",
    tabsLabel: "Triye anons yo",
    tabs: {
      tout: "Tout",
      aktif: "Aktif",
      ekspire: "Ekspire",
      vann: "Vann",
      verifye: "N ap verifye l",
    },
    emptyTab: "Pa gen anons nan pati sa a.",
    stats: "{vues} vizit · {n} klik WhatsApp · {expiration}",
    underReview: "Kache pandan ekip MachePam ap gade l",
    publishedOn: "Pibliye {date}",
    reviewNote: "Anons sa a resevwa plizyè siyalman. Yon moun nan ekip MachePam ap gade l anvan 24 è.",
    hiddenNote: "Ekip MachePam kache anons sa a apre li fin gade l.",
    renew: "Renouvle pou 30 jou",
    renewShort: "Renouvle",
    reviewBanner: "« {titre} » resevwa plizyè siyalman. Yon moun nan ekip MachePam ap gade l anvan 24 è.",
    hiddenBanner: "Ekip MachePam kache « {titre} » apre li fin gade l.",
    columns: { listing: "Anons", status: "Estati", views: "Vizit", clicks: "Klik WhatsApp", date: "Dat", actions: "Aksyon" },
    edit: "Modifye",
    markSold: "Make vann",
    moreActions: "Plis aksyon pou {titre}",
    view: "Wè anons lan",
    relist: "Remete l an vant",
    deleteConfirm: "Efase anons “{titre}” nèt ? Ou pa ka retounen dèyè.",
    deleting: "Ap efase…",
    delete: "Efase",
  },

  publish: {
    metaTitle: "Mete yon anons · MachePam",
    title: "Mete yon anons",
    subtitle: "Gratis. Achtè yo ap kontakte w dirèkteman sou WhatsApp.",
    goToMyListings: "Ale nan anons mwen yo",
    editMetaTitle: "Modifye anons · MachePam",
    editTitle: "Modifye anons lan",
    myAccount: "Kont mwen",
    errors: {
      photos: "Foto yo pa valab. Retire yo epi mete yo ankò ({max} maksimòm).",
      publishFailed: "Nou pa rive pibliye anons lan. Verifye koneksyon ou epi eseye ankò.",
      notYours: "Anons sa a pa egziste ankò oswa li pa pou ou.",
      saveFailed: "Nou pa rive anrejistre chanjman yo. Verifye koneksyon ou epi eseye ankò.",
    },
  },

  // Formulaire d'annonce (composant client : reçu en props)
  listingForm: {
    draftSaved: "Poko pibliye · sove sou telefòn ou",
    draft: "Poko pibliye",
    startOver: "Rekòmanse a zewo",
    details: "Detay",
    title: "Tit",
    titleHelp: "Egzanp : Moto Haojue 125 2023, papye an règ",
    titlePlaceholder: "Kisa w ap vann…",
    category: "Kategori",
    pickCategory: "Chwazi yon kategori",
    condition: "Eta",
    price: "Pri",
    pricePlaceholder: "185000…",
    currency: "Lajan",
    equivalent: "≈ {montant} dapre to jodi a",
    negotiable: "Pri a ka negosye",
    free: "Se gratis",
    location: "Kote",
    department: "Depatman",
    pick: "Chwazi",
    commune: "Komin",
    communePlaceholder: "Dèlma…",
    neighborhood: "Katye (si ou vle)",
    neighborhoodHelp: "Sèlman non katye a. Pa janm mete adrès egzak ou.",
    neighborhoodPlaceholder: "Dèlma 33…",
    description: "Deskripsyon",
    descriptionHelp: "Pa mete nimewo telefòn : moun yo ap kontakte w sou WhatsApp ak bouton an.",
    descriptionPlaceholder: "Ane, kilomèt, sa ki enkli… Plis detay = plis achtè.",
    publish: "Pibliye anons lan",
    publishing: "Ap pibliye…",
    save: "Anrejistre chanjman yo",
    saving: "Ap anrejistre…",
    photosUploading: "Foto yo poko fin voye…",
    preview: "Jan l ap parèt",
    previewTitle: "Tit anons ou a",
    freePrice: "Gratis",
    tipsTitle: "Pou vann pi vit",
    tipPhotos: "Mete foto klè, nan bon limyè.",
    tipCondition: "Ekri eta a onètman.",
    tipDuration: "Anons lan dire 30 jou, ou ka renouvle l.",
    photos: {
      label: "Foto",
      count: "· {n} sou {max}",
      max: "{max} foto maksimòm.",
      uploadFailed: "Yon foto pa rive monte. Verifye koneksyon ou epi eseye ankò.",
      main: "Prensipal",
      makeMain: "Fè foto {i} vin premye foto",
      remove: "Retire foto {i}",
      photoAlt: "Foto {i}",
      uploading: "Ap monte…",
      add: "Ajoute",
      help: "Foto yo konprese sou telefòn ou. Nou retire pozisyon GPS yo. Touche ★ pou chwazi premye foto a.",
      drop: "Rale foto yo isit la oswa klike pou chwazi.",
    },
  },

  moderation: {
    metaTitle: "Moderasyon · MachePam",
    title: "Moderasyon",
    pending: "An atant",
    empty: "Pa gen okenn siyalman k ap tann.",
    listLabel: "Anons ki siyale",
    reports: "{n} siyalman",
    pickOne: "Chwazi yon anons nan lis la pou w wè detay yo.",
    counters: {
      pending: "Siyalman an atant",
      autoHidden: "Anons kache otomatikman",
      averageTime: "Tan mwayen pou trete",
      bannedThisWeek: "Kont bani semèn sa a",
    },
    noName: "Vandè san non",
    memberSince: "manm depi {date}",
    listingsCount: "{n} anons",
    view: "Wè anons lan",
    note: "Nòt pou ekip la (si w vle)",
    restore: "Remete l",
    keepOnline: "Kite l sou sit la",
    keepHidden: "Kenbe kache",
    hide: "Kache l",
    ban: "Bani vandè a",
    banWarning: "Tout anons li yo ap kache, epi li pap ka pibliye ankò.",
    banConfirm: "Wi, bani vandè a",
    notices: {
      remete: "Anons lan tounen sou sit la.",
      "kenbe-kache": "Anons lan rete kache.",
      bani: "Vandè a bani. Tout anons li yo kache.",
      ere: "Sa pa t mache. Rechaje paj la epi eseye ankò.",
      "pa-posib": "Ou pa ka fè sa pou anons sa a (vandè a bani deja, oswa se yon moderatè).",
    },
  },

  // Page affichée sans connexion par le service worker (public/sw.js)
  offline: {
    metaTitle: "San koneksyon · MachePam",
    title: "Ou pa konekte sou entènèt",
    text: "Nou pa ka montre paj sa a kounye a. Tcheke koneksyon ou epi eseye ankò.",
    saved: "Paj ou te deja louvri yo ap toujou mache san entènèt.",
    retry: "Eseye ankò",
    home: "Ale nan akèy",
  },

  // Mode économie de données (pied de page, fiche)
  dataSaver: {
    label: "Ekonomize done",
    on: "Limen",
    off: "Etenn",
    help: "Mwens foto, pa gen chajman davans.",
    showPhotos: "Wè foto yo an gwo ({n})",
    note: "Ekonomi done limen : yon ti foto sèlman.",
  },

  ogImage: {
    alt: "MachePam · Achte ak vann an Ayiti",
    tagline: "Achte ak vann fasil, toupre lakay ou.",
    subtitle: "Moto, machin, kay, telefòn, sèvis… an Ayiti",
  },
};

export type Messages = typeof ht;
