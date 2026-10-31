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

async function init() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schema);
    console.log('Schema applied (tables ready)');
  }
}

module.exports = { pool, query, init };
