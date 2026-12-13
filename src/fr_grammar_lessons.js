// French lessons for the Grammatikkteori screen.
export const FR_GRAMMAR_LESSONS = [
  {
    id: "present",
    icon: "⏱",
    color: "#818cf8",
    title: "Présent",
    subtitle: "Nåtid — det som skjer nå",
    tutorIntro: "La oss starte med grunnsteinen i franskgrammatikken. Présent er den første tidsformen du bør beherske — og heldigvis er den ikke så ulik norsk.",
    sections: [
      {
        type: "text",
        heading: "Hva er présent?",
        body: "Présent er nåtid. Du bruker det til å si hva som skjer akkurat nå, hva du gjør regelmessig, eller noe som alltid er sant — akkurat som «spiser» og «bor» på norsk.",
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "På norsk har vi bare én form: «jeg spiser» — uansett person. I fransk bøyes verbet etter hvem som gjør det.",
        pairs: [
          { fr: "je parle", no: "jeg snakker" },
          { fr: "tu parles", no: "du snakker" },
          { fr: "il/elle parle", no: "han/hun snakker" },
          { fr: "nous parlons", no: "vi snakker" },
          { fr: "vous parlez", no: "dere snakker / De (høflig)" },
          { fr: "ils/elles parlent", no: "de snakker" },
        ],
      },
      {
        type: "tip",
        body: "Uttalen er lurere enn den ser ut! «Parle», «parles» og «parlent» uttales likt (parl). Bare skrivingen er forskjellig.",
      },
      {
        type: "text",
        heading: "Når bruker du présent?",
        body: "Présent brukes i tre situasjoner:",
        items: [
          "Noe som skjer nå: «Je mange.» (Jeg spiser akkurat nå.)",
          "En vane eller noe man gjør regelmessig: «Je mange du pain chaque matin.» (Jeg spiser brød hver morgen.)",
          "En allmenn sannhet: «Paris est la capitale de la France.» (Paris er Frankrikes hovedstad.)",
        ],
      },
      {
        type: "note",
        body: "Présent kan også brukes for nær fremtid, akkurat som norsk: «Je pars demain.» betyr «Jeg drar i morgen» — ikke «Jeg drar nå».",
      },
    ],
  },

  {
    id: "passe-compose",
    icon: "✅",
    color: "#a78bfa",
    title: "Passé composé",
    subtitle: "Fortid — avsluttede hendelser",
    tutorIntro: "Passé composé er fortidsformen du vil bruke mest i samtale. Den tilsvarer både «jeg spiste» og «jeg har spist» på norsk — og det er nettopp der norsktalende kan bli forvirret.",
    sections: [
      {
        type: "text",
        heading: "Hva er passé composé?",
        body: "Passé composé brukes for fullstendige, avsluttede handlinger i fortiden. Det tilsvarer det norske «jeg har spist» og ofte også enkelt «jeg spiste».",
      },
      {
        type: "text",
        heading: "Slik er det bygd opp",
        body: "Passé composé = hjelpeverb (avoir eller être) + participe passé (fortidsform av verbet).",
        items: [
          "J'ai mangé = Jeg har spist / Jeg spiste (avoir + mangé)",
          "Elle est arrivée = Hun ankom / Hun har ankommet (être + arrivée)",
          "Nous avons travaillé = Vi jobbet / Vi har jobbet (avoir + travaillé)",
        ],
      },
      {
        type: "comparison",
        heading: "Norsk vs. fransk — to fortider i én",
        body: "Norsk skiller mellom «spiste» (enkel fortid) og «har spist» (perfektum). Fransk bruker passé composé for begge i hverdagsspråk.",
        pairs: [
          { fr: "J'ai mangé une pizza.", no: "Jeg spiste en pizza. / Jeg har spist en pizza." },
          { fr: "Il est parti hier.", no: "Han dro i går. / Han har dratt i går." },
          { fr: "Nous avons vu ce film.", no: "Vi så den filmen. / Vi har sett den filmen." },
        ],
      },
      {
        type: "warning",
        heading: "Être eller avoir?",
        body: "De fleste verb bruker avoir. Men noen bevegelsesverb og alle refleksive verb bruker être. Husketips for être-verb: tenk på liv og bevegelse (fødes, dø, gå, komme, reise, ankomme, returnere osv.).",
        items: [
          "Je suis né(e) = Jeg ble født",
          "Elle est morte = Hun døde",
          "Nous sommes allés = Vi dro",
          "Il est venu = Han kom",
        ],
      },
    ],
  },

  {
    id: "imparfait",
    icon: "🌫",
    color: "#f59e0b",
    title: "Imparfait",
    subtitle: "Fortid — bakgrunn og vaner",
    tutorIntro: "Her er den store utfordringen for norsktalende: vi skiller ikke mellom «holdt på å spise» og «spiste» på samme måte. I fransk er dette to helt ulike tidsformer.",
    sections: [
      {
        type: "text",
        heading: "Hva er imparfait?",
        body: "Imparfait er fortid for tilstander, vaner og handlinger som var i gang — ikke avsluttet. Du tenker på det som «bakgrunn» i historien, mens passé composé er «forgrunn» (det som skjer og avbryter).",
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Norsk: Vi sier «spiste» for alt. Fransk skiller tydelig:",
        pairs: [
          { fr: "J'ai mangé une pizza. (p.c.)", no: "Jeg spiste en pizza. (én gang, ferdig)" },
          { fr: "Je mangeais une pizza. (imp.)", no: "Jeg holdt på å spise en pizza. (i gang)" },
          { fr: "Je mangeais du pain chaque matin. (imp.)", no: "Jeg spiste brød hver morgen. (vane)" },
        ],
      },
      {
        type: "text",
        heading: "Når bruker du imparfait?",
        items: [
          "Vaner i fortiden: «Quand j'étais enfant, je jouais dehors.» (Da jeg var barn, lekte jeg ute.)",
          "Tilstander og beskrivelser: «Il pleuvait et le ciel était gris.» (Det regnet og himmelen var grå.)",
          "Bakgrunn for en annen handling: «Je mangeais quand il est arrivé.» (Jeg holdt på å spise da han ankom.)",
        ],
      },
      {
        type: "tip",
        body: "Et godt bilde: Tenk på imparfait som filmens bakgrunn (stedslys, atmosfære, vaner) og passé composé som plottet (handlingene som faktisk skjer og driver historien fremover).",
      },
    ],
  },

  {
    id: "futur",
    icon: "🔮",
    color: "#34d399",
    title: "Futur — to måter å si fremtid",
    subtitle: "Futur proche og futur simple",
    tutorIntro: "Å snakke om fremtiden i fransk er faktisk enklere enn du tror. Det finnes to varianter — én for planer og én for spådommer.",
    sections: [
      {
        type: "text",
        heading: "Futur proche — nær fremtid",
        body: "Futur proche brukes for planer og nær fremtid. Du lager det med verbet «aller» i présent + infinitiv av verbet du vil bruke. Det tilsvarer norsk «skal» eller «er i ferd med å».",
        items: [
          "Je vais manger. = Jeg skal spise.",
          "Elle va partir demain. = Hun skal dra i morgen.",
          "Nous allons voir ce film. = Vi skal se den filmen.",
        ],
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Aller + infinitiv i présent er nesten identisk med norsk «skal» — det er like intuitivt.",
        pairs: [
          { fr: "Je vais apprendre le français.", no: "Jeg skal lære meg fransk." },
          { fr: "Tu vas réussir!", no: "Du skal klare det!" },
          { fr: "Il va pleuvoir.", no: "Det skal begynne å regne." },
        ],
      },
      {
        type: "text",
        heading: "Futur simple — enkel fremtid",
        body: "Futur simple brukes for mer formelle spådommer, løfter og noe som vil skje langt frem i tid. Det er mer formelt og litterært. Du legger til endinger direkte på infinitiv.",
        items: [
          "Je parlerai = Jeg vil snakke",
          "Tu seras = Du vil være",
          "Elle viendra = Hun vil komme",
        ],
      },
      {
        type: "tip",
        body: "Tommelregelen: Start med futur proche — det er mest naturlig i hverdagssamtale. Futur simple lærer du bedre når du leser tekster.",
      },
    ],
  },

  {
    id: "conditionnel",
    icon: "💭",
    color: "#f472b6",
    title: "Conditionnel",
    subtitle: "Betinget form — det som ville skje",
    tutorIntro: "Conditionnel er faktisk ganske likt norsk «ville». Du bruker det for å være høflig, snakke hypotetisk, eller si hva du ville gjort om noe var annerledes.",
    sections: [
      {
        type: "text",
        heading: "Hva er conditionnel?",
        body: "Conditionnel tilsvarer norsk «ville»: «Jeg ville gjerne ha...», «Hva ville du gjort?», «Jeg skulle ønske...». Det er også den formen du bruker for å være høflig.",
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Norsk «ville» og conditionnel er svært like i funksjon.",
        pairs: [
          { fr: "Je voudrais un café, s'il vous plaît.", no: "Jeg ville gjerne ha en kaffe, takk." },
          { fr: "Tu devrais étudier.", no: "Du burde studere." },
          { fr: "Si j'avais le temps, je voyagerais.", no: "Hvis jeg hadde tid, ville jeg reist." },
          { fr: "Ce serait bien.", no: "Det ville vært fint." },
        ],
      },
      {
        type: "text",
        heading: "Når bruker du conditionnel?",
        items: [
          "Høflighet: «Je voudrais...» er mye mer høflig enn «Je veux...» (Jeg vil).",
          "Hypotetiske situasjoner: «Si j'étais riche...» (Hvis jeg var rik...)",
          "Indirekte tale: «Elle a dit qu'elle viendrait.» (Hun sa at hun ville komme.)",
          "Ønske eller drøm: «J'aimerais visiter Paris.» (Jeg ville gjerne besøke Paris.)",
        ],
      },
      {
        type: "tip",
        body: "Lær deg «voudrais» (ville gjerne ha) og «aimerais» (ville gjerne) — de er dine mest nyttige høflighetsformer fra dag én.",
      },
    ],
  },

  {
    id: "imperatif",
    icon: "📢",
    color: "#f87171",
    title: "Impératif",
    subtitle: "Bydeform — gi ordre og råd",
    tutorIntro: "Impératif er enklere enn det høres ut — det er bare å gi ordre eller råd, som «Spis!», «Kom!» eller «Ikke glem!» på norsk.",
    sections: [
      {
        type: "text",
        heading: "Hva er impératif?",
        body: "Impératif brukes når du gir en ordre, et råd eller en oppfordring. Det er som norsk bydeform: «Spis», «Gå», «Hjelp meg». I fransk bruker du bare tre personer: tu (du), nous (vi) og vous (dere/De).",
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Bydeform fungerer likt i begge språk — du dropper personpronomen og sier bare verbet.",
        pairs: [
          { fr: "Mange !", no: "Spis!" },
          { fr: "Parle plus doucement.", no: "Snakk roligere." },
          { fr: "Ne parle pas !", no: "Ikke snakk!" },
          { fr: "Allons-y !", no: "La oss dra!" },
          { fr: "Asseyez-vous, s'il vous plaît.", no: "Sett dere / Vær så snill og sett dere." },
        ],
      },
      {
        type: "note",
        body: "Et triks: For -er-verb mister «tu»-formen sitt «s» i impératif. Ikke «tu parles», men «Parle !». Unntaket: «Parles-en!» (Snakk om det!) — da kommer -s tilbake foran «en» og «y».",
      },
      {
        type: "tip",
        body: "Impératif er praktisk for instruksjoner, oppskrifter, kart-retninger og høflige oppfordringer. Du møter det overalt i hverdagen.",
      },
    ],
  },

  {
    id: "participe-passe",
    icon: "🧩",
    color: "#94a3b8",
    title: "Participe passé",
    subtitle: "Fortidspartisipp — byggestein i fortiden",
    tutorIntro: "Participe passé er ikke en tidsform i seg selv — det er en byggestein som brukes i alle de sammensatte tidene. Tenk på det som det norske «spist», «sett» og «gjort».",
    sections: [
      {
        type: "text",
        heading: "Hva er participe passé?",
        body: "Participe passé tilsvarer norsk fortidspartisipp: «spist», «sett», «vært», «gjort». I norsk bruker vi det med «har» (perfektum). I fransk gjør vi det samme — men det kan endre form etter kjønn og tall.",
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Norsk: «Jeg har spist» → «spist» er partisippet. Fransk: «J'ai mangé» → «mangé» er partisippet.",
        pairs: [
          { fr: "mangé (manger)", no: "spist (å spise)" },
          { fr: "vu (voir)", no: "sett (å se)" },
          { fr: "fait (faire)", no: "gjort (å gjøre)" },
          { fr: "été (être)", no: "vært (å være)" },
          { fr: "eu (avoir)", no: "hatt (å ha)" },
        ],
      },
      {
        type: "text",
        heading: "Samsvarsbøying",
        body: "Når être brukes som hjelpeverb, bøyes partisippet etter kjønn og tall — som et adjektiv.",
        items: [
          "Il est arrivé. (han, én) = Han ankom.",
          "Elle est arrivée. (hun, én) = Hun ankom. (+ e)",
          "Ils sont arrivés. (de, menn) = De ankom. (+ s)",
          "Elles sont arrivées. (de, kvinner) = De ankom. (+ es)",
        ],
      },
      {
        type: "tip",
        body: "Med avoir bøyes partisippet vanligvis ikke — «j'ai mangé» for alle. Unntaket er avansert (direkte objekt foran verbet), som du lærer gradvis.",
      },
    ],
  },

  {
    id: "genre",
    icon: "⚖️",
    color: "#e6d3a8",
    title: "Kjønn — genre",
    subtitle: "Maskulin og feminin",
    tutorIntro: "Kjønn er kanskje det første du reagerer på i fransk: hvert eneste substantiv er enten maskulin (le) eller feminin (la). Det finnes ingen nøytrum. Og nei — det er ikke alltid logisk!",
    sections: [
      {
        type: "text",
        heading: "Hva betyr grammatisk kjønn?",
        body: "I norsk har vi grammatisk kjønn (hankjønn, hunkjønn og intetkjønn), men vi er ganske løselige med det i bokmål og bruker ofte bare «en» og «et». I fransk er kjønn strengt — du MÅ lære det for hvert ord, og det påvirker artikkelen, adjektivet og partisippet.",
      },
      {
        type: "comparison",
        heading: "Maskulin vs. feminin",
        pairs: [
          { fr: "le livre (mask.)", no: "boken" },
          { fr: "la maison (fem.)", no: "huset" },
          { fr: "le soleil (mask.)", no: "solen" },
          { fr: "la lune (fem.)", no: "månen" },
          { fr: "le problème (mask.)", no: "problemet" },
          { fr: "la solution (fem.)", no: "løsningen" },
        ],
      },
      {
        type: "text",
        heading: "Noen mønstre å lære",
        items: [
          "Ord som slutter på -tion, -sion, -ure er nesten alltid femininum: la nation, la question, la nature",
          "Ord som slutter på -ment, -eur (maskiner og apparater) er nesten alltid maskulin: le mouvement, le moteur",
          "Ord som slutter på -eur (person) kan være begge: le professeur (lærer, hankjønn) — men la professeure finnes!",
          "Mange ord er uforutsigbare — lær kjønnet sammen med ordet, alltid.",
        ],
      },
      {
        type: "tip",
        body: "Lær alltid substantiv med artikkelen: ikke bare «maison», men «la maison». Da setter kjønnet seg automatisk.",
      },
    ],
  },

  {
    id: "artikler",
    icon: "🔤",
    color: "#fcd34d",
    title: "Artikler",
    subtitle: "le, la, un, une, du, de la",
    tutorIntro: "Artikler er de små ordene foran substantiv. Fransk har tre typer — og én av dem finnes knapt i norsk. La oss gå gjennom dem én etter én.",
    sections: [
      {
        type: "text",
        heading: "Bestemt artikkel (som «-en/-et» på norsk)",
        body: "Bestemt artikkel sier «den/det bestemte».",
        items: [
          "le → maskulin: le chat (katten)",
          "la → feminin: la maison (huset)",
          "l' → foran vokal eller stum h: l'ami (vennen), l'homme (mannen)",
          "les → flertall: les enfants (barna)",
        ],
      },
      {
        type: "text",
        heading: "Ubestemt artikkel (som «en/et» på norsk)",
        body: "Ubestemt artikkel introduserer noe nytt eller uspesifisert.",
        items: [
          "un → maskulin: un livre (en bok)",
          "une → feminin: une maison (et hus)",
          "des → flertall: des enfants (noen barn)",
        ],
      },
      {
        type: "text",
        heading: "Partitiv artikkel — finnes ikke på norsk!",
        body: "Den partitive artikkelen brukes for «noe av» noe som ikke er tellelig. Norsk bruker ingen artikkel her.",
        items: [
          "du pain = (noe) brød → «Je mange du pain.» (Jeg spiser brød.)",
          "de l'eau = (noe) vann → «Tu bois de l'eau.» (Du drikker vann.)",
          "de la musique = (noe) musikk → «Elle écoute de la musique.» (Hun hører på musikk.)",
        ],
      },
      {
        type: "note",
        body: "Etter nekting (ne...pas) forsvinner den ubestemte og partitive artikkelen og erstattes med «de»: «Je mange du pain» → «Je ne mange pas de pain.» (Jeg spiser ikke brød.) Unntak: etter «être» blir artikkelen stående: «Ce n'est pas du pain.»",
      },
    ],
  },

  {
    id: "adjektiver",
    icon: "🎨",
    color: "#7dd3fc",
    title: "Adjektivbøying",
    subtitle: "Adjektiver tilpasser seg substantivet",
    tutorIntro: "I norsk sier vi «en grønn bil» og «et grønt hus» — adjektivet endrer seg litt etter kjønn. I fransk er dette systemet enda mer gjennomført, og adjektivet bøyes etter kjønn OG tall.",
    sections: [
      {
        type: "text",
        heading: "Samsvarsbøying",
        body: "Et adjektiv i fransk bøyes etter kjønnet og antallet til substantivet det beskriver. Grunnformen er maskulin singularis.",
        items: [
          "grand (mask. sg.) = stor",
          "grande (fem. sg.) = stor",
          "grands (mask. pl.) = store",
          "grandes (fem. pl.) = store",
        ],
      },
      {
        type: "comparison",
        heading: "Sammenligning med norsk",
        body: "Norsk har noe av det samme, men enklere — bare to former (intetkjønn + resten).",
        pairs: [
          { fr: "un grand garçon", no: "en stor gutt" },
          { fr: "une grande fille", no: "ei stor jente" },
          { fr: "de grands garçons", no: "store gutter" },
          { fr: "de grandes filles", no: "store jenter" },
        ],
      },
      {
        type: "text",
        heading: "Adjektivets plass",
        body: "De fleste adjektiver kommer ETTER substantivet i fransk — motsatt norsk!",
        items: [
          "une voiture rouge (en rød bil) — rouge kommer etter",
          "un film intéressant (en interessant film) — intéressant etter",
          "Unntak: noen korte, vanlige adjektiv kommer FØR: grand, petit, beau, bon, mauvais, jeune, vieux → un grand homme, une belle maison",
        ],
      },
      {
        type: "tip",
        body: "Lydlig tips: Femininumsendingen -e gjør at den foregående konsonanten uttales. «grand» (grå) vs. «grande» (gråd) — den siste d-en høres.",
      },
    ],
  },

  {
    id: "etre-avoir",
    icon: "🏛",
    color: "#fb923c",
    title: "Être og avoir",
    subtitle: "Å være og å ha — de to viktigste verbene",
    tutorIntro: "Être (å være) og avoir (å ha) er de to absolutt viktigste verbene i franskgrammatikken. De brukes ikke bare alene, men som hjelpeverb i alle sammensatte tider. Uregelmessige og umulige å unngå.",
    sections: [
      {
        type: "comparison",
        heading: "Être — å være",
        body: "Être i présent:",
        pairs: [
          { fr: "je suis", no: "jeg er" },
          { fr: "tu es", no: "du er" },
          { fr: "il/elle est", no: "han/hun er" },
          { fr: "nous sommes", no: "vi er" },
          { fr: "vous êtes", no: "dere er / De er" },
          { fr: "ils/elles sont", no: "de er" },
        ],
      },
      {
        type: "comparison",
        heading: "Avoir — å ha",
        body: "Avoir i présent:",
        pairs: [
          { fr: "j'ai", no: "jeg har" },
          { fr: "tu as", no: "du har" },
          { fr: "il/elle a", no: "han/hun har" },
          { fr: "nous avons", no: "vi har" },
          { fr: "vous avez", no: "dere har / De har" },
          { fr: "ils/elles ont", no: "de har" },
        ],
      },
      {
        type: "text",
        heading: "Som hjelpeverb i passé composé",
        body: "Être og avoir brukes som hjelpeverb for å danne sammensatte tider:",
        items: [
          "avoir + p.p. → de fleste verb: j'ai mangé (jeg spiste)",
          "être + p.p. → noen bevegelsesverb og refleksive: je suis allé(e) (jeg dro)",
        ],
      },
      {
        type: "warning",
        heading: "Noen triks med avoir",
        body: "Avoir brukes i noen uttrykk der norsk ofte bruker «å være»:",
        items: [
          "J'ai faim. = Jeg er sulten. (ha sult)",
          "J'ai soif. = Jeg er tørst. (ha tørst)",
          "J'ai chaud/froid. = Jeg er varm/kald. (ha varmt/kaldt)",
          "J'ai peur. = Jeg er redd. (ha frykt)",
          "Tu as raison. = Du har rett.",
        ],
      },
    ],
  },

  {
    id: "reflexive",
    icon: "🔄",
    color: "#2dd4bf",
    title: "Refleksive verb",
    subtitle: "Verb med «seg» — se lever, s'appeler",
    tutorIntro: "Refleksive verb er verb der handlingen retter seg tilbake mot den som gjør den — «å kle seg», «å hete», «å huske». Fransk bruker dem mye mer enn norsk.",
    sections: [
      {
        type: "text",
        heading: "Hva er et refleksivt verb?",
        body: "Et refleksivt verb har et pronomen (me, te, se, nous, vous, se) foran verbet som viser at handlingen er rettet mot seg selv. På norsk sier vi «vasker seg», «kaller seg», «føler seg».",
      },
      {
        type: "comparison",
        heading: "S'appeler — å hete",
        body: "Et av de første du lærte:",
        pairs: [
          { fr: "Je m'appelle Pierre.", no: "Jeg heter Pierre. (kaller meg)" },
          { fr: "Tu t'appelles comment ?", no: "Hva heter du?" },
          { fr: "Il s'appelle Henri.", no: "Han heter Henri." },
        ],
      },
      {
        type: "comparison",
        heading: "Se lever — å stå opp",
        body: "Merk at pronomen endrer seg etter person:",
        pairs: [
          { fr: "Je me lève.", no: "Jeg står opp." },
          { fr: "Tu te lèves.", no: "Du står opp." },
          { fr: "Il se lève.", no: "Han står opp." },
          { fr: "Nous nous levons.", no: "Vi står opp." },
          { fr: "Vous vous levez.", no: "Dere står opp." },
          { fr: "Ils se lèvent.", no: "De står opp." },
        ],
      },
      {
        type: "tip",
        body: "Refleksive verb bruker alltid être i passé composé: «Je me suis levé(e).» (Jeg stod opp.)",
      },
      {
        type: "note",
        body: "Mange refleksive verb i fransk har ingen direkte parallell i norsk. «Se souvenir» (å huske), «s'en aller» (å gå sin vei), «se tromper» (å ta feil). Bare lær dem som hele uttrykk.",
      },
    ],
  },
];
