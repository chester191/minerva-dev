const express = require('express');
const { query } = require('../db/db');
const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/', async (req, res) => {
  try {
    const { rows } = await query('SELECT id, name FROM profiles ORDER BY created_at');
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Name required' });
  try {
    const existing = await query(
      'SELECT id, name FROM profiles WHERE lower(name) = lower($1)',
      [name]
    );
    if (existing.rows[0]) return res.json(existing.rows[0]);
    const id = Date.now().toString();
    const { rows } = await query(
      'INSERT INTO profiles (id, name) VALUES ($1, $2) RETURNING id, name',
      [id, name]
    );
    res.json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
