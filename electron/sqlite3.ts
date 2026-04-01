import path from 'node:path';
import { app } from 'electron';
import { Database, verbose } from 'sqlite3';

const TAG = '[sqlite3]';

export const LOW_STOCK_THRESHOLD = 5;

async function migrateAndCreateTables(sql: Sql): Promise<void> {
  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS PlayStations (
      PlayStationID INTEGER PRIMARY KEY AUTOINCREMENT,
      PlayStationType TEXT,
      PlayStationName TEXT,
      IsAvailable INTEGER DEFAULT 1,
      HourlyPrice REAL,
      DeviceStatus TEXT DEFAULT 'available',
      TimerStartedAt TEXT,
      TimerPausedAt TEXT,
      TimerAccumulatedSec INTEGER DEFAULT 0,
      IsTimerPaused INTEGER DEFAULT 0
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS Sessions (
      SessionID INTEGER PRIMARY KEY AUTOINCREMENT,
      StartTime TEXT,
      EndTime TEXT,
      PlayStationID INTEGER,
      PlayersNumber INTEGER,
      DurationMinutes REAL,
      SessionCost REAL,
      SessionStatus TEXT DEFAULT 'active',
      FOREIGN KEY(PlayStationID) REFERENCES PlayStations(PlayStationID)
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS Billing (
      BillingID INTEGER PRIMARY KEY AUTOINCREMENT,
      SessionID INTEGER,
      TotalAmount REAL,
      FOREIGN KEY(SessionID) REFERENCES Sessions(SessionID)
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS products (
      ProductID INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS invoices (
      InvoiceID INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      session_cost REAL NOT NULL DEFAULT 0,
      products_total REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      play_station_id INTEGER,
      session_id INTEGER,
      payment_type TEXT NOT NULL,
      customer_name TEXT,
      phone TEXT
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      line_id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY(invoice_id) REFERENCES invoices(InvoiceID),
      FOREIGN KEY(product_id) REFERENCES products(ProductID)
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS debts (
      DebtID INTEGER PRIMARY KEY AUTOINCREMENT,
      customerName TEXT NOT NULL,
      phone TEXT,
      amount REAL NOT NULL,
      reason TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unpaid',
      invoice_id INTEGER,
      FOREIGN KEY(invoice_id) REFERENCES invoices(InvoiceID)
    );
  `);

  await sql.runQuery(`
    CREATE TABLE IF NOT EXISTS SessionSegments (
      SegmentID INTEGER PRIMARY KEY AUTOINCREMENT,
      SessionID INTEGER NOT NULL,
      StartTime TEXT NOT NULL,
      EndTime TEXT,
      PlayerMode INTEGER NOT NULL,
      HourlyRate REAL NOT NULL,
      SegmentCost REAL,
      FOREIGN KEY(SessionID) REFERENCES Sessions(SessionID)
    );
  `);

  await sql.ensureColumns('PlayStations', [
    ['DeviceStatus', "TEXT DEFAULT 'available'"],
    ['TimerStartedAt', 'TEXT'],
    ['TimerPausedAt', 'TEXT'],
    ['TimerAccumulatedSec', 'INTEGER DEFAULT 0'],
    ['IsTimerPaused', 'INTEGER DEFAULT 0'],
  ]);

  await sql.ensureColumns('Sessions', [
    ['DurationMinutes', 'REAL'],
    ['SessionCost', 'REAL'],
    ['SessionStatus', "TEXT DEFAULT 'active'"],
  ]);

  await sql.ensureColumns('products', [
    ['category', 'TEXT'],
    ['purchase_price', 'REAL DEFAULT 0'],
  ]);

  await sql.runQuery(
    `UPDATE PlayStations SET DeviceStatus = CASE WHEN IsAvailable = 1 THEN 'available' ELSE 'busy' END WHERE DeviceStatus IS NULL OR DeviceStatus = ''`
  );

  // Create indexes for performance
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_sessions_playstation ON Sessions(PlayStationID)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_sessions_status ON Sessions(SessionStatus)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_sessions_endtime ON Sessions(EndTime)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_invoices_created ON invoices(created_at)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_debts_status ON debts(status)');
  await sql.runQuery('CREATE INDEX IF NOT EXISTS idx_segments_session ON SessionSegments(SessionID)');
}

export class Sql {
  private static instance: Sql;

  public static getInstance(filename = path.join(app.getPath('userData'), 'database.sqlite3')) {
    return (this.instance ??= new Sql(filename));
  }

  public database: Database;

  private constructor(filename: string) {
    const sqlite3 = verbose();
    this.database = new sqlite3.Database(filename, (error) => {
      if (error) {
        console.log(TAG, 'initialize failed :(');
        console.log(TAG, error);
      } else {
        console.log(TAG, 'initialize success :)');
        console.log(TAG, filename);
      }
    });
  }

  objKey(obj: Record<string, unknown>) {
    return Object.keys(obj).join(', ');
  }

  objValue(obj: Record<string, unknown>) {
    return Object.values(obj)
      .map((value) => (typeof value === 'number' ? String(value) : `'${String(value).replace(/'/g, "''")}'`))
      .join(', ');
  }

  async insert(tableName: string, values: Record<string, unknown>): Promise<string> {
    const keys = this.objKey(values);
    const valuePlaceholders = this.objValue(values);
    return new Promise((resolve, reject) => {
      const query = `INSERT INTO ${tableName} (${keys}) VALUES (${valuePlaceholders})`;
      this.database.run(query, function (err) {
        if (err) {
          reject(`insert error: ${err}`);
        } else {
          resolve('insert success');
        }
      });
    });
  }

  async insertReturningId(tableName: string, row: Record<string, unknown>): Promise<number> {
    const keys = Object.keys(row);
    const placeholders = keys.map(() => '?').join(', ');
    const values = keys.map((k) => row[k]);
    return new Promise((resolve, reject) => {
      const q = `INSERT INTO ${tableName} (${keys.join(', ')}) VALUES (${placeholders})`;
      this.database.run(q, values, function (err) {
        if (err) reject(err);
        else resolve(this.lastID);
      });
    });
  }

  async update(tableName: string, statement: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `UPDATE ${tableName} ${statement}`;
      this.database.run(query, function (err) {
        if (err) {
          reject(`update data error: ${err.message}`);
        } else {
          resolve();
        }
      });
    });
  }

  async delete(tableName: string, statement: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `DELETE FROM ${tableName} ${statement}`;
      this.database.run(query, function (err) {
        if (err) {
          reject(err.message);
        } else {
          resolve();
        }
      });
    });
  }

  async deleteFirst40Rows(tableName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const query = `DELETE FROM ${tableName} WHERE rowid IN (SELECT rowid FROM ${tableName} LIMIT 40)`;
      this.database.run(query, function (err) {
        if (err) {
          reject(err.message);
        } else {
          resolve();
        }
      });
    });
  }

  async selectAll(tableName: string, statement: string): Promise<unknown[]> {
    return new Promise((resolve, reject) => {
      const query = `SELECT * FROM ${tableName} ${statement}`;
      this.database.all(query, [], function (err, rows) {
        if (err) {
          reject(`find error: ${err}`);
        } else {
          resolve(rows as unknown[]);
        }
      });
    });
  }

  async selectOne(tableName: string, statement: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const query = `SELECT * FROM ${tableName} ${statement}`;
      this.database.get(query, [], function (err, row) {
        if (err) {
          reject(`find error: ${err}`);
        } else {
          resolve(row);
        }
      });
    });
  }

  async getCount(tableName: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const query = `SELECT COUNT(*) as count FROM ${tableName}`;
      this.database.get(query, [], function (err, row: { count: number }) {
        if (err) {
          reject(`get count error: ${err}`);
        } else {
          resolve(row.count);
        }
      });
    });
  }

  public runQuery(query: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.database.run(query, function (err) {
        if (err) {
          reject(`SQL error: ${err}`);
        } else {
          resolve();
        }
      });
    });
  }

  async runSql(query: string, params: unknown[] = []): Promise<void> {
    return new Promise((resolve, reject) => {
      this.database.run(query, params, function (err) {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  async getAsync<T = unknown>(query: string, params: unknown[] = []): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      this.database.get(query, params, (err, row) => {
        if (err) reject(err);
        else resolve(row as T | undefined);
      });
    });
  }

  async allAsync<T = unknown>(query: string, params: unknown[] = []): Promise<T[]> {
    return new Promise((resolve, reject) => {
      this.database.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows as T[]);
      });
    });
  }

  async columnNames(table: string): Promise<string[]> {
    const rows = await this.allAsync<{ name: string }>(`PRAGMA table_info(${table})`);
    return rows.map((r) => r.name);
  }

  async ensureColumns(table: string, columns: [string, string][]): Promise<void> {
    const existing = new Set(await this.columnNames(table));
    for (const [name, definition] of columns) {
      if (!existing.has(name)) {
        await this.runQuery(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
        existing.add(name);
      }
    }
  }

  async createTables() {
    try {
      await migrateAndCreateTables(this);
      console.log(TAG, 'All tables created / migrated successfully');
    } catch (error) {
      console.error(TAG, 'Error creating tables:', error);
    }
  }
}
