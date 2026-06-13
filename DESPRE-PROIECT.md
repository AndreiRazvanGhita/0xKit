# DevBox — Despre Proiect

## Pe scurt

**DevBox** este o singură pagină web care adună la un loc cele mai folosite
unelte mici de care un programator are nevoie zilnic. În loc să cauți pe Google
„json formatter" sau „base64 decode" și să deschizi 10 site-uri diferite (lente
și pline de reclame), le ai pe toate într-un singur loc, care se încarcă instant
și merge chiar și fără internet.

---

## Ce problemă rezolvă

Un programator, în timpul unei zile normale, face des lucruri ca:

- aranjează un text JSON ca să fie ușor de citit
- transformă un text în Base64 sau invers
- codează/decodează un link (URL)
- testează o expresie regulată (regex)
- transformă un timestamp (un număr) într-o dată normală
- convertește o culoare din HEX în RGB
- schimbă felul în care e scris un text (de ex. `numeUtilizator` → `nume_utilizator`)
- generează un „hash" (o amprentă unică) pentru un text

Pentru fiecare dintre astea, oamenii deschid de obicei câte un site separat.
Fiecare site se încarcă greu, are reclame și te urmărește. **DevBox le pune pe
toate într-un singur loc.**

---

## Cum funcționează

- Ai o **bară laterală** (un meniu în stânga) cu lista de unelte.
- Dai click pe o unealtă și o folosești imediat.
- **Rezultatul apare pe loc, pe măsură ce scrii** — nu există niciun buton de
  „Trimite" sau „Calculează". Scrii, și răspunsul se schimbă singur.
- Poți căuta o unealtă scriind în căsuța de căutare (sau apeși `Ctrl+K`).
- Fiecare unealtă **își ține minte** ce ai scris ultima dată, chiar dacă închizi
  și redeschizi pagina.
- Are **temă întunecată și temă luminoasă**, cu un buton de schimbare.

---

## Cele 8 unelte

1. **Formator JSON** — aranjează frumos un text JSON și îți spune pe ce linie e
   greșeala dacă există una.
2. **Base64** — codează sau decodează un text. Își dă seama singur în ce direcție
   vrei să mergi.
3. **URL** — codează sau decodează un link. La fel, ghicește singur direcția.
4. **Tester de Regex** — testezi o expresie regulată și vezi pe loc ce se
   potrivește, plus câte potriviri sunt.
5. **Convertor de Timestamp** — transformă un număr (timestamp) într-o dată
   normală și invers. Înțelege singur dacă numărul e în secunde sau milisecunde.
6. **Convertor de Culori** — transformă o culoare între HEX, RGB și HSL și îți
   arată un pătrat colorat cu rezultatul.
7. **Convertor de Text** — schimbă felul în care e scris un text:
   `camelCase`, `snake_case`, `PascalCase`, `kebab-case`, `UPPER_CASE`,
   `lower case`, `Title Case`.
8. **Generator de Hash** — generează amprenta unică (SHA-1, SHA-256, SHA-384 sau
   SHA-512) a unui text.

---

## De ce e special

- **Totul într-un singur loc** — nu mai sari între 10 site-uri salvate la
  favorite.
- **Zero reclame, zero urmărire, merge offline** — odată încărcat, funcționează
  și fără internet (e o aplicație de tip PWA, se poate chiar „instala").
- **Rezultate instant, pe măsură ce scrii** — niciun buton de trimitere nicăieri.

---

## Cum e construit (partea tehnică, simplu spus)

- E făcut cu **React + Vite** (unelte moderne pentru pagini web rapide).
- Folosește **doar funcții native ale browserului** — nu depinde de servicii
  plătite, nu trimite datele tale nicăieri, nu cere chei sau conturi.
- **Nu costă nimic** — e găzduit gratuit pe **GitHub Pages** și se publică singur
  de fiecare dată când se trimite cod nou.
- Tot ce scrii rămâne pe calculatorul tău. Nimic nu pleacă spre vreun server.

---

## Pentru ce e proiectul

DevBox face parte dintr-un program numit **Stardance**, la categoria
„Frictionless" (fără fricțiune / fără bătăi de cap). Ideea e exact asta: o unealtă
care îți ușurează viața, se încarcă instant și nu-ți pune piedici.

Construcția e împărțită în **4 etape**, fiecare terminându-se cu ceva ce se poate
arăta direct în browser:

1. **Devlog 1** — scheletul aplicației + primele 3 unelte (JSON, Base64, URL)
2. **Devlog 2** — încă 4 unelte + căutarea în meniu (Regex, Timestamp, Culori, Text)
3. **Devlog 3** — generatorul de Hash + funcționarea offline (PWA) + finisaje
4. **Postarea de lansare** — publicarea live, README-ul final și concluziile
