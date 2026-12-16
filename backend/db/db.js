const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/minerva',
});

pool.on('error', (err) => {
  console.error('Unexpected Postgres error', err);
});

async function query(text, params) {
  const res = await pool.query(text, params);
  return res;
}

function quoteIdent(name) {
  return '"' + String(name).replace(/"/g, '""') + '"';
}

async function migrate() {
  await query(`
    CREATE TABLE IF NOT EXISTS client_settings (
      client_id TEXT PRIMARY KEY,
      multi_mode BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await query(`ALTER TABLE progress ADD COLUMN IF NOT EXISTS client_id TEXT`);
  await query(`UPDATE progress SET client_id = 'local' WHERE client_id IS NULL`);

  // Safely add page column for existing databases
  await query(`ALTER TABLE sentences ADD COLUMN IF NOT EXISTS page INTEGER`);
  await query(`CREATE INDEX IF NOT EXISTS idx_sentences_page ON sentences(course_id, page)`);

  const { rows } = await query(`
    SELECT a.attname
    FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = 'progress'::regclass AND i.indisprimary
  `);
  const names = rows.map(r => r.attname);
  const keyOk = names.length === 2 && names.includes('client_id') && names.includes('course_id');
  if (!keyOk) {
    const cons = await query(`
      SELECT conname FROM pg_constraint
      WHERE conrelid = 'progress'::regclass AND contype = 'p'
    `);
    for (const c of cons.rows) {
      await query(`ALTER TABLE progress DROP CONSTRAINT ${quoteIdent(c.conname)}`);
    }
    await query(`ALTER TABLE progress ALTER COLUMN client_id SET NOT NULL`);
    await query(`ALTER TABLE progress ADD PRIMARY KEY (client_id, course_id)`);
    console.log('progress primary key migrated to (client_id, course_id)');
  }
}

async function init() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schema);
    console.log('Schema applied (tables ready)');
  }
  await migrate();
}

module.exports = { pool, query, init };
