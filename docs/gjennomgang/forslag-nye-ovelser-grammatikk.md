# Forslag: 3 nye grammatikkøvelser

Kun forslag. Ingenting bygges før Peter har valgt.

Alle tre trener det du trenger for å følge en sykkelsending: **hvor mange**, **når** og **om det skjedde**. Ingen finnes fra før (sjekket mot `inventar.md`, `src/exercises.jsx`, `spillforslag.md` og `spec-nye-spill.md`).

## Felles for alle tre
- **Hør først.** Teksten vises etter svaret. Knapper for å høre igjen og sakte.
- **Store knapper, lite tekst.** Ingen fritekst. Ingen prøv igjen (valg, beslutning 4).
- **Feil kort** kommer tilbake én gang på slutten.
- **Norsk oversettelse:** bare ordets grunnoversettelse (`no`) eller setninger fra grammatikkbanken. Aldri oversettelsen i `forms`. Mange av dem er gale (G9, f.eks. «jeg har forstå»).
- **Poeng (forslag, Peter bestemmer):** teller i dagens aktivitet som grammatikk. Ingen ordpoeng.
- **Gjenbruk fra rammen:** `ExerciseFrame`, `FeedbackBox`, `ResultScreen`, `EmptyState`, `OptionButton`, `SpeakableWord`, `useRoundProgress`, `requeueAtEnd`, `instruction()`.
- **Delte filer:** ny rad i `exercises.jsx`, ny rute i `App.jsx`, nye tekster i `instructions.js`.
- **AI:** ingen av dem. Testes med vanlige enhetstester og falsk `speak`.
- **Må sjekkes med øret** før bygging: at opplesningen skiller formene tydelig. Det er ikke testet.

## 1. Én eller flere?

**Du gjør:**
1. Hører et ord med artikkel, f.eks. «les cols».
2. Trykker **Én** eller **Flere**.
3. Ser ordet, lydskriften og hva det betyr. Ved feil hører du begge: «le col», «les cols».

**Hjelper:** *le* og *les* er en liten lydforskjell med stor betydning. «Le coureur» er én rytter, «les coureurs» er flere. Trener øret, nesten uten lesing.

**Ord fra:**
- Ordbanken: substantiv som har både `n` og `np` i `forms`.
- Grammatikkbanken: kort i temaet `articles` (tysk: `artikel`) som starter med artikkel i entall eller flertall.

**Innsats:** liten.

**Fransk:** data finnes. De faste listene har 685 substantiv med flertall.

**Tysk:** data finnes (244 substantiv med flertall). Ingen nytt innhold. Vanskeligere: «die Etappe» og «die Etappen» skilles bare av endelsen. Par som låter helt likt, hoppes over.

**Usikkert:** egne eller AI-lagde ord kan mangle `forms`. Jeg har ikke sjekket hvor mange i din ordbank som har det. Verb er med vilje utelatt: «il attaque» og «ils attaquent» låter likt.

**AI:** nei. **Endrer eksisterende øvelser:** nei.

## 2. Før, nå eller senere?

**Du gjør:**
1. Hører en verbform, f.eks. «j'ai attaqué».
2. Trykker **Før**, **Nå** eller **Senere**.
3. Ser formen og verbet («attaquer – å angripe»).

**Hjelper:** det viktigste i en sending er om angrepet har skjedd, skjer nå eller kommer. Du trenger ikke kunne navnet på tidene. Du skal bare høre forskjellen.

**Ord fra:**
- Ordbanken: verbformer. Tiden leses av typekoden: `pr` = Nå, `pc` og `imp` = Før, `f` = Senere. TdF-verb først.
- Grammatikkbanken: `passe-compose` og `imparfait` = Før, `futur-proche` = Senere, `etre`, `avoir` og `er-verbs` = Nå. Disse har ferdige setninger med norsk.

**Innsats:** liten til middels.

**Fransk:**
- Data finnes for de fleste tidene.
- «Je vais attaquer» (vanlig i tale) finnes ikke i `forms`. Den kan lages sikkert av *vais / allons / vont* + infinitiv. Refleksive verb hoppes over i de lagde formene.

**Tysk:**
- `pr`, `pc` og `imp` finnes.
- Futur mangler i dataene. Kan lages av *werde / werden* + infinitiv (hopp over uttrykk med flere ord og refleksive).
- Grammatikkbanken har bare nåtid på tysk. Trenger nye temaer for Perfekt og Futur.

**Usikkert:** `forms` har bare *je, nous, ils*. Sendinger bruker mye *il* og *elle*. For vanlige *-er*-verb låter *il* og *ils* likt i nåtid, men ikke i fortid («il a» / «ils ont»). Former med *il* og *elle* krever nytt innhold.

**AI:** nei. **Endrer eksisterende øvelser:** nei.

## 3. Skjedde det eller ikke?

**Du gjør:**
- **Del 1, hør:** «j'ai pas attaqué». Trykk **Ja** (det skjedde) eller **Nei**.
- **Del 2, bygg:** du ser «j'ai attaqué» og to brikker, **ne** og **pas**. Trykk hvor de skal stå. Så hører du setningen: «je n'ai pas attaqué».

**Hjelper:** i fransk tale faller *ne* ofte bort. Da er *pas* det eneste tegnet på «ikke». Går det glipp av deg, forstår du det motsatte. To brikker er lett å klare med dysleksi.

**Ord fra:**
- Ordbanken: verbformer med `pr` og `pc`. Nektingen lages med fast regel.
- Grammatikkbanken: temaet `negation` (11 ferdige setninger med norsk, også *jamais*, *plus*, *rien*) brukes i del 1.

**Ekstra gjenbruk:** `Chip` fra Bygg setningen.

**Innsats:** middels.

**Fransk:** data finnes. Regelen må testes på *j' → je n'*, refleksive verb og *passé composé* (*pas* etter hjelpeverbet).

**Tysk:**
- Brikken er **nicht**: «ich greife nicht an», «ich habe nicht angegriffen».
- Nytt tema for nekting må skrives (*nicht* / *kein*). Det finnes ikke i dag.
- Uttrykk med flere ord hoppes over (de kan kreve *kein*).

**Usikkert:** noen lagde nektinger kan bli rare i betydning, selv om grammatikken er rett. Listen over verb bør leses gjennom én gang.

**AI:** nei. **Endrer eksisterende øvelser:** nei.

## Anbefaling
Bygg **2 (Før, nå eller senere?)** først: størst nytte for Tour de France, og nesten alt innhold finnes på fransk.
Ta så 1, som er billigst.
