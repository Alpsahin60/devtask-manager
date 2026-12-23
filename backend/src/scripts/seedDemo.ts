import 'dotenv/config';
import { randomBytes } from 'crypto';
import mongoose, { Types } from 'mongoose';
import { User } from '../models/User';
import { Task } from '../models/Task';
import { Sprint } from '../models/Sprint';
import { StandupEntry } from '../models/StandupEntry';
import { RetroItem } from '../models/RetroItem';

// Idempotent seed for the public demo account. Running the
// script repeatedly is safe — the demo user is upserted by email, and the
// owned data is wiped and re-inserted in one pass so the demo always starts
// in the same shape. Other users are never touched (owner-isolation).
//
// Usage (from backend/):
//   npm run seed:demo
//
// Env overrides:
//   DEMO_USER_EMAIL     default: demo@devtask-manager.app
//   DEMO_USER_NAME      default: Demo User
//   DEMO_USER_PASSWORD  default: random, because the demo login needs no password

const DEMO_EMAIL = process.env.DEMO_USER_EMAIL ?? 'demo@devtask-manager.app';
const DEMO_NAME = process.env.DEMO_USER_NAME ?? 'Demo User';
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? randomBytes(24).toString('base64url');

const MS_DAY = 24 * 60 * 60 * 1000;

const startOfUtcDay = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const addDays = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * MS_DAY);

interface SeedDemoOptions {
  manageConnection?: boolean;
}

interface SeedDemoResult {
  userId: string;
  tasksCreated: number;
  sprintsCreated: number;
  standupsCreated: number;
  retroItemsCreated: number;
}

// ─── Demo data shape ──────────────────────────────────────────────────────────

// A small web shop project, so that visitors recognise the work at a glance.
// All dates are relative to today, otherwise the demo would look abandoned.
const buildTasks = (ownerId: Types.ObjectId, today: Date) => [
  {
    title: 'Versandkosten nach Gewicht berechnen',
    description: 'Bis 2 kg, bis 10 kg und Sperrgut. Ab CHF 80 gratis.',
    status: 'in-progress',
    priority: 'high',
    deadline: today,
    owner: ownerId,
  },
  {
    title: 'Zahlung mit TWINT im Testmodus prüfen',
    description: 'Erfolg, Abbruch und Zeitüberschreitung je einmal durchspielen.',
    status: 'in-progress',
    priority: 'high',
    deadline: addDays(today, 2),
    owner: ownerId,
  },
  {
    title: 'Bestätigungsmail nach der Bestellung',
    description: 'Mit Artikelliste, Lieferadresse und Bestellnummer.',
    status: 'todo',
    priority: 'high',
    deadline: addDays(today, -1),
    owner: ownerId,
  },
  {
    title: 'Fehlermeldungen im Adressformular',
    description: 'Direkt am Feld anzeigen, nicht gesammelt oben auf der Seite.',
    status: 'todo',
    priority: 'medium',
    deadline: addDays(today, 3),
    owner: ownerId,
  },
  {
    title: 'Datenbank-Sicherung wiederherstellen und Dauer messen',
    status: 'todo',
    priority: 'medium',
    deadline: addDays(today, 6),
    owner: ownerId,
  },
  {
    title: 'Produktbilder verkleinern',
    description: 'Die Startseite lädt auf dem Handy 4 MB Bilder.',
    status: 'todo',
    priority: 'low',
    owner: ownerId,
  },
  {
    title: 'Warenkorb über die Anmeldung hinaus behalten',
    description: 'Artikel aus der Sitzung mit dem Konto zusammenführen.',
    status: 'done',
    priority: 'high',
    owner: ownerId,
  },
  {
    title: 'Suche nach Artikelnummer',
    status: 'done',
    priority: 'medium',
    owner: ownerId,
  },
];

const seedSprintData = async (ownerId: Types.ObjectId, today: Date) => {
  const [completedSprint] = await Sprint.create([
    {
      name: 'Sprint 7: Warenkorb',
      goal: 'Artikel lassen sich finden, sammeln und bis zur Kasse behalten.',
      startDate: addDays(today, -20),
      endDate: addDays(today, -7),
      status: 'completed',
      reviewNotes:
        'Warenkorb und Suche sind fertig und getestet. Die Gutscheine haben wir verschoben, weil die Regeln für Aktionspreise noch offen sind.',
      owner: ownerId,
    },
  ]);

  const [activeSprint] = await Sprint.create([
    {
      name: 'Sprint 8: Kasse',
      goal: 'Eine Bestellung lässt sich vom Warenkorb bis zur Bestätigungsmail durchspielen.',
      startDate: addDays(today, -5),
      endDate: addDays(today, 8),
      status: 'active',
      owner: ownerId,
    },
  ]);

  await Sprint.create([
    {
      name: 'Sprint 9: Kundenkonto',
      goal: 'Bestellungen einsehen, Adressen verwalten, Rechnungen herunterladen.',
      startDate: addDays(today, 9),
      endDate: addDays(today, 22),
      status: 'planned',
      owner: ownerId,
    },
  ]);

  const standupsCreated = await StandupEntry.insertMany([
    {
      sprintId: activeSprint._id,
      owner: ownerId,
      date: addDays(today, -5),
      yesterday: 'Sprint 7 abgeschlossen, Ablauf der Kasse skizziert.',
      today: 'Adressformular aufbauen, Schweizer Postleitzahlen prüfen.',
    },
    {
      sprintId: activeSprint._id,
      owner: ownerId,
      date: addDays(today, -2),
      yesterday: 'Adressformular steht, Lieferadresse ist getrennt wählbar.',
      today: 'Zugang zur TWINT-Testumgebung einrichten.',
      blockers: 'Der Testzugang ist beantragt, aber noch nicht freigeschaltet.',
    },
    {
      sprintId: activeSprint._id,
      owner: ownerId,
      date: addDays(today, -1),
      yesterday: 'Testzugang erhalten, erste Zahlung durchgelaufen.',
      today: 'Versandkosten nach Gewicht, danach Abbruch der Zahlung behandeln.',
    },
  ]);

  const completedRetro = await RetroItem.insertMany([
    {
      sprintId: completedSprint._id,
      owner: ownerId,
      category: 'glad',
      content: 'Die Tests für den Warenkorb haben zwei Rundungsfehler gefunden, bevor sie jemand gesehen hat.',
    },
    {
      sprintId: completedSprint._id,
      owner: ownerId,
      category: 'sad',
      content: 'Die Gutscheine waren eingeplant, obwohl die Regeln noch nicht feststanden.',
    },
    {
      sprintId: completedSprint._id,
      owner: ownerId,
      category: 'mad',
      content: 'Die Testumgebung war zweimal einen halben Tag nicht erreichbar.',
    },
  ]);

  const activeRetro = await RetroItem.insertMany([
    {
      sprintId: activeSprint._id,
      owner: ownerId,
      category: 'glad',
      content: 'Zuerst den ganzen Ablauf zu skizzieren, hat sich gelohnt.',
    },
    {
      sprintId: activeSprint._id,
      owner: ownerId,
      category: 'sad',
      content: 'Den Testzugang hätten wir schon im letzten Sprint beantragen sollen.',
    },
  ]);

  return {
    sprintsCreated: 3,
    standupsCreated: standupsCreated.length,
    retroItemsCreated: completedRetro.length + activeRetro.length,
  };
};

// ─── Public entry point ───────────────────────────────────────────────────────

export const seedDemo = async (
  options: SeedDemoOptions = {}
): Promise<SeedDemoResult> => {
  const manageConnection = options.manageConnection ?? false;

  if (manageConnection) {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI is not defined');
    }
    await mongoose.connect(uri);
  }

  // Upsert the demo user. We avoid findOneAndUpdate for the create path so
  // the pre-save password hash hook runs reliably. If the user already
  // exists, the password is left as-is — recreating it would invalidate any
  // open demo session and is not part of an idempotent reset.
  let demoUser = await User.findOne({ email: DEMO_EMAIL });
  if (!demoUser) {
    demoUser = await User.create({
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      isDemo: true,
    });
  } else if (!demoUser.isDemo) {
    // The seed deletes all data of this account, so never take over a real one.
    throw new Error(`${DEMO_EMAIL} belongs to a regular account. Set DEMO_USER_EMAIL to another address.`);
  }

  const ownerId = demoUser._id;

  // Wipe the demo-owned dataset. Owner-isolation: we filter by the demo
  // user id so no other user's data is touched, ever.
  await Promise.all([
    Task.deleteMany({ owner: ownerId }),
    StandupEntry.deleteMany({ owner: ownerId }),
    RetroItem.deleteMany({ owner: ownerId }),
    Sprint.deleteMany({ owner: ownerId }),
  ]);

  // Re-insert in deterministic order.
  const today = startOfUtcDay(new Date());
  const tasks = buildTasks(ownerId, today);
  await Task.insertMany(tasks);
  const sprintResult = await seedSprintData(ownerId, today);

  const result: SeedDemoResult = {
    userId: ownerId.toString(),
    tasksCreated: tasks.length,
    sprintsCreated: sprintResult.sprintsCreated,
    standupsCreated: sprintResult.standupsCreated,
    retroItemsCreated: sprintResult.retroItemsCreated,
  };

  if (manageConnection) {
    await mongoose.disconnect();
  }
  return result;
};

// CLI entry: `npm run seed:demo`
const isMain = require.main === module;
if (isMain) {
  seedDemo({ manageConnection: true })
    .then((res) => {
      console.log('✅ Demo seed complete');
      console.log(`   user:           ${DEMO_EMAIL}`);
      console.log(`   tasks:          ${res.tasksCreated}`);
      console.log(`   sprints:        ${res.sprintsCreated}`);
      console.log(`   standups:       ${res.standupsCreated}`);
      console.log(`   retro items:    ${res.retroItemsCreated}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Demo seed failed:', err);
      process.exit(1);
    });
}
