# Forslag: 3 nye ordforråd-øvelser

Bare forslag. Ingenting er bygget. Alle tre virker uten nett, uten AI og uten mikrofon.

## 1. Snu kortet

**Hva du gjør**
1. Du ser ett ord.
2. Du sier svaret inni deg.
3. Du trykker «Snu».
4. Du ser svaret og kan høre fremmedordet.
5. Du velger «Visste» eller «Visste ikke».
6. «Visste ikke» kommer tilbake én gang til slutt.

**Hvorfor det hjelper**
- A1/A2: du må hente ordet selv. Du får ingen svarvalg.
- Dysleksi: ingen skriving og lite tekst.
- Tour de France: du rekker mange ord og lærer å kjenne dem igjen raskt.

**Nærmest i dag:** Gloseøvelse. Der velger eller skriver du. Her vurderer du deg selv.

- **Ordbanken:** `pickGameWords` (svake og forfalne først), 20 ord. Virker fra 1 ord. Tom bank gir `NotEnoughWords`.
- **Gjenbruk:** `ExerciseFrame`, `PromptCard`, `PromptText`, `Phonetic`, `SpeakableWord`, `PrimaryButton`, `GhostButton`, `ResultScreen`, `requeueAtEnd`.
- **Innsats:** liten. Ingen svarsjekk og ingen nye data.
- **Fransk og tysk:** ja. de-CH: vis der/die/das når ordet i banken har det. Alltid ss.
- **Endrer læringsmåten:** nei. Ingen poeng og ingen endring i repetisjonen.

## 2. Tøm hodet

**Hva du gjør**
1. Du velger en kategori, for eksempel «Tour de France».
2. Du skriver et fremmedord du husker. Du får ingen norske hint.
3. Ordet havner på lista hvis det finnes i kategorien.
4. Du fortsetter til du står fast. Så trykker du «Ferdig».
5. Du ser ordene du glemte, med lyd.

**Hvorfor det hjelper**
- A1/A2: du henter ord helt uten støtte. Det ligner på å snakke.
- Dysleksi: ingen klokke. Aksenter og prikker kan mangle.
- Tour de France: du ser hvilke sykkelord som sitter.

**Nærmest i dag:** Ordoversettelse. Der får du et norsk ord å oversette. Her får du bare et tema.

- **Ordbanken:** ord i valgt kategori (`getCatForWord`). Minst 5 ord, ellers `NotEnoughWords`.
- **Gjenbruk:** `ExerciseFrame`, `AnswerInput`, `FeedbackBox`, `SpeakableWord`, `ResultScreen`, `NotEnoughWords`.
- **Innsats:** middels. Ny sjekk mot mange ord på en gang. Små skrivefeil bør gi «Mente du …?».
- **Fransk og tysk:** ja. Artikkelen er valgfri i svaret. de-CH: ß må regnes som ss.
- **Endrer læringsmåten:** nei. Ingen poeng.

## 3. Tegn ordet

**Hva du gjør**
1. Du ser et fremmedord med norsk betydning.
2. Du tegner det med fingeren. En rask strek er nok.
3. Du gjør dette med 5 ord.
4. Så ser du bare tegningene dine, en om gangen.
5. Du sier fremmedordet inni deg, snur og velger «Visste» eller «Visste ikke».

**Hvorfor det hjelper**
- A1/A2: ditt eget bilde gir ordet en knagg.
- Dysleksi: du husker med bilde og hånd, ikke bare bokstaver.
- Tour de France: ord som «felt», «brudd» og «bakke» er lette å tegne.

**Nærmest i dag:** Huskehjelp. Der får du et ferdig bilde og en krok. Her lager du bildet selv og blir testet på det.

- **Ordbanken:** `pickGameWords`, 5 ord. Virker fra 1 ord. Tom bank gir `NotEnoughWords`.
- **Gjenbruk:** `ExerciseFrame`, `PromptCard`, `SpeakableWord`, `PrimaryButton`, `GhostButton`, `ResultScreen`.
- **Innsats:** middels. Ny tegneflate og lagring av tegninger, som må testes med sikkerhetskopi.
- **Fransk og tysk:** ja. Tegningene må lagres per språk. de-CH: vis artikkel, bruk ss.
- **Endrer læringsmåten:** nei. Egen øvelse uten poeng.

**Jeg ville bygd Snu kortet først:** minst jobb, ingen skriving, og mange ord til Tour de France på kort tid.
