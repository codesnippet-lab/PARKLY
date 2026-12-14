import fs from 'fs';
import path from 'path';
import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzleProxy } from 'drizzle-orm/pg-proxy';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _sqlJsDb: SqlJsDatabase | undefined;
  var _sqlJsInitPromise: Promise<SqlJsDatabase> | undefined;
}

const useExternalPostgres = Boolean(process.env['SQL_HOST']);

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const BOOLEAN_COLUMNS = new Set([
  'is_default',
  'is_covered',
  'has_ev_charging',
  'has_cctv',
  'has_security_guard',
  'is_24x7',
  'instant_book',
  'is_read',
]);

function getSqlitePath(): string | null {
  const dataDir = process.env['DATA_DIR'];
  if (!dataDir) return null;
  fs.mkdirSync(dataDir, { recursive: true });
  return path.join(dataDir, 'parkly.sqlite');
}

function persistSqlite(sqliteDb: SqlJsDatabase): void {
  const dbPath = getSqlitePath();
  if (!dbPath) return;
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(sqliteDb.export()));
  fs.renameSync(tmpPath, dbPath);
}

const EMBEDDED_SCHEMA_SQL = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    full_name TEXT NOT NULL DEFAULT 'PARKLY Member',
    phone TEXT DEFAULT '',
    photo_url TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'seeker',
    active_mode TEXT NOT NULL DEFAULT 'seeker',
    status TEXT NOT NULL DEFAULT 'active',
    referral_code TEXT NOT NULL UNIQUE,
    referred_by TEXT DEFAULT '',
    referral_credits INTEGER NOT NULL DEFAULT 100,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type TEXT NOT NULL DEFAULT 'car',
    make_model TEXT NOT NULL,
    plate_number TEXT NOT NULL,
    color TEXT DEFAULT 'Silver',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS parking_listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    address TEXT NOT NULL,
    city TEXT NOT NULL,
    neighborhood TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    parking_type TEXT NOT NULL DEFAULT 'driveway',
    vehicle_compatibility TEXT NOT NULL DEFAULT '["car","suv","bike"]',
    is_covered INTEGER NOT NULL DEFAULT 1,
    has_ev_charging INTEGER NOT NULL DEFAULT 0,
    has_cctv INTEGER NOT NULL DEFAULT 1,
    has_security_guard INTEGER NOT NULL DEFAULT 0,
    is_24x7 INTEGER NOT NULL DEFAULT 1,
    instant_book INTEGER NOT NULL DEFAULT 1,
    dimensions TEXT NOT NULL DEFAULT '18 ft × 9 ft (2.7m × 5.5m)',
    entry_instructions TEXT NOT NULL,
    cancellation_policy TEXT NOT NULL DEFAULT 'Free cancellation up to 2 hours before arrival',
    hourly_price INTEGER NOT NULL,
    daily_price INTEGER NOT NULL,
    monthly_price INTEGER NOT NULL,
    photos TEXT NOT NULL DEFAULT '[]',
    availability_days TEXT NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]',
    open_time TEXT NOT NULL DEFAULT '00:00',
    close_time TEXT NOT NULL DEFAULT '23:59',
    status TEXT NOT NULL DEFAULT 'approved',
    rating_avg REAL NOT NULL DEFAULT 4.8,
    review_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_code TEXT NOT NULL UNIQUE,
    listing_id INTEGER NOT NULL REFERENCES parking_listings(id) ON DELETE CASCADE,
    driver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
    vehicle_plate TEXT NOT NULL,
    vehicle_model TEXT NOT NULL,
    vehicle_type TEXT NOT NULL DEFAULT 'car',
    booking_type TEXT NOT NULL DEFAULT 'hourly',
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_hours INTEGER NOT NULL,
    base_amount INTEGER NOT NULL,
    platform_fee INTEGER NOT NULL,
    tax_amount INTEGER NOT NULL,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL,
    owner_earnings INTEGER NOT NULL,
    commission_rate INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed',
    payment_status TEXT NOT NULL DEFAULT 'verified',
    payment_method TEXT NOT NULL DEFAULT 'Simulated UPI',
    qr_verified_at TEXT,
    recurring_pattern TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    reference_code TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'settled',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id INTEGER NOT NULL REFERENCES parking_listings(id) ON DELETE CASCADE,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    listing_id INTEGER NOT NULL REFERENCES parking_listings(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
    listing_id INTEGER NOT NULL REFERENCES parking_listings(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'booking',
    is_read INTEGER NOT NULL DEFAULT 0,
    link_view TEXT DEFAULT 'bookings',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS disputes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    resolution_notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS platform_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    commission_percent INTEGER NOT NULL DEFAULT 15,
    tax_percent INTEGER NOT NULL DEFAULT 18,
    referral_bonus_inr INTEGER NOT NULL DEFAULT 100,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`;

async function getSqliteDb(): Promise<SqlJsDatabase> {
  if (global._sqlJsDb) return global._sqlJsDb;
  if (!global._sqlJsInitPromise) {
    global._sqlJsInitPromise = (async () => {
      const SQL = await initSqlJs();
      const dbPath = getSqlitePath();
      const instance =
        dbPath && fs.existsSync(dbPath)
          ? new SQL.Database(fs.readFileSync(dbPath))
          : new SQL.Database();
      instance.run(EMBEDDED_SCHEMA_SQL);
      global._sqlJsDb = instance;
      return instance;
    })();
  }
  return global._sqlJsInitPromise;
}

const TABLE_COLUMN_DEFAULTS: Record<string, Record<string, string>> = (() => {
  const map: Record<string, Record<string, string>> = {};
  const tableRegex = /CREATE TABLE IF NOT EXISTS\s+([a-z_]+)\s*\(([\s\S]*?)\);/gi;
  let tm: RegExpExecArray | null;
  while ((tm = tableRegex.exec(EMBEDDED_SCHEMA_SQL)) !== null) {
    const tableName = tm[1];
    const body = tm[2];
    const colMap: Record<string, string> = {};
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim().replace(/,$/, '');
      if (!line || /^(?:PRAGMA|PRIMARY|FOREIGN|UNIQUE|CHECK)/i.test(line)) continue;
      const colMatch = /^([a-z_]+)\s+(.+)$/i.exec(line);
      if (!colMatch) continue;
      const colName = colMatch[1];
      const def = colMatch[2];
      if (/\bPRIMARY KEY\b/i.test(def)) {
        colMap[colName] = 'NULL';
      } else {
        const defaultMatch = /\bDEFAULT\s+('(?:[^']|'')*'|CURRENT_TIMESTAMP|[-+]?\d+(?:\.\d+)?|NULL)/i.exec(def);
        colMap[colName] = defaultMatch ? defaultMatch[1] : 'NULL';
      }
    }
    map[tableName] = colMap;
  }
  return map;
})();

function splitTopLevelCsv(str: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inQuote = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" && str[i - 1] !== '\\') {
      if (inQuote && str[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inQuote = !inQuote;
      current += ch;
    } else if (!inQuote) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(current.trim());
        current = '';
        continue;
      }
      current += ch;
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function rewriteInsertDefaults(sqlText: string): string {
  const match = /^(\s*insert\s+into\s+"?([a-z_]+)"?\s*\(([^)]+)\)\s*values\s*)([\s\S]*?)(\s*(?:returning\b[\s\S]*)?)$/i.exec(
    sqlText,
  );
  if (!match) return sqlText;

  const [, prefix, tableName, colsRaw, valuesSection, suffix] = match;
  const cols = colsRaw.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  const colDefaults = TABLE_COLUMN_DEFAULTS[tableName] ?? {};

  const tuples = splitTopLevelCsv(valuesSection).map((tupleRaw) => {
    const trimmed = tupleRaw.trim();
    if (!trimmed.startsWith('(') || !trimmed.endsWith(')')) return tupleRaw;
    const inner = trimmed.slice(1, -1);
    const items = splitTopLevelCsv(inner);
    const rewrittenItems = items.map((item, idx) => {
      if (item.toLowerCase() === 'default') {
        const col = cols[idx];
        return colDefaults[col] ?? 'NULL';
      }
      return item;
    });
    return `(${rewrittenItems.join(', ')})`;
  });

  return `${prefix}${tuples.join(', ')}${suffix}`;
}

function adaptPgSqlToSqlite(sqlText: string): string {
  const withoutCasts = sqlText
    .replace(/\$(\d+)/g, '?$1')
    .replace(/::(?:jsonb|text|integer|int|double precision|timestamp|boolean)/gi, '')
    .replace(/\bNOW\(\)/gi, 'CURRENT_TIMESTAMP');
  return rewriteInsertDefaults(withoutCasts);
}

function adaptParam(val: unknown): string | number | Uint8Array | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val instanceof Date) return val.toISOString().replace('T', ' ').replace('Z', '');
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(val)) {
    return val.replace('T', ' ').replace('Z', '');
  }
  if (typeof val === 'number' || typeof val === 'string' || val instanceof Uint8Array) return val;
  return JSON.stringify(val);
}

let txDepth = 0;

function createEmbeddedDb(): NodePgDatabase<typeof schema> {
  const proxyDb = drizzleProxy(
    async (sqlText, params, method) => {
      const sqliteDb = await getSqliteDb();
      const adaptedSql = adaptPgSqlToSqlite(sqlText);
      const adaptedParams = params.map(adaptParam);

      const stmt = sqliteDb.prepare(adaptedSql);
      try {
        if (adaptedParams.length > 0) {
          stmt.bind(adaptedParams);
        }
        const rows: unknown[][] = [];
        const colNames = stmt.getColumnNames();
        while (stmt.step()) {
          const row: unknown[] = stmt.get();
          for (let i = 0; i < colNames.length; i++) {
            if (BOOLEAN_COLUMNS.has(colNames[i]) && typeof row[i] === 'number') {
              row[i] = row[i] === 1;
            }
          }
          rows.push(row);
        }

        const upper = adaptedSql.trimStart().toUpperCase();
        const isMutation =
          upper.startsWith('INSERT') || upper.startsWith('UPDATE') || upper.startsWith('DELETE');
        if (isMutation && txDepth === 0) {
          persistSqlite(sqliteDb);
        }

        return { rows: method === 'execute' && rows.length === 0 ? [] : rows };
      } finally {
        stmt.free();
      }
    },
    { schema },
  ) as unknown as NodePgDatabase<typeof schema>;

  // Support db.transaction(...) on embedded SQLite proxy
  (proxyDb as unknown as { transaction: <T>(fn: (tx: typeof proxyDb) => Promise<T>) => Promise<T> }).transaction =
    async (fn) => {
      const sqliteDb = await getSqliteDb();
      const isOuter = txDepth === 0;
      if (isOuter) {
        sqliteDb.run('BEGIN TRANSACTION');
      }
      txDepth += 1;
      try {
        const result = await fn(proxyDb);
        txDepth -= 1;
        if (isOuter) {
          sqliteDb.run('COMMIT');
          persistSqlite(sqliteDb);
        }
        return result;
      } catch (err) {
        txDepth -= 1;
        if (isOuter) {
          try {
            sqliteDb.run('ROLLBACK');
          } catch {
            // ignore rollback error
          }
        }
        throw err;
      }
    };

  return proxyDb;
}

export const db: NodePgDatabase<typeof schema> = useExternalPostgres
  ? drizzle(createPool(), { schema })
  : createEmbeddedDb();

export async function ensureEmbeddedSchema(): Promise<void> {
  if (useExternalPostgres) return;
  await getSqliteDb();
}
