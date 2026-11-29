import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { QUIZ_QUESTIONS, QUIZ_SUBTITLE, QUIZ_TITLE } from './src/data/quizData.ts';
import type { OptionId, ParticipantRecord, QuizSessionState } from './src/types/quiz.ts';
import { buildCsvContent, generateSessionCode } from './src/utils/quizLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'sessions.json');
const DEFAULT_SESSION_CODE = 'CIBER9';

const sessions = new Map<string, QuizSessionState>();

function createEmptySession(code: string): QuizSessionState {
  return {
    code,
    title: QUIZ_TITLE,
    subtitle: QUIZ_SUBTITLE,
    isOpen: true,
    createdAt: new Date().toISOString(),
    revealedQuestionIds: [],
    participants: [],
  };
}

function loadSessionsFromDisk() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as QuizSessionState[];
      if (Array.isArray(parsed)) {
        for (const s of parsed) {
          if (s && typeof s.code === 'string') {
            sessions.set(s.code.toUpperCase(), {
              code: s.code.toUpperCase(),
              title: s.title || QUIZ_TITLE,
              subtitle: s.subtitle || QUIZ_SUBTITLE,
              isOpen: Boolean(s.isOpen),
              createdAt: s.createdAt || new Date().toISOString(),
              revealedQuestionIds: Array.isArray(s.revealedQuestionIds)
                ? s.revealedQuestionIds
                : [],
              participants: Array.isArray(s.participants) ? s.participants : [],
            });
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to load sessions from disk:', err);
  }
  if (!sessions.has(DEFAULT_SESSION_CODE)) {
    sessions.set(DEFAULT_SESSION_CODE, createEmptySession(DEFAULT_SESSION_CODE));
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const list = Array.from(sessions.values());
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Failed to persist sessions:', err);
    }
  }, 150);
}

loadSessionsFromDisk();

interface ClientMeta {
  ws: WebSocket;
  sessionCode: string;
  role: 'teacher' | 'student';
  participantId?: string;
}

const clients = new Set<ClientMeta>();

function broadcastSession(sessionCode: string) {
  const normalized = sessionCode.toUpperCase();
  const session = sessions.get(normalized);
  if (!session) return;

  const teacherPayload = JSON.stringify({
    type: 'session:state',
    session,
  });

  const studentStatusPayload = JSON.stringify({
    type: 'session:status',
    code: session.code,
    isOpen: session.isOpen,
    title: session.title,
    subtitle: session.subtitle,
  });

  for (const client of clients) {
    if (client.sessionCode !== normalized) continue;
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (client.role === 'teacher') {
      client.ws.send(teacherPayload);
    } else {
      client.ws.send(studentStatusPayload);
    }
  }
}

function getOrCreateSession(code?: string): QuizSessionState {
  const normalized = (code || DEFAULT_SESSION_CODE).trim().toUpperCase();
  let session = sessions.get(normalized);
  if (!session && normalized === DEFAULT_SESSION_CODE) {
    session = createEmptySession(DEFAULT_SESSION_CODE);
    sessions.set(DEFAULT_SESSION_CODE, session);
    schedulePersist();
  }
  if (!session) {
    throw new Error('SESSION_NOT_FOUND');
  }
  return session;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, sessions: sessions.size });
  });

  app.get('/api/sessions', (_req, res) => {
    const list = Array.from(sessions.values()).map((s) => ({
      code: s.code,
      isOpen: s.isOpen,
      createdAt: s.createdAt,
      participantCount: s.participants.length,
    }));
    res.json({ sessions: list, defaultCode: DEFAULT_SESSION_CODE });
  });

  app.post('/api/sessions', (_req, res) => {
    let code = generateSessionCode();
    while (sessions.has(code)) {
      code = generateSessionCode();
    }
    const created = createEmptySession(code);
    sessions.set(code, created);
    schedulePersist();
    res.status(201).json({ session: created });
  });

  app.get('/api/sessions/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    res.json({ session });
  });

  app.get('/api/sessions/:code/export.csv', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    const csv = buildCsvContent(session, QUIZ_QUESTIONS);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="resultados-ciberquiz-${session.code}.csv"`
    );
    res.send(csv);
  });

  app.patch('/api/sessions/:code/open', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    session.isOpen = Boolean(req.body?.isOpen);
    schedulePersist();
    broadcastSession(code);
    res.json({ session });
  });

  app.post('/api/sessions/:code/reset', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    session.participants = [];
    session.revealedQuestionIds = [];
    schedulePersist();
    broadcastSession(code);
    res.json({ session });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = request.url || '';
    if (urlPath.startsWith('/ws')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let clientMeta: ClientMeta | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (!msg || typeof msg.type !== 'string') return;

        if (msg.type === 'teacher:subscribe') {
          const code = String(msg.sessionCode || DEFAULT_SESSION_CODE).trim().toUpperCase();
          let session: QuizSessionState;
          try {
            session = getOrCreateSession(code);
          } catch {
            ws.send(JSON.stringify({ type: 'error', message: 'Sessão não encontrada.' }));
            return;
          }
          if (clientMeta) clients.delete(clientMeta);
          clientMeta = { ws, sessionCode: session.code, role: 'teacher' };
          clients.add(clientMeta);
          ws.send(JSON.stringify({ type: 'session:state', session }));
          return;
        }

        if (msg.type === 'student:watch') {
          const code = String(msg.sessionCode || DEFAULT_SESSION_CODE).trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) {
            ws.send(JSON.stringify({ type: 'error', message: 'Código de sessão não encontrado.' }));
            return;
          }
          if (clientMeta) clients.delete(clientMeta);
          clientMeta = { ws, sessionCode: session.code, role: 'student' };
          clients.add(clientMeta);
          ws.send(
            JSON.stringify({
              type: 'session:status',
              code: session.code,
              isOpen: session.isOpen,
              title: session.title,
              subtitle: session.subtitle,
            })
          );
          return;
        }

        if (msg.type === 'student:join') {
          const code = String(msg.sessionCode || DEFAULT_SESSION_CODE).trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) {
            ws.send(JSON.stringify({ type: 'error', message: 'Código de sessão inválido.' }));
            return;
          }
          const name = String(msg.name || '').trim().slice(0, 80);
          const className = String(msg.className || '').trim().slice(0, 20);
          const studentNumber = String(msg.studentNumber || '').trim().slice(0, 20);
          if (name.length < 2) {
            ws.send(JSON.stringify({ type: 'error', message: 'Indica o teu nome para participar.' }));
            return;
          }

          const existingId = typeof msg.participantId === 'string' ? msg.participantId : null;
          let participant = existingId
            ? session.participants.find((p) => p.id === existingId)
            : undefined;

          if (!participant) {
            if (!session.isOpen) {
              ws.send(
                JSON.stringify({
                  type: 'error',
                  message: 'O professor encerrou temporariamente o acesso a este questionário.',
                })
              );
              return;
            }
            participant = {
              id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              name,
              className,
              studentNumber,
              joinedAt: new Date().toISOString(),
              completedAt: null,
              currentQuestionIndex: 0,
              answers: {},
            };
            session.participants.push(participant);
          }

          if (clientMeta) clients.delete(clientMeta);
          clientMeta = {
            ws,
            sessionCode: session.code,
            role: 'student',
            participantId: participant.id,
          };
          clients.add(clientMeta);

          schedulePersist();
          ws.send(JSON.stringify({ type: 'student:joined', participant, sessionCode: session.code }));
          broadcastSession(session.code);
          return;
        }

        if (msg.type === 'student:answer') {
          const code = String(msg.sessionCode || '').trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) return;

          const participantId = String(msg.participantId || '');
          const participant = session.participants.find((p) => p.id === participantId);
          if (!participant) return;

          const questionId = Number(msg.questionId);
          const question = QUIZ_QUESTIONS.find((q) => q.id === questionId);
          if (!question) return;

          const selectedRaw = msg.selectedOptionId;
          const selectedOptionId: OptionId | null =
            selectedRaw === 'a' || selectedRaw === 'b' || selectedRaw === 'c' || selectedRaw === 'd'
              ? selectedRaw
              : null;
          const timedOut = Boolean(msg.timedOut);
          const timeSpentSeconds = Math.max(
            0,
            Math.min(question.timeLimitSeconds, Math.round(Number(msg.timeSpentSeconds) || 0))
          );

          const isCorrect = selectedOptionId === question.correctOptionId;

          participant.answers[questionId] = {
            questionId,
            selectedOptionId,
            isCorrect,
            timedOut,
            timeSpentSeconds,
            answeredAt: new Date().toISOString(),
          };

          const answeredCount = Object.keys(participant.answers).length;
          participant.currentQuestionIndex = Math.min(QUIZ_QUESTIONS.length, answeredCount);

          if (answeredCount >= QUIZ_QUESTIONS.length && !participant.completedAt) {
            participant.completedAt = new Date().toISOString();
          }

          schedulePersist();
          ws.send(JSON.stringify({ type: 'student:answer_ack', participant }));
          broadcastSession(session.code);
          return;
        }

        if (msg.type === 'teacher:toggle_open') {
          const code = String(msg.sessionCode || '').trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) return;
          session.isOpen = Boolean(msg.isOpen);
          schedulePersist();
          broadcastSession(code);
          return;
        }

        if (msg.type === 'teacher:toggle_reveal') {
          const code = String(msg.sessionCode || '').trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) return;
          const qId = Number(msg.questionId);
          if (!Number.isFinite(qId)) return;
          const set = new Set(session.revealedQuestionIds);
          if (set.has(qId)) {
            set.delete(qId);
          } else {
            set.add(qId);
          }
          session.revealedQuestionIds = Array.from(set).sort((a, b) => a - b);
          schedulePersist();
          broadcastSession(code);
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (clientMeta) {
        clients.delete(clientMeta);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CiberQuiz server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
