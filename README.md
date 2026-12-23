# DevTask Manager

Ein Aufgabenboard für die eigene Arbeit, mit Sprints, Standup und Retro. Es beantwortet jeden Morgen drei Fragen: Wo stehe ich im Sprint, was ist fällig, und was hat mich gestern aufgehalten?

*In English: a self-hosted task board with sprints, daily standup and retro for one person. Next.js and React in front, an Express API with MongoDB behind it. The interface is in German.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
  <img src="docs/images/board-light.webp" alt="Das Board: oben die Tage des laufenden Sprints, darunter die Spalten Offen, In Arbeit und Erledigt">
</picture>

## Was es kann

**Board**

- Aufgaben mit Priorität, Beschreibung und Termin, sortiert nach dem, was zuerst fällig ist
- Verschieben mit Maus, Finger, Tastatur oder Menü; Screenreader bekommen deutsche Ansagen
- Schnellerfassung in jeder Spalte, Suche und Filter, die im Link erhalten bleiben
- Löschen mit «Rückgängig» (auch Ctrl+Z)

**Sprint**

- Sprints planen, starten und mit einem Review abschliessen, höchstens einer läuft
- Eine Leiste zeigt jeden Tag des Sprints; ein Klick öffnet den Standup dieses Tages
- Retro in drei Spalten: gefreut, enttäuscht, geärgert

**Demo**

- Ein Klick, kein Konto. Man kann alles ausprobieren, die Änderungen bleiben im Browser und sind nach dem Neuladen weg.

Dazu helle und dunkle Ansicht, Bedienung ab 360 Pixel Breite, keine Schriften oder Skripte von Dritten.

<p>
  <img src="docs/images/sprint-light.webp" width="66%" alt="Ein laufender Sprint mit Tagesleiste und Standup">
  <img src="docs/images/board-phone-light.webp" width="28%" alt="Das Board auf dem Handy">
</p>

## Starten

Voraussetzungen: Node.js 22.18 oder neuer und eine MongoDB, zum Beispiel mit `docker run -d -p 27017:27017 mongo:8`.

```bash
git clone https://github.com/Alpsahin60/devtask-manager.git
cd devtask-manager
npm ci

cp backend/.env.example backend/.env             # MONGODB_URI eintragen
cp frontend/.env.example frontend/.env.local

npm run seed:demo -w backend                     # Beispieldaten für die Demo, freiwillig
npm run dev
```

Danach läuft die Oberfläche auf <http://localhost:3000> und die API auf <http://localhost:5000/api>.

Für den Betrieb verlangt das Backend zwei verschiedene, zufällige JWT-Schlüssel und `TRUST_PROXY`, sonst startet es nicht. Alle Variablen stehen kommentiert in [`backend/.env.example`](backend/.env.example). Frontend und API müssen unter derselben Hauptdomain liegen, weil das Sitzungs-Cookie `SameSite=Strict` ist.

## Aufbau

```
Browser ── Next.js (frontend/)
   │
   └────── Express-API (backend/) ── MongoDB
```

| Ordner | Inhalt |
|---|---|
| `frontend/app` | Seiten: Start, Anmeldung, Board, Sprints |
| `frontend/components` | Oberfläche, nach Bereich: `board`, `sprint`, `ui` |
| `frontend/hooks` | Sitzung, Laden von Daten, Löschen mit Rückgängig |
| `frontend/lib` | API-Zugriff, Demo-Speicher, Datums- und Filterlogik ohne React |
| `backend/src/routes`, `schemas` | Endpunkte und Eingabeprüfung mit Zod |
| `backend/src/services` | Regeln für Sprint, Standup und Retro |
| `backend/src/middleware` | Anmeldung, Demo-Schutz, Header, Fehler |

Frontend: Next.js 16, React 19, Tailwind CSS 3, dnd-kit. Backend: Express 4, Mongoose 9, Zod 4. Beides in TypeScript.

<details>
<summary>API-Endpunkte</summary>

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/demo-login`, `/refresh`, `/logout` | Sitzung |
| GET | `/api/auth/me` | eigenes Profil |
| GET, POST | `/api/tasks` | Aufgaben lesen, anlegen |
| GET, PATCH, DELETE | `/api/tasks/:id` | einzelne Aufgabe |
| GET, POST | `/api/sprints` | Sprints lesen, anlegen |
| GET | `/api/sprints/active` | laufender Sprint |
| GET, PATCH, DELETE | `/api/sprints/:id` | einzelner Sprint |
| GET, PUT | `/api/sprints/:id/standups` | Standups lesen, für einen Tag speichern |
| GET, POST | `/api/sprints/:id/retro` | Retro lesen, Notiz anlegen |
| PATCH, DELETE | `/api/sprints/:id/retro/:itemId` | Notiz ändern, löschen |
| GET, POST | `/api/admin/security/*` | Sicherheitsprotokoll, nur für `ADMIN_EMAILS` |

</details>

## Sicherheit

- **Sitzung:** Das kurzlebige Zugriffs-Token liegt nur im Arbeitsspeicher, das Refresh-Token in einem `HttpOnly`-Cookie. Jedes Refresh-Token gilt einmal. Taucht ein verbrauchtes später wieder auf, enden alle Sitzungen des Kontos. Nur wenn zwei Tabs gleichzeitig aufwachen, gelten zehn Sekunden Nachsicht.
- **Falsche Passwörter:** Nach fünf Fehlversuchen ist ein Konto 15 Minuten gesperrt. Gezählt wird in der Datenbank, damit gleichzeitige Versuche nicht durchrutschen. In Produktion begrenzt die API zusätzlich die Anfragen pro IP-Adresse.
- **Getrennte Daten:** Jede Abfrage enthält das angemeldete Konto. Fremde Einträge antworten mit 404, so verrät die API nicht, dass es sie gibt.
- **Demo:** Der Server lehnt Schreibzugriffe des Demo-Kontos ab, egal wie es angemeldet wurde. Die Oberfläche sendet sie gar nicht erst.
- **Browser:** Eine Content Security Policy erlaubt nur eigene Dateien und Verbindungen zur eigenen API. Eingebettete Skripte bleiben erlaubt, weil Next.js sie für statische Seiten braucht.
- **Prüfung bei jeder Änderung:** Tests, `npm audit`, CodeQL und eine Suche nach versehentlich eingecheckten Zugangsdaten.

Eine Lücke gefunden? Bitte vertraulich melden, siehe [SECURITY.md](SECURITY.md).

## Tests

```bash
npm test             # Frontend-Logik und API gegen eine echte MongoDB im Arbeitsspeicher
npm run lint
npm run type-check
npm run build
```

Die API-Tests decken Anmeldung, Token-Rotation, Sperren, Datentrennung, Demo-Schutz und die Sprint-Regeln ab. Wie ich am Projekt arbeite, steht in [CONTRIBUTING.md](CONTRIBUTING.md).

## Lizenz

[MIT](LICENSE), Alp Sahin. Die Schrift Sofia Sans steht unter der [SIL Open Font License](frontend/app/fonts/OFL.txt).
