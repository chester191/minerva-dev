const express = require('express');
const { Server } = require('socket.io');
const cors = require('cors');
const http = require('http');
const db = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

const coursesRouter = require('./routes/courses');
app.use('/api/courses', coursesRouter);
app.use('/api/data', require('./routes/data'));
app.use('/api/messaging', require('./routes/messaging'));

// Expose courses map for socket access (simple for MVP)
const courses = coursesRouter.courses || new Map();

const sessions = new Map();

io.on('connection', (socket) => {
  sessions.set(socket.id, { index: 0, paused: true, timer: null, course: null });

  socket.on('command', (cmd) => {
    const state = sessions.get(socket.id);
    if (!state) return;
    const lower = (cmd || '').toLowerCase().trim();

    if (lower === 'present' || lower === 'resume') {
      // Auto-load latest course if none loaded
      if (!state.course && courses.size > 0) {
        const latest = Array.from(courses.values()).pop();
        state.course = latest;
        state.index = 0;
        socket.emit('message', { type: 'system', text: `Loaded course: ${latest.title}` });
      }
      state.paused = false;
      startStreaming(socket, state);
    } else if (lower === 'pause') {
      state.paused = true;
      if (state.timer) clearTimeout(state.timer);
    }
  });

  socket.on('disconnect', () => {
    const state = sessions.get(socket.id);
    if (state?.timer) clearTimeout(state.timer);
    sessions.delete(socket.id);
  });
});

function startStreaming(socket, state) {
  if (state.paused || !state.course?.sentences) {
    socket.emit('message', { type: 'system', text: 'No course loaded or paused.' });
    return;
  }
  if (state.index >= state.course.sentences.length) {
    socket.emit('message', { type: 'end', text: 'End of course.' });
    return;
  }
  const sentence = state.course.sentences[state.index];
  socket.emit('message', { type: 'sentence', text: sentence, index: state.index });
  state.index++;
  state.timer = setTimeout(() => startStreaming(socket, state), 2500);
}

const PORT = process.argv.includes('pan') ? 3000 : 3000;

// Init DB then start
db.init().then(() => {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Minerva server on http://0.0.0.0:${PORT}`);
  });
}).catch(err => {
  console.error('DB init failed', err);
  process.exit(1);
});
