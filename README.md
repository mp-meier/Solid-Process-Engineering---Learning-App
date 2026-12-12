# Solid Process Engineering – Lern-App

Offline-fähige Lern-App (PWA) zur Vorbereitung auf die mündliche Promotionsprüfung. Quizformat mit Spaced Repetition (FSRS), Intervalle gedeckelt auf den Prüfungstermin. Projektkontext und Regeln: [AGENTS.md](AGENTS.md).

## Aufs Handy installieren

1. App-URL im Browser öffnen (iPhone: Safari, Android: Chrome).
2. **iPhone:** Teilen-Symbol → „Zum Home-Bildschirm“. **Android:** Menü ⋮ → „App installieren“.
3. Einmal online öffnen, danach läuft sie offline. Neue Fragen kommen mit dem nächsten Update; die App zeigt dann „Neue Version verfügbar“.

## Backup

Der Lernstand liegt nur auf dem Gerät (IndexedDB). Unter **Einstellungen & Backup → Backup exportieren** entsteht eine JSON-Datei (Lernstand, Antworten, Einstellungen, gemeldete Fragen). Auf dem iPhone öffnet sich das Teilen-Menü, z. B. „In Dateien sichern“. Über **Backup importieren** wird der Stand auf einem anderen Gerät wiederhergestellt; der dortige Stand wird ersetzt. Die Startseite erinnert, wenn das letzte Backup älter als 7 Tage ist.

## Inhalte ergänzen

- Fragen liegen in `content/questions/<Modul>.json` (ein Array pro Modul), Module in `content/topics.json`.
- Format: [`content/schema/question.schema.json`](content/schema/question.schema.json), Beispiele in AGENTS.md §4. `difficulty` ist 1–3.
- Neue Fragen bekommen `"review": "draft"`, nach Freigabe `"ok"`.
- Prüfen: `npm run validate`. Geprüft werden Schema, eindeutige IDs, Anker im Lernblatt (`section_ref`), Lücken im Template und dass jede Formel mit KaTeX kompiliert.

In Phase 1 zeigt die App die Typen `mc`, `cloze_formula` und `oral`. Die übrigen Typen sind im Schema schon definiert und werden bis Phase 2 übersprungen.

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

`.github/workflows/deploy.yml` baut und deployt auf GitHub Pages. Er ist gesperrt, bis das Hosting feststeht: In Settings → Pages die Quelle „GitHub Actions“ wählen (privates Repo: GitHub Pro nötig) und die Repository-Variable `DEPLOY_PAGES=true` setzen. Der Build nutzt relative Pfade und läuft daher auch auf Cloudflare Pages oder Netlify (Ausgabeordner `dist`).
