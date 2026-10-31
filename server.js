const express = require('express');
const { Server } = require('socket.io');
const cors = require('cors');
const http = require('http');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

const coursesRouter = require('./routes/courses');
app.use('/api/courses', coursesRouter);
app.use('/api/data', require('./routes/data'));
app.use('/api/messaging', require('./routes/messaging'));

const courses = coursesRouter.courses || new Map();

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const PROGRESS_FILE = path.join(DATA_DIR, 'progress.json');

let progress = {}; // clientId -> { courseId, index, updatedAt }
function loadProgress() {
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      progress = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8')) || {};
    } catch (e) {
      console.error('Failed to load progress:', e.message);
      progress = {};
    }
  }
}
function saveProgress() {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
}
loadProgress();

const sessions = new Map();

io.on('connection', (socket) => {
  sessions.set(socket.id, { index: 0, paused: true, timer: null, course: null, clientId: null });

  socket.on('identify', (clientId) => {
    const state = sessions.get(socket.id);
    if (!state) return;
    state.clientId = clientId || 'default';
    const saved = progress[state.clientId];
    if (saved && courses.has(saved.courseId)) {
      state.course = courses.get(saved.courseId);
      state.index = saved.index || 0;
      socket.emit('message', { type: 'system', text: `Resumed course: ${state.course.title} at sentence ${state.index + 1}` });
    }
  });

  socket.on('command', (cmd) => {
    const state = sessions.get(socket.id);
    if (!state) return;
    const lower = (cmd || '').toLowerCase().trim();

    if (lower === 'present' || lower === 'resume') {
      if (!state.course && courses.size > 0) {
        const latest = Array.from(courses.values()).pop();
        state.course = latest;
        state.index = 0;
        socket.emit('message', { type: 'system', text: `Loaded course: ${latest.title}` });
      }
      if (state.clientId && progress[state.clientId] && state.course && progress[state.clientId].courseId === state.course.id) {
        state.index = progress[state.clientId].index || state.index;
      }
      state.paused = false;
      startStreaming(socket, state);
    } else if (lower === 'pause') {
      state.paused = true;
      if (state.timer) clearTimeout(state.timer);
      saveCurrentProgress(state);
    }
  });

  socket.on('disconnect', () => {
    const state = sessions.get(socket.id);
    if (state?.timer) clearTimeout(state.timer);
    saveCurrentProgress(state);
    sessions.delete(socket.id);
  });
});

function saveCurrentProgress(state) {
  if (!state || !state.clientId || !state.course) return;
  progress[state.clientId] = {
    courseId: state.course.id,
    index: state.index,
    updatedAt: new Date().toISOString()
  };
  saveProgress();
}

function startStreaming(socket, state) {
  if (state.paused || !state.course?.sentences) {
    socket.emit('message', { type: 'system', text: 'No course loaded or paused.' });
    return;
  }
  if (state.index >= state.course.sentences.length) {
    socket.emit('message', { type: 'end', text: 'End of course.' });
    saveCurrentProgress(state);
    return;
  }
  const sentence = state.course.sentences[state.index];
  socket.emit('message', { type: 'sentence', text: sentence, index: state.index });
  state.index++;
  saveCurrentProgress(state); // persist after each sentence
  state.timer = setTimeout(() => startStreaming(socket, state), 2500);
}

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Minerva server on http://0.0.0.0:${PORT}`);
});
