# NPM-Audit — 2026-12-23

`npm audit` meldet in beiden Workspaces 0 Schwachstellen (vorher 38, davon 11 kritisch).

## Grössere Versionssprünge im Backend

| Paket | Vorher | Jetzt | Grund |
|---|---|---|---|
| `mongoose` | 8 | 9 | Kritische Lücken im MongoDB-Treiber |
| `zod` | 3 | 4 | Speicherverbrauch bei der Validierung grosser Listen |
| `vitest` | 1 | 5 | Kritische Lücken in `vite` und `tinypool` (nur Entwicklung) |
| `mongodb-memory-server` | 9 | 12 | Kritische Lücken im MongoDB-Treiber (nur Tests) |
| `@typescript-eslint/*` | 7 | 8 | `minimatch` (nur Entwicklung) |

Mongoose 9 braucht Node.js 20.19 oder neuer, Vitest 5 braucht Node.js 22.12 oder neuer.

## Sicherheitsrelevante Änderungen

- Der Demo-Account bleibt auch nach normalem Login und Token-Refresh schreibgeschützt.
- Admin-Rechte kommen nur noch aus `ADMIN_EMAILS`.
- In Produktion startet das Backend nur mit starken, unterschiedlichen JWT-Secrets.
- `TRUST_PROXY` muss hinter einem Reverse Proxy gesetzt sein, damit Rate-Limits pro Client gelten.
- `force-logout` beendet Sitzungen tatsächlich.

Die Regressionstests dazu stehen in `backend/tests/security.test.ts`.
