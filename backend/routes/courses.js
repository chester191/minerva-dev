const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const sbd = require('sbd');
const { query } = require('../db/db');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

function splitIntoSentences(text) {
  return sbd.sentences(text, { newline_boundaries: true }).filter(s => s.trim().length > 10);
}

function detectChapters(text) {
  const regex = /(?:^|\n)\s*(Chapter|CHAPTER)\s+(\d+)[^\n]*/gi;
  const indices = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    indices.push({ index: match.index, title: match[0].trim() });
  }
  if (indices.length === 0) return [{ title: 'Full Text', start: 0, end: text.length }];
  return indices.map((m, i) => ({
    title: m.title,
    start: m.index,
    end: i + 1 < indices.length ? indices[i + 1].index : text.length
  }));
}

router.post('/upload', upload.single('pdf'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No PDF' });
  try {
    const data = await pdfParse(req.file.buffer);
    const sentences = splitIntoSentences(data.text);
    const chapters = detectChapters(data.text);
    const courseId = Date.now().toString();

    await query(
      'INSERT INTO courses (id, title) VALUES ($1, $2)',
      [courseId, req.file.originalname]
    );

    for (let i = 0; i < sentences.length; i++) {
      const sentenceId = `${courseId}-${i}`;
      let chapterTitle = chapters[0]?.title || null;
      await query(
        'INSERT INTO sentences (id, course_id, text, chapter, position) VALUES ($1, $2, $3, $4, $5)',
        [sentenceId, courseId, sentences[i], chapterTitle, i]
      );
    }

    res.json({ id: courseId, sentences: sentences.length, chapters: chapters.map(c => c.title) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const { rows } = await query(`
      SELECT c.id, c.title, COUNT(DISTINCT s.chapter)::int AS chapters
      FROM courses c
      LEFT JOIN sentences s ON s.course_id = c.id
      GROUP BY c.id, c.title, c.created_at
      ORDER BY c.created_at DESC
    `);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/:id/thread', async (req, res) => {
  const clientId = String(req.query.clientId || 'default');
  const courseId = req.params.id;
  try {
    const { rows: courseRows } = await query('SELECT id, title FROM courses WHERE id = $1', [courseId]);
    if (!courseRows[0]) return res.status(404).json({ error: 'Not found' });

    await query(
      `INSERT INTO progress (client_id, course_id, current_index, updated_at)
       VALUES ($1, $2, 0, NOW())
       ON CONFLICT (client_id, course_id) DO NOTHING`,
      [clientId, courseId]
    );
    const { rows: prog } = await query(
      'SELECT current_index FROM progress WHERE client_id = $1 AND course_id = $2',
      [clientId, courseId]
    );
    const { rows: msgs } = await query(
      `SELECT type, text, created_at FROM messages
       WHERE client_id = $1 AND course_id = $2
       ORDER BY created_at ASC LIMIT 300`,
      [clientId, courseId]
    );
    res.json({
      course: courseRows[0],
      index: prog[0]?.current_index || 0,
      messages: msgs
    });
  } catch (e) {
    console.error('thread failed', e);
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { rowCount } = await query('DELETE FROM courses WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { rows: courseRows } = await query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (!courseRows[0]) return res.status(404).json({ error: 'Not found' });
    const { rows: sentenceRows } = await query(
      'SELECT text, chapter, position FROM sentences WHERE course_id = $1 ORDER BY position',
      [req.params.id]
    );
    res.json({ ...courseRows[0], sentences: sentenceRows.map(s => s.text) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
