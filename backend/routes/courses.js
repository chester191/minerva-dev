const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const sbd = require('sbd');
const { query } = require('../db/db');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

function cleanPdfText(raw) {
  if (!raw) return '';
  let text = raw.replace(/^\s*\d+\s*$/gm, '');
  text = text.replace(/([^.!?\n])\n(?=\S)/g, '$1 ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

function splitIntoSentences(text) {
  const cleaned = cleanPdfText(text);
  if (!cleaned) return [];
  return sbd.sentences(cleaned, { newline_boundaries: false })
    .map(s => s.trim())
    .filter(s => s.length > 10 && !/^\d+$/.test(s));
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
    const pages = [];
    const options = {
      pagerender: async (pageData) => {
        const textContent = await pageData.getTextContent();
        let text = '';
        let lastY;
        for (const item of textContent.items) {
          if (lastY !== undefined && Math.abs(lastY - item.transform[5]) > 2) {
            text += '\n';
          }
          text += item.str;
          lastY = item.transform[5];
        }
        pages.push({ page: pageData.pageIndex + 1, text });
        return text;
      }
    };

    const data = await pdfParse(req.file.buffer, options);
    const chapters = detectChapters(data.text || '');
    const courseId = Date.now().toString();

    await query(
      'INSERT INTO courses (id, title) VALUES ($1, $2)',
      [courseId, req.file.originalname]
    );

    let globalIndex = 0;
    for (const page of pages) {
      const pageSentences = splitIntoSentences(page.text);
      for (const sentence of pageSentences) {
        const sentenceId = `${courseId}-${globalIndex}`;
        const chapterTitle = chapters[0]?.title || null;
        await query(
          'INSERT INTO sentences (id, course_id, text, chapter, position, page) VALUES ($1, $2, $3, $4, $5, $6)',
          [sentenceId, courseId, sentence, chapterTitle, globalIndex, page.page]
        );
        globalIndex++;
      }
    }

    res.json({ id: courseId, sentences: globalIndex, chapters: chapters.map(c => c.title), pages: pages.length });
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
  const courseId = req.params.id;
  try {
    const { rows: courseRows } = await query('SELECT id, title FROM courses WHERE id = $1', [courseId]);
    if (!courseRows[0]) return res.status(404).json({ error: 'Not found' });

    const { rows: prog } = await query(
      'SELECT current_index FROM progress WHERE course_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [courseId]
    );
    const { rows: msgs } = await query(
      `SELECT type, text, created_at FROM messages
       WHERE course_id = $1
       ORDER BY created_at ASC LIMIT 300`,
      [courseId]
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
      'SELECT text, chapter, position, page FROM sentences WHERE course_id = $1 ORDER BY position',
      [req.params.id]
    );
    res.json({ ...courseRows[0], sentences: sentenceRows.map(s => s.text) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
