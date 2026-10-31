const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const sbd = require('sbd');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

const DATA_DIR = path.join(__dirname, '../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const COURSES_FILE = path.join(DATA_DIR, 'courses.json');

const courses = new Map(); // id -> {sentences, chapters, title, id}

function loadCourses() {
  try {
    if (fs.existsSync(COURSES_FILE)) {
      const data = JSON.parse(fs.readFileSync(COURSES_FILE, 'utf8'));
      if (Array.isArray(data)) {
        data.forEach(c => courses.set(c.id, c));
      } else if (typeof data === 'object') {
        Object.values(data).forEach(c => courses.set(c.id, c));
      }
    }
  } catch (e) {
    console.error('Failed to load courses:', e.message);
  }
}

function saveCourses() {
  try {
    const arr = Array.from(courses.values());
    fs.writeFileSync(COURSES_FILE, JSON.stringify(arr, null, 2));
  } catch (e) {
    console.error('Failed to save courses:', e.message);
  }
}

loadCourses();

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
    const id = Date.now().toString();
    const course = { id, title: req.file.originalname, sentences, chapters };
    courses.set(id, course);
    saveCourses();
    global.currentCourse = course;
    res.json({ id, sentences: sentences.length, chapters: chapters.map(c => c.title) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/', (req, res) => {
  res.json(Array.from(courses.values()).map(c => ({ id: c.id, title: c.title, chapters: c.chapters ? c.chapters.length : 0 })));
});

router.get('/:id', (req, res) => {
  const course = courses.get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Not found' });
  res.json(course);
});

module.exports = router;
module.exports.courses = courses;
module.exports.saveCourses = saveCourses;
