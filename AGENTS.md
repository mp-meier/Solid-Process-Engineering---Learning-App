# AGENTS.md – Lern-App „Solid Process Engineering“

Diese Datei ist der dauerhafte Projektkontext für jeden Coding-Agenten (Codex, Claude Code o. a.).
Lies sie zu Beginn jeder Sitzung vollständig. Für Claude Code enthält `CLAUDE.md` nur den Verweis auf diese Datei.

---

## 1. Worum es geht

**Nutzer:** Marc Meier, Doktorand (TU Dortmund, Dissertation zum Continuous Vacuum Screw Filter, CVSF), wissenschaftlicher Mitarbeiter an der HHU Düsseldorf. Hintergrund Chemie- und Verfahrenstechnik.

**Ziel:** Vorbereitung auf die **mündliche Promotionsprüfung am 10.02.2027**. Die App soll Fachwissen aus Feststoffverfahrenstechnik, Fest-Flüssig-Trennung und angrenzenden Grundlagen so trainieren, dass Marc es in einer mündlichen Prüfung frei erklären und herleiten kann.

**Form:** Eine installierbare Web-App (PWA) fürs Handy, offline nutzbar, im Quizformat mit Spaced Repetition: Fragen, die Marc oft falsch beantwortet, kommen häufiger.

**Zwei Ebenen, die zusammengehören:**
1. **Lernblatt** (`/lernblatt/index.html`): ausführliches HTML-Nachschlagewerk mit Herleitungen, Tabellen und interaktiven Grafiken. Wird parallel weitergeführt. Abschnitte haben Anker (`#a03`, `#c02` …).
2. **Fragenbank** (`/content/questions/*.json`): jede Frage verweist über `section_ref` auf den passenden Lernblatt-Abschnitt. Nach einer falschen Antwort bietet die App „Im Lernblatt nachlesen“ an.

Sprache von UI und Inhalten: **Deutsch**. Fachbegriffe dürfen englisch in Klammern ergänzt werden.

---

## 2. Arbeitsteilung

| Wer | Was |
|---|---|
| **Claude-Projekt „Dissertation“** (claude.ai) | Erstellt und prüft Inhalte: Lernblatt-Abschnitte und Fragen als JSON im Schema unten. Dort liegen Paper I–V, die Dissertation Steenweg und weitere Quellen. |
| **Coding-Agent (dieses Repo)** | Baut und pflegt App, Lern-Engine, Schema-Validierung, Deployment. Integriert gelieferte JSON-Dateien. |
| **Marc** | Gibt Inhalte frei (`review: "ok"`), meldet Fehler über das Feedback-Feld der App. |

**Regeln für den Coding-Agenten zu Inhalten:**
- Fachinhalte nur aus dem Lernblatt im Repo oder aus gelieferten JSON-Dateien übernehmen.
- Eigene neue Fragen sind erlaubt, wenn sie direkt aus dem Lernblatt abgeleitet sind. Sie bekommen `"review": "draft"` und einen `section_ref`.
- **Niemals** Zahlen, Zitate oder Aussagen erfinden, die einem Paper, einem Autor oder dem Prüfer zugeschrieben werden.
- Formeln nie „verbessern“, ohne das im Commit zu begründen. Bei Zweifeln: Issue anlegen statt ändern.
- **Freigabe vom 12.12.2026 (Startversion):** Geforderte Inhalte, die das Lernblatt nicht abdeckt (Module E–M), darf der Coding-Agent selbstständig über den Perplexity-Connector recherchieren und ergänzen, als Lernblatt-Abschnitt und als Fragen. Recherchierte Fragen bekommen `"review": "draft"` und nennen in `source` die Literaturquelle. Marc prüft und verbessert sie während der Nutzung. Zitate oder Aussagen, die einem bestimmten Paper, Autor oder dem Prüfer zugeschrieben werden, nur mit belegter Quelle.

---

## 3. Technik

- **Statische PWA**, kein Backend. Vite + TypeScript, leichtes UI (Vanilla oder Preact). Keine schweren Frameworks.
- **Formeln:** KaTeX, lokal gebündelt (offline).
- **Scheduling:** FSRS über die Bibliothek `ts-fsrs` (siehe Abschnitt 6).
- **Speicher:** IndexedDB (z. B. über `idb`). Fortschritt bleibt auf dem Gerät.
- **Backup:** Export/Import des Lernstands als JSON-Datei (Gerätewechsel, Browser-Datenverlust). Auf der Startseite erinnern, wenn das letzte Backup älter als 7 Tage ist.
- **Offline:** Service Worker (`vite-plugin-pwa`), Manifest mit Icon, installierbar auf iOS und Android.
- **Grafiken:** SVG, wo möglich aus dem Lernblatt wiederverwendet. Interaktive Grafiken als kleine Komponenten.
- **Deployment:** GitHub Actions → GitHub Pages. Falls das Repo privat bleiben soll und kein GitHub Pro vorhanden ist: Cloudflare Pages oder Netlify aus dem privaten Repo.
- **Vertraulichkeit:** Unveröffentlichte Dissertationstexte und Verlags-PDFs gehören **nicht** in ein öffentliches Repo. Fragen dürfen Inhalte paraphrasieren, aber keine längeren Passagen enthalten.
- **CI:** JSON-Schema-Validierung aller Fragen (`/content/schema/question.schema.json`), Typecheck, Build. Ein PR mit ungültiger Frage schlägt fehl.

### Repo-Struktur

```
/AGENTS.md
/CLAUDE.md                 → „Siehe AGENTS.md“
/lernblatt/index.html      → Lernblatt (bestehende HTML, wird erweitert)
/content/topics.json       → Module, Reihenfolge, Titel
/content/questions/A.json  → eine Datei pro Modul (A, B, C …)
/content/media/*.svg
/content/schema/question.schema.json
/app/src/...               → App-Code
/app/src/engine/           → Scheduling, Sitzungslogik
/app/src/types/            → Frage-Komponenten pro Typ
```

---

## 4. Fragetypen

Alle Fragen teilen diese Felder:

```json
{
  "id": "A03-007",
  "module": "A",
  "concept": "carman-kozeny-tau2",
  "type": "mc",
  "section_ref": "a03",
  "difficulty": 2,
  "tags": ["herleitung", "pruefungsrelevant"],
  "prompt": "…",
  "explanation": "Kurze Begründung, die nach der Antwort erscheint.",
  "source": "Lernblatt A·03",
  "review": "ok"
}
```

`concept` bündelt mehrere Fragen zum selben Wissensbaustein (z. B. MC, Lückentext und mündliche Karte zu τ²). Scheduling läuft pro Frage, Statistik und Schwachstellenanzeige pro Konzept.

Formeln im Text als KaTeX zwischen `$…$`.

### 4.1 `mc` – Multiple Choice (eine oder mehrere richtig)
```json
{
  "type": "mc",
  "prompt": "Warum geht die Tortuosität quadratisch in die Kozeny-Konstante ein?",
  "options": [
    {"id": "a", "text": "Längerer Weg erhöht die Kanalgeschwindigkeit, und der Druckgradient wirkt über die längere Strecke", "correct": true},
    {"id": "b", "text": "Weil der hydraulische Radius quadriert wird", "correct": false},
    {"id": "c", "text": "Weil Ergun das empirisch so angepasst hat", "correct": false}
  ],
  "multi": false
}
```
Optionen werden gemischt.

### 4.2 `cloze_formula` – Gleichung vervollständigen
Lücken werden per Antippen aus einer Token-Bank gefüllt, nicht getippt (Handy).
```json
{
  "type": "cloze_formula",
  "prompt": "Vervollständige den volumenbezogenen Kuchenwiderstand für Kugeln.",
  "template": "r_c = {{1}} \\cdot \\frac{(1-\\varepsilon)^{ {{2}} }}{\\varepsilon^{ {{3}} } \\cdot d_{32}^{2}}",
  "gaps": {"1": "180", "2": "2", "3": "3"},
  "distractors": ["150", "36", "1", "4"]
}
```

### 4.3 `match` – Zuordnen
Formelzeichen ↔ Bedeutung, Einheit oder Herkunft.
```json
{
  "type": "match",
  "prompt": "Ordne jedem Faktor in 180 = 5 · 36 seine Herkunft zu.",
  "pairs": [
    {"left": "$k_0 \\approx 2$", "right": "Kanalformfaktor aus Hagen-Poiseuille"},
    {"left": "$\\tau^2 \\approx 2{,}5$", "right": "Tortuosität, zweifach wirksam"},
    {"left": "$36$", "right": "$(6/d_{32})^2$ aus dem Kugelansatz"}
  ]
}
```

### 4.4 `order` – Herleitung sortieren
```json
{
  "type": "order",
  "prompt": "Bringe die Herleitung von Carman-Kozeny in die richtige Reihenfolge.",
  "steps": [
    "Hagen-Poiseuille mit hydraulischem Radius",
    "Kanal- zu Leerrohrgeschwindigkeit (ε, τ²)",
    "r_h über ε und S_v ausdrücken",
    "Zusammenfassen zu K = k_0 τ²",
    "Kugelansatz S_v = 6/d_32"
  ]
}
```

### 4.5 `numeric` – Rechnen mit Toleranz
```json
{
  "type": "numeric",
  "prompt": "Partikel-Reynoldszahl im CVSF: v = 2,5·10⁻⁵ m/s, d_p = 450 µm, ε = 0,45, Wasser. Re_p = ?",
  "answer": 0.02,
  "tolerance_rel": 0.25,
  "unit": "–",
  "solution_steps": ["Re_p = ρ v d_p / [η (1 − ε)]", "= 1000 · 2,5e-5 · 4,5e-4 / (1e-3 · 0,55) ≈ 0,02"]
}
```
Antwort über Ziffernfeld, Dezimalkomma akzeptieren.

### 4.6 `graph` – Grafik deuten
Frage zu einer SVG-Grafik mit antippbaren Bereichen oder Kurvenwahl.
```json
{
  "type": "graph",
  "prompt": "Tippe auf den Bereich der Waschkurve, in dem die Dispersion sichtbar wird.",
  "svg": "media/waschkurve_verdraengung.svg",
  "hotspots": [
    {"id": "plateau", "label": "Plateau (ideale Verdrängung)", "correct": false},
    {"id": "abweichung", "label": "Ablösen von der idealen Kurve um WR ≈ 1", "correct": true},
    {"id": "tail", "label": "Flacher Auslauf (Diffusion)", "correct": false}
  ]
}
```
Hotspots im SVG über `data-hotspot="id"` markieren.

### 4.7 `oral` – Freies Erklären mit Selbstbewertung (Kern der App)
Die Prüfung ist mündlich. Wiedererkennen (MC) reicht nicht, Marc muss frei abrufen.
```json
{
  "type": "oral",
  "prompt": "Erklären Sie, warum der Kuchenwiderstand mit 1/d² skaliert, der Eintrittsdruck aber nur mit 1/d.",
  "key_points": [
    "Beide hängen am hydraulischen Radius r_h",
    "Strömung skaliert mit r_h² (Hagen-Poiseuille)",
    "Kapillardruck skaliert mit 1/r_h (Young-Laplace)",
    "Reibung: Fläche × Scherrate = zwei Faktoren 1/d"
  ],
  "model_answer": "…",
  "followups": ["Und welche Rolle spielt dabei S_v?"]
}
```
Ablauf: Frage zeigen → Marc erklärt laut oder im Kopf → „Aufdecken“ → Kernpunkte abhaken → Selbstbewertung (Nochmal / Schwer / Gut / Leicht). Die abgehakten Kernpunkte schlagen eine Bewertung vor. `followups` simulieren Nachfragen des Prüfers.

---

## 5. Sitzungen und Oberfläche

- Eine Sitzung = 5–10 Minuten, mit einer Hand bedienbar.
- Startseite: „Heute fällig: X“, Button „Lernen“, Fortschritt bis zum 10.02. (Tage, Abdeckung pro Modul).
- Modulfilter (z. B. nur Waschen), Tag-Filter (z. B. nur `pruefer`, nur `eigene-arbeit`).
- Nach jeder Antwort: Erklärung + Link „Im Lernblatt nachlesen“ (öffnet `/lernblatt/index.html#section_ref`).
- Schwachstellen-Ansicht: Konzepte sortiert nach Fehlerquote und Lapses.
- Feedback-Knopf pro Frage („Frage fehlerhaft / unklar“) → wird lokal gesammelt und mit dem Backup exportiert, damit die Inhalte im Claude-Projekt korrigiert werden können.
- Dunkelmodus, große Schrift, keine Formel-Eingabe per Tastatur.

---

## 6. Lernalgorithmus

- **FSRS** (`ts-fsrs`) pro Frage. Bewertung: Nochmal / Schwer / Gut / Leicht. Bei objektiv bewertbaren Typen (mc, cloze, match, order, numeric, graph) wird aus richtig/falsch und Antwortzeit eine Bewertung vorgeschlagen.
- **Prüfungstermin berücksichtigen:** Intervalle werden gedeckelt, sodass jede gelernte Frage bis zum 10.02.2027 mindestens noch einmal fällig wird. Deckel: `min(FSRS-Intervall, max(1, Tage_bis_Prüfung / 2))`.
- **Neue Fragen pro Tag** einstellbar (Standard 20). Fällige Wiederholungen haben Vorrang.
- **Leeches:** Frage mit ≥ 4 Lapses wird markiert und zusammen mit dem Lernblatt-Abschnitt angezeigt.
- **Konzept-Geschwister:** Wird eine Frage falsch beantwortet, rückt eine andere Frage desselben `concept` (anderer Typ) in derselben oder der nächsten Sitzung nach vorn.
- **Prüfungsmodus** (letzte 10 Tage): nur `oral`-Fragen, zufällige Reihenfolge über alle Module, mit `followups`.

---

## 7. Inhaltsmodule

Status: ✅ im Lernblatt vorhanden · 🔎 recherchiert (12.12.2026, Fragen `draft`, Tag `recherche`) · 📄 aus eigener Dissertation und Paper I–V (12.12.2026, Fragen `draft`, Tag `eigene-arbeit`) · 🔜 geplant

| Modul | Inhalt |
|---|---|
| **A** ✅ | Durchströmung: Hagen-Poiseuille, Darcy, Carman-Kozeny (Herleitungsleiter), Ergun, S_v und d_32, 180 = 5 · 36, Proportionalitäten, Gültigkeitsgrenzen |
| **B** ✅ | Filtrationsarten, Triebkräfte, Hermia-Blockierungsgesetze, Trennspektrum MF/UF/NF/RO, Kuchen- vs. Membranfiltration, Filtermedien |
| **C** ✅ | Kapillarität: γ, θ, Young-Laplace, kapillarer Eintrittsdruck (Wakeman, k = 4,6 vs. 6), Kapillardruckkurve (Brooks-Corey), Hysterese Porenhals/Porentaille, LEP und Bubble Point |
| **D** ✅ | Fallstudie Nanopartikel 100–300 nm im CVSF, d_krit, Σ-Theorie Zentrifuge |
| **E** 🔎 | Filtergleichung: Ruth-Gleichung aus Darcy, t/V über V (VDI 2762-2), Mediumwiderstand, α vs. r_c, Kompressibilität |
| **F** 🔎 | Kinetik der mechanischen Entfeuchtung, Kapillarzahl, remanente Sättigung, Gasdurchsatz, Schrumpfrisse |
| **G** 🔎 | Waschtheorie: Waschkurve für Verdrängungs- und Verdünnungswäsche, ideale Verdrängung, Dispersionsanteil (Abweichung von der idealen Kurve: axiale Dispersion, Porengrößenverteilung, Kanalbildung), Diffusionsanteil (Sackporen, Zwickel, intrapartikulär), Waschverhältnis, Mehrstufenwäsche |
| **H** 🔎 | Trocknung: konvektiv, konduktiv, Strahlung; Trocknungsverlaufskurve mit 1. und 2. Trocknungsabschnitt; Phasendiagramm p-T von Wasser mit Tripelpunkt; Gefriertrocknung |
| **I** 🔎 | Statistik: Mittelwert, Standardabweichung (n − 1), Standardfehler des Mittelwerts, Konfidenzintervall (t-Verteilung), Wiederholbarkeit vs. Reproduzierbarkeit, Fehlerfortpflanzung |
| **J** 🔎 | Partikelcharakterisierung: Äquivalentdurchmesser (Volumen, Oberfläche, Sieb, Stokes), Martin-Durchmesser, Feret-Durchmesser (min/max), Aspektverhältnis, Sphärizität, Verteilungen Q_0/Q_3, Mittelwerte d_50,3 und d_32 |
| **K** 🔎 | Wärme und Energiebilanz: Energiebilanz offenes System, Q̇ = ṁ · c_p · ΔT bzw. ṁ · Δh, Wärmeleitung (Fourier), Wärmeübergang, Wärmedurchgang |
| **L** 🔎 | Stofftransport: Fick’sches Gesetz 1 und 2, Diffusionskoeffizient, Zwei-Film-Theorie, Stoffübergangskoeffizienten, Analogie Wärme/Stoff (Sh, Sc, Re) |
| **M** 🔎 | Verweilzeitverteilung: E(t), F(t), Momente τ_m und σ², σ_θ², Dispersionsmodell, geschlossen-geschlossene Randbedingungen (Danckwerts), implizite Varianzgleichung σ_θ² = 2/Bo − 2/Bo² · (1 − e^(−Bo)), Bestimmung von Bo durch numerische Nullstellensuche, Bezug zu Levenspiels D/(uL), Vergleich Rührkesselkaskade |
| **N** 📄 | Eigene Arbeit: Paper I–V und Dissertation, CVSF-Aufbau und -Module, Füllgrad und Verweilzeit, Schneckendesign, Waschoptimierung, Trocknungsmodul, Grenzen |
| **O** 🔎 | Prüferbezug (Torsten Stelzer): Forschungsschwerpunkte als Kurzrecherche, Brücken zur eigenen Arbeit (Tag `pruefer`). Nur belegte Titel, keine Aussagen des Prüfers erfinden. |

Module E–O werden als JSON aus dem Claude-Projekt geliefert. Das Lernblatt wird für jedes Modul um einen Teil erweitert.

---

## 8. Phasen

| Bis | Ergebnis |
|---|---|
| **20.12.2026** | MVP: PWA installierbar, Engine mit FSRS, Typen `mc`, `cloze_formula`, `oral`, Backup-Export, Deployment. Fragen zu Modul A–D. |
| **10.01.2027** | Typen `match`, `order`, `numeric`, `graph`. Module E–M. Schwachstellen-Ansicht. |
| **25.01.2027** | Module N und O. Audio-Modus (Frage und Musterantwort per Web Speech API vorlesen, freihändig). Prüfungsmodus. |
| **ab 31.01.2027** | Inhalte eingefroren, nur noch Fehlerkorrekturen. |

---

## 9. Arbeitsweise im Repo

- Kleine, in sich geschlossene Commits/PRs. Vor jedem Commit: Typecheck, Schema-Validierung, Build.
- Neue Inhalte nur über `/content`. Kein Fragentext im App-Code.
- Bei Unklarheiten zu Inhalten: Issue mit Label `inhalt` statt raten.
- README kurz halten: Installation aufs Handy, Backup, Inhalte ergänzen.
