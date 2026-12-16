const express = require('express');
const { Server } = require('socket.io');
const cors = require('cors');
const http = require('http');
const { query, init } = require('./db/db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const SHARED = 'shared';

app.use(cors());
app.use(express.json());

app.use('/api/courses', require('./routes/courses'));
app.use('/api/profiles', require('./routes/profiles'));
app.use('/api/data', require('./routes/data'));
app.use('/api/messaging', require('./routes/messaging'));

app.get('/api/settings', async (req, res) => {
  try {
    const clientId = String(req.query.clientId || SHARED);
    let { rows } = await query(
      'SELECT multi_mode FROM client_settings WHERE client_id = $1',
      [clientId]
    );
    if (!rows[0] && clientId !== SHARED) {
      ({ rows } = await query(
        'SELECT multi_mode FROM client_settings WHERE client_id = $1',
        [SHARED]
      ));
    }
    res.json({ clientId, multiMode: rows[0] ? !!rows[0].multi_mode : false });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const clientId = String(req.body?.clientId || SHARED);
    const multiMode = !!req.body?.multiMode;
    await query(
      `INSERT INTO client_settings (client_id, multi_mode, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (client_id) DO UPDATE SET multi_mode = EXCLUDED.multi_mode, updated_at = NOW()`,
      [clientId, multiMode]
    );
    res.json({ clientId, multiMode });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

const sessions = new Map();

io.on('connection', (socket) => {
  sessions.set(socket.id, { index: 0, paused: true, timer: null, courseId: null, clientId: SHARED });

  socket.on('identify', async (profileId) => {
    const state = sessions.get(socket.id);
    if (!state) return;
    state.clientId = profileId ? String(profileId) : SHARED;
    try {
      await emitCourseList(socket);
      const { rows } = await query(
        'SELECT multi_mode FROM client_settings WHERE client_id = $1',
        [state.clientId]
      );
      socket.emit('settings', { multiMode: rows[0] ? !!rows[0].multi_mode : false });
    } catch (err) {
      console.error('identify failed', err);
      socket.emit('message', { type: 'system', text: 'Could not load chats: ' + err.message });
    }
  });

  const openCourse = async (courseId) => {
    const state = sessions.get(socket.id);
    if (!state || !courseId) return;
    try {
      await loadCourse(socket, state, courseId);
    } catch (err) {
      console.error('selectCourse failed', err);
      socket.emit('message', { type: 'system', text: 'Could not open chat: ' + err.message });
    }
  };
  socket.on('selectCourse', openCourse);
  socket.on('select-course', openCourse);

  socket.on('command', async (cmd) => {
    const state = sessions.get(socket.id);
    if (!state) return;
    const lower = (cmd || '').toLowerCase().trim();

    if (state.courseId && await courseExists(state.courseId)) {
      await query(
        `INSERT INTO messages (id, client_id, course_id, type, text) VALUES ($1, $2, $3, 'user', $4)`,
        [Date.now().toString() + Math.random().toString(36).slice(2, 6), state.clientId || SHARED, state.courseId, cmd]
      );
    }

    // Page jump: page 15 / p 15 / skip 15
    const pageMatch = lower.match(/^(?:page|p|skip)\s+(\d+)$/i);
    if (pageMatch && state.courseId) {
      const page = parseInt(pageMatch[1], 10);
      try {
        const { rows } = await query(
          'SELECT position FROM sentences WHERE course_id = $1 AND page >= $2 ORDER BY position ASC LIMIT 1',
          [state.courseId, page]
        );
        if (rows[0]) {
          if (state.timer) clearTimeout(state.timer);
          state.paused = true;
          state.index = rows[0].position;
          await saveProgress(state);
          socket.emit('message', { type: 'system', text: `Jumped to page ${page} (sentence ${state.index + 1})` });
          socket.emit('progress', { courseId: state.courseId, index: state.index });
        } else {
          socket.emit('message', { type: 'system', text: `Page ${page} not found in this course` });
        }
      } catch (err) {
        socket.emit('message', { type: 'system', text: 'Page jump failed: ' + err.message });
      }
      return;
    }

    if (lower === 'present' || lower === 'resume') {
      if (!state.courseId || !(await courseExists(state.courseId))) {
        const { rows } = await query('SELECT id FROM courses ORDER BY created_at DESC LIMIT 1');
        if (rows[0]) state.courseId = rows[0].id;
      }
      if (!state.courseId) {
        socket.emit('message', { type: 'system', text: 'No course to present.' });
        return;
      }
      state.paused = false;
      startStreaming(socket, state);
    } else if (lower === 'pause') {
      state.paused = true;
      if (state.timer) clearTimeout(state.timer);
      await saveProgress(state);
    }
  });

  socket.on('disconnect', async () => {
    const state = sessions.get(socket.id);
    if (state?.timer) clearTimeout(state.timer);
    await saveProgress(state);
    sessions.delete(socket.id);
  });
});

async function courseExists(courseId) {
  const { rows } = await query('SELECT id FROM courses WHERE id = $1', [String(courseId)]);
  return !!rows[0];
}

async function emitCourseList(socket) {
  const { rows: courseList } = await query(`
    SELECT c.id, c.title,
      (SELECT p.current_index FROM progress p WHERE p.course_id = c.id ORDER BY p.updated_at DESC LIMIT 1) AS current_index,
      (SELECT p.updated_at FROM progress p WHERE p.course_id = c.id ORDER BY p.updated_at DESC LIMIT 1) AS updated_at
    FROM courses c
    ORDER BY updated_at DESC NULLS LAST, c.created_at DESC
  `);
  socket.emit('courseList', courseList);
}

async function loadCourse(socket, state, courseId) {
  if (state.timer) clearTimeout(state.timer);
  state.paused = true;
  const id = String(courseId);

  if (!(await courseExists(id))) {
    state.courseId = null;
    console.warn('selectCourse ignored, not in courses:', id);
    socket.emit('missing-course', { courseId: id });
    socket.emit('message', {
      type: 'system',
      text: 'That course is not in the database anymore. The list will refresh.'
    });
    await emitCourseList(socket);
    return;
  }

  state.courseId = id;
  const who = state.clientId || SHARED;

  const { rows: prog } = await query(
    `SELECT current_index FROM progress
     WHERE course_id = $1
     ORDER BY CASE WHEN client_id = $2 THEN 0 ELSE 1 END, updated_at DESC
     LIMIT 1`,
    [id, who]
  );
  state.index = prog[0]?.current_index || 0;
  if (!prog[0]) await saveProgress(state);

  socket.emit('progress', { courseId: id, index: state.index });

  const { rows: msgs } = await query(
    `SELECT type, text, created_at FROM messages
     WHERE course_id = $1
     ORDER BY created_at ASC LIMIT 300`,
    [id]
  );
  socket.emit('history', msgs);
  socket.emit('opened', { courseId: id, index: state.index, count: msgs.length });
}

async function saveProgress(state) {
  if (!state?.courseId) return;
  if (!(await courseExists(state.courseId))) return;
  await query(
    `INSERT INTO progress (client_id, course_id, current_index, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (client_id, course_id) DO UPDATE SET current_index = EXCLUDED.current_index, updated_at = NOW()`,
    [state.clientId || SHARED, String(state.courseId), state.index]
  );
}

async function startStreaming(socket, state) {
  if (state.paused || !state.courseId) {
    socket.emit('message', { type: 'system', text: 'No course loaded or paused.' });
    return;
  }
  if (!(await courseExists(state.courseId))) {
    socket.emit('missing-course', { courseId: String(state.courseId) });
    return;
  }

  const { rows } = await query(
    'SELECT text FROM sentences WHERE course_id = $1 AND position = $2',
    [state.courseId, state.index]
  );
  if (!rows[0]) {
    socket.emit('message', { type: 'end', text: 'End of course.' });
    await query(
      `INSERT INTO messages (id, client_id, course_id, type, text) VALUES ($1, $2, $3, 'end', $4)`,
      [Date.now().toString() + Math.random().toString(36).slice(2, 6), state.clientId || SHARED, state.courseId, 'End of course.']
    );
    await saveProgress(state);
    return;
  }

  const text = rows[0].text;
  socket.emit('message', { type: 'sentence', text });
  await query(
    `INSERT INTO messages (id, client_id, course_id, type, text) VALUES ($1, $2, $3, 'sentence', $4)`,
    [Date.now().toString() + Math.random().toString(36).slice(2, 6), state.clientId || SHARED, state.courseId, text]
  );

  state.index++;
  await saveProgress(state);
  state.timer = setTimeout(() => startStreaming(socket, state), 2500);
}

const PORT = 3000;

(async () => {
  await init();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Minerva server on http://0.0.0.0:${PORT}`);
  });
})().catch(err => {
  console.error('Startup failed', err);
  process.exit(1);
});
