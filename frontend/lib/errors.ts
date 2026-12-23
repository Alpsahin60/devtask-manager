/** An error whose message can be shown to the user as it is. */
export class AppError extends Error {
  /** HTTP status, or 0 if the server could not be reached. */
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export const UNREACHABLE =
  'Der Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es noch einmal.';

const LOCKED = 'Das Konto ist nach mehreren falschen Passwörtern gesperrt. Versuche es in 15 Minuten wieder.';

const BY_MESSAGE: [RegExp, string][] = [
  [/^Invalid email or password/, 'E-Mail oder Passwort stimmt nicht.'],
  [/^Account (has been|is temporarily) locked/, LOCKED],
  [/^Email already in use/, 'Zu dieser E-Mail-Adresse gibt es schon ein Konto.'],
  [
    /^Another sprint is already active/,
    'Es läuft schon ein anderer Sprint. Schliesse ihn zuerst ab oder brich ihn ab.',
  ],
  [/^Sprint is (completed|cancelled)/, 'Dieser Sprint ist beendet und lässt sich nicht mehr ändern.'],
  [/^Sprint not found/, 'Diesen Sprint gibt es nicht oder nicht mehr.'],
  [/^Task not found/, 'Diese Aufgabe gibt es nicht mehr.'],
  [/^Retro item not found/, 'Diese Notiz gibt es nicht mehr.'],
  [/^Retro items/, 'Retro-Notizen lassen sich nur ändern, solange der Sprint läuft.'],
  [/^Standup entries/, 'Standups lassen sich nur erfassen, solange der Sprint läuft.'],
  [/^Standup date/, 'Dieser Tag liegt ausserhalb des Sprints.'],
];

const BY_STATUS: Record<number, string> = {
  400: 'Die Adresse oder eine Angabe ist ungültig.',
  401: 'Deine Sitzung ist abgelaufen. Melde dich wieder an.',
  403: 'Dafür fehlt die Berechtigung.',
  404: 'Das gibt es nicht oder nicht mehr.',
  409: 'Das passt nicht zum aktuellen Stand. Lade die Seite neu.',
  422: 'Eine Angabe ist ungültig. Prüfe die Felder.',
  429: 'Zu viele Anfragen. Warte ein paar Minuten und versuche es dann noch einmal.',
  503: 'Die Demo ist auf diesem Server noch nicht eingerichtet.',
};

/** The API answers in English, the interface speaks German. */
export const describeError = (status: number, message = ''): string =>
  BY_MESSAGE.find(([pattern]) => pattern.test(message))?.[1] ??
  BY_STATUS[status] ??
  'Auf dem Server ist etwas schiefgelaufen. Versuche es noch einmal.';

export const messageOf = (error: unknown): string =>
  error instanceof AppError ? error.message : 'Das hat nicht geklappt. Versuche es noch einmal.';
