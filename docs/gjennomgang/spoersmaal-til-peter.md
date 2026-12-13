# Spørsmål til Peter

Korte valg. Hvis du ikke svarer, gjør jeg **det som står i fet skrift** (vanligvis «som i dag»).
Ingenting her må avgjøres før du har sett galleriet (`godkjenning.md`).

## A. Ord og tekster

1. **rouleur** står som «rulleren». Skal det være «flatkjøreren»? → **Behold.**
2. **Luz Ardiden:** «lyz ardidæ» eller «lyz ardidæn»? → **Behold dagens.**
3. **n'importe** = «uansett». Er det greit? → **Behold.**
4. **restaurant:** skal flertall være «restaurantene» overalt? → **Behold dagens.**
5. **sprinter** = «spurteren / å spurte» på ett kort. Dele i to? → **Behold.**
6. **Kommentator-setningene** (fransk, 21 stk) er sjekket av en AI, ikke av en som har fransk som morsmål. Brukes de som de er? → **Ja, bruk dem.**
   - «foran feltet» står bare på norsk, ikke på fransk (f10).
   - «er foran» sies to ganger (f17).
   - «gir opp» → «bryter»? (f15)
   - Godta også «Lentement, les coureurs montent le col.» (f07) og «Vers l'arrivée, le Suisse descend très vite.» (f09)?
   - «dans la montagne» → «en montagne» (f20)?
   → **Behold alle som i dag, godta ikke flere.**
7. **Franske teoritekster:** ni små punkter er ikke endret (linje 113, 131, 161, 167, 286, 307, 330, 411, 500 i `fr_grammar_lessons.js`). Eksempel: «stedslys» er et rart ord. → **Behold.**

## B. Hvordan ting virker (endrer ikke læringsmåten uten ditt ja)

8. **Rød farge** på hovedknapper og fremdriftslinje i fransk lys modus ligner «feil». → **Behold rødt.**
9. **Memory:** feil par vises 2 sekunder i stedet for 0,9. → **Behold 0,9.**
10. **Tidspress:** resultatskjerm med liste over bommede ord og lyd. → **Ikke bygg.**
11. **Historiediktat:** Enter retter alt fra første felt. → **Behold.**
12. **AI-svar:** fremmedord kan trykkes for å høres (krever ny AI-instruks). → **Ikke bygg.**
13. **Lyd på svarvalg før du svarer.** → **Ikke bygg.**
14. **Bygg setningen** leser opp automatisk ved «Sjekk» og «Gi opp», også når autoavspilling er av. Skal den følge autoavspilling-valget? → **Behold.**
15. **Tour-spurt:** feil svar koster 5 sekunder, og rytteren flytter seg også ved feil. Prøv først. → **Behold.**

## C. Penger og drift

16. **Cloudflare:** full beskyttelse mot at mange brukere samtidig bruker opp kvoten krever en betalt plan eller en egen tjeneste. For en app med én bruker er dagens grense nok. → **Behold.**
17. **`.gitignore`:** du må selv legge inn to linjer for hemmelige filer (`.env.*` og `!.env.example`). Repoet er offentlig.

## D. Før noe går til `main`

18. Du må godkjenne helheten (galleriet).
19. Du må teste på telefonen. Se `test-paa-telefon.md`.
20. Worker deployes automatisk når `main` oppdateres. Det er trygt, men ikke gjort ennå.
