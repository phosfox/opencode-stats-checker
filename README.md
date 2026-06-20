# opencode-go stats checker

Kleine, statische Web-App: Paste die Ausgabe von `opencode stats --models` und
sieh, was dieselben Tokens bei **Claude Sonnet 4.6**, **Claude Opus 4.8** oder
**GPT-5.5** gekostet hätten — inkl. Ersparnis, Diagrammen und kopierbarer
Zusammenfassung.

Läuft komplett im Browser, kein Server, kein Build, kein Tracking. Hostbar auf
GitHub Pages.

## Nutzung

1. Im Terminal:
   ```sh
   opencode stats --models
   ```
2. Komplette Ausgabe kopieren.
3. In der Web-App in die Textarea pasten → **Analysieren**.
   (Oder erst mal **Beispiel laden** drücken, um zu sehen wie's aussieht.)

Es werden nur Modelle mit dem Prefix `opencode-go/` ausgewertet. Andere Provider
(z. B. direkt genutztes `anthropic/claude-opus-4`) werden ignoriert, damit der
Vergleich sauber ist.

## Was berechnet wird

Pro genutztem Go-Modell und aggregiert über alle:

- **Hypothetische Kosten** bei den drei Vergleichsmodellen, berechnet aus
  Input- / Output- / Cache-Read- / Cache-Write-Tokens × jeweiligem Preis/MTok.
- **Ersparnis** absolut und in %.
- **Go-Kosten** aus den `reported` Werten der Stats (am genauesten).
- **Reconciliation**: reported vs. theoretische Go-Kosten. Bei Abweichung >5 %
  gibt's einen Hinweis (Stats evtl. unvollständig oder Modell fehlt in
  `pricing.js`).

Cache Write wird bei Anthropic mit dem Cache-Write-Preis berechnet, bei OpenAI
als kostenlos angenommen (Caching ist dort automatisch/kostenlos zum Schreiben).

## Preise

Stand: siehe Footer der App (`PRICING_AS_OF` in `pricing.js`).

- **OpenCode Go-Modelle**: aus `https://opencode.ai/docs/go/`
- **Claude**: aus `https://www.anthropic.com/pricing`
- **OpenAI GPT-5.5**: aus `https://platform.openai.com/docs/pricing`

Preise ändern sich regelmäßig — bitte vor Veröffentlichung eigener Forks
aktualisieren. Qwen-Plus-Modelle sind tier-priced (≤256K vs >256K Context); die
App verwendet standardmäßig die Short-Context-Preise.

## Lokal starten

Kein Build nötig. Einfach das Repo auf einen static server legen — z. B.:

```sh
# Python
python3 -m http.server 8000

# oder: Node
npx serve .
```

Dann http://localhost:8000 öffnen.

> Hinweis: ES-Module (`type="module"`) brauchen einen HTTP-Server; per
> `file://` direkt im Browser öffnen funktioniert nicht.

## Auf GitHub Pages hosten

1. Repo auf GitHub pushen.
2. **Settings → Pages → Source: GitHub Actions**.
3. Der Workflow in `.github/workflows/deploy.yml` publiziert automatisch auf
   `https://<user>.github.io/<repo>/` bei jedem Push auf `main`.

## Projektstruktur

```
index.html      UI-Struktur
styles.css      Dark opencode-Theme
pricing.js      Preisdaten: Go-Modelle + Vergleichsmodelle
parser.js       Parser für `opencode stats` Text-Output (nur opencode-go/*)
compute.js      Kostenberechnung & Ersparnis
charts.js       Chart.js (via CDN) Rendering
app.js          Main: Event-Binding, Rendering-Logik
.github/workflows/deploy.yml   GitHub-Pages-Deploy
```

## Disclaimer

Inoffizielles Community-Tool. Nicht von OpenCode/Anomaly oder den
Modell-Anbietern betrieben. Preisangaben ohne Gewähr.
