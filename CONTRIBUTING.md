# Contributing zu DevTask Manager

Dieses Dokument beschreibt, wie an diesem Projekt entwickelt wird: Tech-Stack, Setup, Coding-Konventionen, Workflow und Architektur-Hintergründe. Es ist als Referenz für mich selbst und für Mitlesende gedacht. Ich entwickle das Projekt allein, die Standards sind aber so gewählt, dass sie auch in einem Team funktionieren.

---

## 1. Project Overview

**DevTask Manager** ist eine Full-Stack-Task-Management-Applikation mit JWT-Authentifizierung und einem Kanban-Board (Drag & Drop) sowie Sprints, Standup und Retro. Das Repo ist als **Monorepo via npm workspaces** organisiert und enthält zwei eigenständige Sub-Projekte:

- `frontend/` — Next.js-App (App Router) als Web-UI
- `backend/` — Express-REST-API mit MongoDB-Persistierung

Hauptbranch: `main`. Da das Projekt solo entwickelt wird, gibt es kein Pull-Request-Pflichtmodell — Änderungen landen direkt auf `main`, sobald sie die Definition of Done erfüllen (siehe Sektion 6).

---

## 2. Tech Stack

### Frontend

| Bereich | Wahl |
|---|---|
| Framework | Next.js **16** (App Router) |
| Sprache | TypeScript 5 |
| UI-Bibliothek | React 19 |
| Styling | Tailwind CSS 3.4 |
| Drag & Drop | `@dnd-kit/core` |
| Forms | `react-hook-form` + `@hookform/resolvers` |
| Validation | `zod` 4 |
| HTTP-Client | `axios` |
| Schrift | Sofia Sans Semi Condensed, lokal eingebunden (`app/fonts/`) |
| Linting | ESLint 9 mit `eslint-config-next` |
| Tests | `node --test` für die Logik in `lib/` |

### Backend

| Bereich | Wahl |
|---|---|
| Runtime | Node.js 22.18+ |
| Framework | Express **4.22** |
| Sprache | TypeScript 5.4 |
| ORM | Mongoose **9** |
| Datenbank | MongoDB (lokal oder Atlas) |
| Auth | `jsonwebtoken`, `bcryptjs`, `cookie-parser` |
| Security | `helmet`, `express-rate-limit`, CORS |
| Validation | `zod` 4 |
| Dev-Tooling | `ts-node-dev` (Live-Reload), ESLint 8, Prettier |
| Tests | `vitest`, `supertest`, `mongodb-memory-server` |

### Root-Tooling

- npm **workspaces** (`frontend`, `backend`)
- `concurrently` für parallele Dev-Server
- `npm test` startet die Tests beider Workspaces
- GitHub Actions: Lint, Type-Check, Tests, Build, `npm audit`, CodeQL und Secret-Scan

---

## 3. Project Structure

```
devtask-manager/
├── package.json              # Workspace-Root, Sammel-Scripts
├── README.md
├── CONTRIBUTING.md           # dieses Dokument
├── docs/                     # Planungsunterlagen und Bilder
│
├── frontend/                 # Next.js-App
│   ├── app/
│   │   ├── page.tsx          # Startseite
│   │   ├── (auth)/           # Anmelden, Konto erstellen
│   │   ├── dashboard/        # Board und Sprints, nur mit Sitzung
│   │   ├── fonts/
│   │   └── globals.css       # Farben für hell und dunkel
│   ├── components/           # board, sprint, auth, start, ui
│   ├── hooks/                # Sitzung, Laden, Meldungen, Löschen mit Rückgängig
│   ├── lib/                  # API-Client, Demo-Speicher, Datums- und Filterlogik
│   ├── tests/
│   └── next.config.mjs       # Sicherheits-Header und CSP
│
└── backend/                  # Express-API
    ├── src/
    │   ├── index.ts          # App-Bootstrap, Middleware-Chain
    │   ├── config/           # Datenbank, Prüfung der Konfiguration
    │   ├── controllers/      # auth, task, sprint, standup, retro, adminSecurity
    │   ├── middleware/       # auth, demo, error, security, validation
    │   ├── models/           # User, Task, Sprint, StandupEntry, RetroItem, …
    │   ├── routes/
    │   ├── schemas/          # Zod-Schemas pro Bereich
    │   ├── services/         # Sprint-, Standup-, Retro- und Security-Regeln
    │   ├── scripts/          # seedDemo
    │   └── utils/            # JWT
    └── tests/
```

---

## 4. Development Setup

### Voraussetzungen

- **Node.js** 22.18 oder neuer (`node -v`)
- **npm** (kommt mit Node)
- **Git**
- **MongoDB** — entweder lokal installiert oder ein MongoDB-Atlas-Cluster (siehe nächste Sub-Section)

### MongoDB einrichten

Es gibt zwei Optionen — eine reicht.

**Option A: MongoDB Atlas (empfohlen, ca. 5 Minuten)**

1. Account auf [cloud.mongodb.com](https://cloud.mongodb.com) anlegen (kostenlos, keine Kreditkarte).
2. Neues Projekt → "Build a Database" → **Free Tier (M0)** wählen, Region nahe SG.
3. **Database Access:** User mit Read/Write-Permission anlegen.
4. **Network Access:** eigene IP freigeben (oder `0.0.0.0/0` für lokale Entwicklung).
5. "Connect" → "Connect your application" → Connection-String kopieren und in `backend/.env` eintragen:
   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/devtask-manager
   ```

**Option B: Lokales MongoDB**

Windows via winget:
```bash
winget install MongoDB.Server
net start MongoDB
```

Dann in `backend/.env`:
```
MONGODB_URI=mongodb://localhost:27017/devtask-manager
```

Verifikation: `cd backend && npm run test:db` testet die Connection und listet die Collections — bei Erfolg `✅ MongoDB connection successful!`.

Der Backend-Start (`npm run dev`) bricht ohne erreichbare MongoDB-Connection ab — es gibt kein In-Memory-Fallback. Das ist gewollt: ein halb-funktionaler Server würde nur verwirren.

### Initiales Setup

```bash
git clone https://github.com/Alpsahin60/devtask-manager.git
cd devtask-manager

# Dependencies für Root, Frontend und Backend installieren
npm ci
```

### Environment Variables

Beide Sub-Projekte brauchen eigene `.env`-Files. Es gibt jeweils ein `.env.example` als Template — kopieren und ausfüllen:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

**`backend/.env` — erwartete Variablen:**

| Variable | Zweck |
|---|---|
| `MONGODB_URI` | Connection-String (Atlas oder `mongodb://localhost:27017/devtask-manager`) |
| `JWT_ACCESS_SECRET` | Secret für Access-Token-Signatur |
| `JWT_REFRESH_SECRET` | Secret für Refresh-Token-Signatur (muss separat sein) |
| `NODE_ENV` | `development` / `production` |
| `PORT` | API-Port, default `5000` |
| `CLIENT_URL` | Origin für CORS-Whitelist, lokal `http://localhost:3000` |
| `ADMIN_EMAILS` | Konten mit Admin-Rechten, durch Komma getrennt |
| `TRUST_PROXY` | Anzahl Reverse Proxies vor der API, in Produktion Pflicht |

**`frontend/.env.local` — erwartete Variablen:**

| Variable | Zweck |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base-URL der API, lokal `http://localhost:5000/api` |

`.env`-Files sind via `.gitignore` ausgeschlossen — niemals committen. Secrets nicht in Code, Tests oder Commit-Messages einfügen.

### Befehle (vom Repo-Root)

```bash
# Entwicklung
npm run dev              # startet Frontend + Backend parallel
npm run dev:frontend     # nur Frontend (Port 3000)
npm run dev:backend      # nur Backend (Port 5000)

# Build
npm run build            # Frontend + Backend
npm run build:frontend
npm run build:backend

# Quality Gates
npm run lint             # ESLint für beide
npm run lint:frontend
npm run lint:backend
npm run format:backend   # Prettier --write für Backend
npm run type-check       # tsc --noEmit für beide
npm test                 # Tests für beide

# Datenbank-Smoke-Test
npm run test:db          # verifiziert MongoDB-Connection

# Aufräumen
npm run clean            # entfernt node_modules + Build-Artefakte
```

### Lokale URLs

- Frontend: `http://localhost:3000`
- Backend-API: `http://localhost:5000/api`
- Health-Check: `http://localhost:5000/api/health`

---

## 5. Coding Conventions

### Sprache & Stil

- **UI-Texte und Dokumentation:** Schweizer Hochdeutsch (kein Schweizerdeutsch, kein "ß").
- **Code, Identifier, JSDoc-Kommentare:** Englisch — das ist Industrie-Standard und hält den Code portabel.
- **Commit-Messages:** Englisch (siehe unten).
- **Code-Kommentare:** sparsam einsetzen. Erklären, **warum** etwas so ist (nicht-offensichtliche Constraints, Workarounds, Invarianten) — nicht **was** der Code tut. Gut benannte Identifier ersetzen die meisten Kommentare.

### TypeScript

- **Strict-Mode an** (siehe `tsconfig.json` in beiden Sub-Projekten).
- `any` nur mit explizitem Grund-Kommentar. Bevorzugt `unknown` mit Type-Guard.
- Public Interfaces (Models, API-Payloads) bekommen explizite Types — kein Inference-Spaghetti an System-Grenzen.

### Linter & Formatter

- **ESLint** ist im Frontend (`eslint-config-next`) und Backend (`@typescript-eslint`) konfiguriert. Vor jedem Commit lokal `npm run lint` laufen lassen.
- **Prettier** im Backend (`backend/.prettierrc`). Das Frontend hält sich an dieselben Regeln mit 110 Zeichen pro Zeile.

### Naming

| Element | Konvention |
|---|---|
| Variablen, Funktionen | `camelCase` |
| Components, Models, Types, Interfaces | `PascalCase` |
| Konstanten (echte Constants) | `SCREAMING_SNAKE_CASE` |
| Files (Components) | `PascalCase.tsx` |
| Files (sonstige TS-Module) | `camelCase.ts` |
| Mongoose-Models | Singular (`User`, `Task`) |
| API-Routes | Plural-Nomen (`/tasks`, `/auth`) |

### Commit-Messages (Conventional Commits)

Format: `<type>(<scope>): <description>`

| Type | Verwendung |
|---|---|
| `feat` | Neues Feature |
| `fix` | Bugfix |
| `refactor` | Code-Restructuring ohne Behaviour-Change |
| `style` | Formatierung, Whitespace |
| `test` | Tests hinzugefügt oder angepasst |
| `docs` | Dokumentation |
| `chore` | Build, Dependencies, Configs |
| `perf` | Performance |
| `security` | Security-Fix oder -Verbesserung |

Beispiele:

```
feat(auth): add refresh-token rotation on login
fix(board): correct drop-zone detection on touch devices
security(api): tighten CSP for inline scripts
refactor(tasks): extract owner-scoped query helper
docs(readme): correct Next.js version
```

### Branch-Strategie

- **Solo-Standard:** direkt auf `main` arbeiten, kleine kohärente Commits.
- **Feature-Branch optional:** bei grösseren Umbauten (Auth-Flow-Änderung, Datenmodell-Migration) ein Branch `feat/<kurzbeschreibung>`, dann Merge oder Squash zurück auf `main`.
- Kein force-push auf `main`.

---

## 6. Workflow

### Pull statt Push

Arbeit wird in kleinen, **gezogenen** Schritten erledigt: lieber einen Task vollständig zu Ende bringen, als drei Tasks halbfertig stehen lassen. Das spiegelt die Kanban-Idee dieses Projekts auch in der Entwicklung wider.

### WIP-Limit: 2

Maximal **zwei Tasks** dürfen gleichzeitig "in progress" sein. Wenn ein dritter Task aufgenommen würde, zuerst einen bestehenden abschliessen oder bewusst zurück auf "todo" zu schieben.

### Definition of Done

Ein Task gilt erst dann als erledigt, wenn:

1. **Funktionalität läuft lokal** — manueller Smoke-Test der goldenen Pfade (z. B. Login → Task anlegen → Drag-and-Drop → Logout).
2. **`npm run lint` und `npm test` sind grün** auf beiden Workspaces.
3. **`npm run type-check` ist grün** auf beiden Workspaces.
4. **Keine `.env`-Files oder Secrets staged** — vor jedem `git add` kurz prüfen.
5. **Keine offenen `TODO`/`FIXME`-Kommentare** im neuen Code (entweder direkt lösen oder als Issue tracken).
6. **Doku aktualisiert**, wenn sich Setup, API-Contract oder Datenmodell geändert hat (README und dieses Dokument).
7. **Conventional-Commit-Nachricht** geschrieben.

---

## 7. Architecture Notes

### Frontend-Architektur

- **Next.js App Router** (`frontend/app/`): Die Seiten selbst sind Server-Components. Alles, was Daten der Sitzung braucht, läuft im Browser, weil nur dort das Access-Token liegt.
- **Route-Gruppen:** `app/(auth)` bündelt Login/Register ohne URL-Segment. `app/dashboard` enthält das geschützte Kanban-Board.
- **Route-Protection:** `app/dashboard/layout.tsx` leitet ohne Sitzung zur Anmeldung um und danach wieder zurück. Der eigentliche Schutz liegt in der API. Eine Prüfung im Next-Server ist nicht möglich, weil das Refresh-Cookie nur an `/api/auth` geht.
- **HTTP-Layer:** `lib/api.ts` hängt das Access-Token an und versucht bei `401` einmal einen Refresh. Gleichzeitige Anfragen teilen sich diesen Refresh. `lib/errors.ts` übersetzt die englischen API-Meldungen.
- **Demo:** `lib/demoApi.ts` erfüllt dieselbe Schnittstelle (`DataApi`), hält Änderungen aber nur im Arbeitsspeicher. Neue Endpunkte müssen in beiden Varianten ergänzt werden.
- **State:** keine globale Library. React Context für Sitzung und Meldungen, `useResource` für geladene Daten, `useState` für den Rest. Suche und Filter stehen in der Adresse.
- **Styling:** Tailwind mit Farb-Tokens als CSS-Variablen in `globals.css`. Petrol steht für Aktionen, Gelb nur für den heutigen Tag, Rot nur für überfällig oder fehlgeschlagen.
- **Validation:** `react-hook-form` + `zod`-Resolver — Schemas werden mit dem Backend-Vertrag abgeglichen, sind aber separat definiert (Frontend-Schemas sind Untermengen der Backend-Schemas, weil das Frontend nur die für die UX nötigen Regeln kennt).

### Backend-Architektur

Layered-Express-Setup, bewusst klassisch gehalten:

```
HTTP-Request
    ↓
[security-middleware]  helmet, CORS, rate-limit, HTTPS-redirect
    ↓
[body-parser, cookie-parser]
    ↓
[route]                /api/auth, /api/tasks, /api/sprints, /api/admin
    ↓
[auth-middleware]        JWT-Verify + Blacklist-Check (für geschützte Routes)
    ↓
[demo-middleware]        lehnt Schreibzugriffe des Demo-Kontos ab
    ↓
[validation-middleware]  zod-Schemas pro Endpoint
    ↓
[controller]             Request-Handling, Response-Shaping
    ↓
[service]                Domain-Logik (z. B. SprintService)
    ↓
[model]                  Mongoose-Operationen
    ↓
[error-middleware]       zentrale Error-Konvertierung → JSON
```

Trennlinie: **Controllers** kennen `req`/`res`, **Services** nicht. Damit bleibt Domain-Logik testbar, ohne Express zu mocken.

### Datenmodell

**`User`** (`backend/src/models/User.ts`)
- `name`, `email` (unique, lowercase), `password` (bcrypt-Hash, `select: false`)
- Security-Felder: `isLocked`, `lockedUntil`, `loginAttempts`, `lastFailedLogin`, `passwordChangedAt`
- 2FA-Stubs vorbereitet: `twoFactorSecret`, `twoFactorEnabled`, `backupCodes` (noch nicht aktiv genutzt)
- Instance-Methoden: `comparePassword`, `incLoginAttempts`, `isAccountLocked`, `resetLoginAttempts`, `unlockAccount`

**`Task`** (`backend/src/models/Task.ts`)
- `title` (1–100), `description` (≤ 500, optional)
- `status`: `todo` | `in-progress` | `done` (default `todo`)
- `priority`: `low` | `medium` | `high` (default `medium`)
- `deadline` (Date, optional)
- `owner`: `ObjectId` → `User` (required, indexed) — erzwingt Daten-Isolation pro User
- **Compound-Index** `{ owner: 1, createdAt: -1 }` für schnelle Owner-Queries
- `timestamps: true` → automatische `createdAt`/`updatedAt`

**`Sprint`**, **`StandupEntry`**, **`RetroItem`**
- Regeln und Felder: siehe `docs/scrum-module-phase0.md`
- Partieller Unique-Index: höchstens ein aktiver Sprint pro Konto
- Unique-Index: ein Standup pro Konto, Sprint und Tag

**`BlacklistedToken`** (`backend/src/models/BlacklistedToken.ts`)
- Speichert verbrauchte und widerrufene Tokens, nur als SHA-256-Hash
- TTL-Index entfernt abgelaufene Einträge automatisch
- Wird in jeder JWT-Verifikation als erstes geprüft

**`SecurityEvent`** (`backend/src/models/SecurityEvent.ts`)
- Audit-Trail: Login-Success/-Failure, Registration, Account-Locks, Suspicious-Activity
- Felder: Event-Typ, User-Ref (optional), IP, User-Agent, Timestamp, freier `meta`-Block
- Indizes für schnelle Abfragen im Admin-Dashboard

### Auth-Flow

1. **Register:** `POST /api/auth/register` — zod-Validation (Komplexitätsanforderungen: 8+ Zeichen, Mix aus Gross/Klein/Zahl/Sonderzeichen), bcrypt-Hash, User-Insert.
2. **Login:** `POST /api/auth/login` — Email lookup, `comparePassword`, bei Erfolg: Access-Token (kurzlebig, JWT im Response-Body) + Refresh-Token (langlebig, **HttpOnly-Cookie** mit `SameSite=Strict`, `Secure` in Production, `Path`-Restriction). Bei Fehlversuch: `incLoginAttempts` — ab 5 Fehlern ist das Konto 15 Minuten gesperrt.
3. **Protected Request:** Access-Token im `Authorization`-Header → `authMiddleware` verifiziert Signatur **und** prüft Blacklist → User in `req.user` verfügbar.
4. **Refresh:** `POST /api/auth/refresh` liest das Refresh-Token aus dem Cookie, markiert es als verbraucht und gibt ein neues Access-Token samt neuem Cookie aus. Ein verbrauchtes Token beendet nach einer Schonfrist von 10 Sekunden alle Sitzungen des Kontos.
5. **Logout:** `POST /api/auth/logout` — blacklisted aktuelles Access- und Refresh-Token, löscht Cookie.

### Security-Layer

- **`helmet`** mit explizit gesetzter CSP, HSTS (Production), `X-Frame-Options`, Referrer-Policy.
- **CORS** mit Origin-Whitelist aus `CLIENT_URL`; `credentials: true` für Cookie-Auth.
- **Mehrstufiges Rate-Limiting** (`express-rate-limit`):
  - Generelle API: 100 Requests / 15 min / IP
  - Auth-Endpoints: 8 Requests / 8 min / IP
  - Aktiv nur in Production (kein Reibungsverlust in Dev).
- **Validation** mit `zod` an jedem Endpoint — Body und Query.
- **MongoDB-Schutz:** Mongoose-Schema-Validation, keine String-Konkatenation in Queries, Schema-`enum` für kontrollierte Wertebereiche.
- **HTTPS-Enforcement** in Production via Redirect-Middleware.

---

*Letzte Aktualisierung: 2026-12-23*
