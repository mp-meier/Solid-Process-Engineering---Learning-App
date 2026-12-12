# Solid Process Engineering – Lern-App

Offline-fähige Lern-App (PWA) zur Vorbereitung auf die mündliche Promotionsprüfung. Quizformat mit Spaced Repetition (FSRS), Intervalle gedeckelt auf den Prüfungstermin. Projektkontext und Regeln: [AGENTS.md](AGENTS.md).

## Aufs Handy installieren

1. App-URL im Browser öffnen (iPhone: Safari, Android: Chrome).
2. **iPhone:** Teilen-Symbol → „Zum Home-Bildschirm“. **Android:** Menü ⋮ → „App installieren“.
3. Einmal online öffnen, danach läuft sie offline. Neue Fragen kommen mit dem nächsten Update; die App zeigt dann „Neue Version verfügbar“.

## Backup

Der Lernstand liegt nur auf dem Gerät (IndexedDB). Unter **Einstellungen & Backup → Backup exportieren** entsteht eine JSON-Datei (Lernstand, Antworten, Einstellungen, gemeldete Fragen). Auf dem iPhone öffnet sich das Teilen-Menü, z. B. „In Dateien sichern“. Über **Backup importieren** wird der Stand auf einem anderen Gerät wiederhergestellt; der dortige Stand wird ersetzt. Die Startseite erinnert, wenn das letzte Backup älter als 7 Tage ist.

## Feedback

Unter jeder Frage öffnet **Melden → An GitHub senden** ein vorausgefülltes Issue mit dem Label `feedback` (Frage-ID, Modul, Abschnitt, Fragetext). Wünsche zur App selbst gehen über **Einstellungen → Feedback zur App**. Ein geplanter Claude-Task arbeitet offene `feedback`-Issues des Repo-Inhabers abends ein und legt einen Pull Request an; nach dem Merge deployt GitHub Pages, und die App bietet das Update an. Issues anderer Personen werden nicht automatisch umgesetzt.

## Inhalte ergänzen

- Fragen liegen in `content/questions/<Modul>.json` (ein Array pro Modul), Module in `content/topics.json`.
- Format: [`content/schema/question.schema.json`](content/schema/question.schema.json), Beispiele in AGENTS.md §4. `difficulty` ist 1–3.
- Neue Fragen bekommen `"review": "draft"`, nach Freigabe `"ok"`.
- Prüfen: `npm run validate`. Geprüft werden Schema, eindeutige IDs, Anker im Lernblatt (`section_ref`), Lücken im Template und dass jede Formel mit KaTeX kompiliert.

Die App zeigt alle sieben Typen: `mc`, `cloze_formula`, `match`, `order`, `numeric`, `graph` und `oral`.

## Entwicklung

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run check
```

`check` führt Schema-Validierung, Typecheck, Tests und Build aus (wie die CI).

## Deployment

`.github/workflows/deploy.yml` baut bei jedem Push auf `main` und deployt auf GitHub Pages: https://mp-meier.github.io/Solid-Process-Engineering---Learning-App/ (Voraussetzung: Pages-Quelle „GitHub Actions“ und Repository-Variable `DEPLOY_PAGES=true`).
