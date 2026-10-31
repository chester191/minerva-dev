const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();

const DATA_DIR = path.join(__dirname, '../data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

const upload = multer({ dest: DATA_DIR });

router.get('/:filename', (req, res) => {
  const filePath = path.join(DATA_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
  res.sendFile(filePath);
});

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  res.json({ filename: req.file.filename, original: req.file.originalname });
});

router.get('/', (req, res) => {
  const files = fs.readdirSync(DATA_DIR);
  res.json(files);
});

module.exports = router;
