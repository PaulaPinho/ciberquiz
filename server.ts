import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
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
const TEACHER_AUTH_FILE = path.join(DATA_DIR, 'teacher-auth.json');
const DEFAULT_SESSION_CODE = 'CIBER9';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 10;

interface StoredTeacherAuth {
  salt: string;
  hash: string;
  createdAt: string;
}

let claimedTeacherAuth: StoredTeacherAuth | null = null;
const activeTeacherTokens = new Map<string, { expiresAt: number }>();
const loginAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadClaimedTeacherAuth() {
  try {
    if (fs.existsSync(TEACHER_AUTH_FILE)) {
      const raw = fs.readFileSync(TEACHER_AUTH_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoredTeacherAuth>;
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        claimedTeacherAuth = {
          salt: parsed.salt,
          hash: parsed.hash,
          createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
        };
      }
    }
  } catch (err) {
    console.error('Failed to load teacher auth hash:', err);
  }
}

function persistClaimedTeacherAuth(auth: StoredTeacherAuth) {
  ensureDataDir();
  const tmp = `${TEACHER_AUTH_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(auth, null, 2), 'utf-8');
  fs.renameSync(tmp, TEACHER_AUTH_FILE);
}

function getEnvTeacherPin(): string {
  return (process.env.TEACHER_PIN || '').trim();
}

function getTeacherAuthSource(): 'env' | 'claimed' | 'none' {
  if (getEnvTeacherPin().length > 0) return 'env';
  if (claimedTeacherAuth) return 'claimed';
  return 'none';
}

function isTeacherPinConfigured(): boolean {
  return getTeacherAuthSource() !== 'none';
}

function hashPinWithScrypt(pin: string, saltHex: string): string {
  return crypto.scryptSync(pin, saltHex, 64).toString('hex');
}

function timingSafeStringMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyTeacherPin(candidatePin: string): boolean {
  const trimmed = candidatePin.trim();
  if (!trimmed) return false;

  const envPin = getEnvTeacherPin();
  if (envPin.length > 0) {
    return timingSafeStringMatch(trimmed, envPin);
  }

  if (!claimedTeacherAuth) return false;
  try {
    const derived = crypto.scryptSync(trimmed, claimedTeacherAuth.salt, 64);
    const expected = Buffer.from(claimedTeacherAuth.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function issueTeacherToken(): string {
  const now = Date.now();
  for (const [tok, meta] of activeTeacherTokens.entries()) {
    if (meta.expiresAt <= now) {
      activeTeacherTokens.delete(tok);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeTeacherTokens.set(token, { expiresAt: now + TOKEN_TTL_MS });
  return token;
}

function isValidTeacherToken(token: string | null | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const meta = activeTeacherTokens.get(token);
  if (!meta) return false;
  if (meta.expiresAt <= Date.now()) {
    activeTeacherTokens.delete(token);
    return false;
  }
  return true;
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match ? match[1].trim() : null;
}

function requireTeacherAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!isValidTeacherToken(token)) {
    res.status(401).json({ error: 'Autenticação de professor obrigatória.' });
    return;
  }
  next();
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = loginAttemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordFailedLogin(ip: string) {
  const now = Date.now();
  const entry = loginAttemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttemptsByIp.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogins(ip: string) {
  loginAttemptsByIp.delete(ip);
}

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
      ensureDataDir();
      const list = Array.from(sessions.values());
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Failed to persist sessions:', err);
    }
  }, 150);
}

loadClaimedTeacherAuth();
loadSessionsFromDisk();

interface ClientMeta {
  ws: WebSocket;
  sessionCode: string;
  role: 'teacher' | 'student';
  teacherToken?: string;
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
    if (client.role === 'teacher' && isValidTeacherToken(client.teacherToken)) {
      client.ws.send(teacherPayload);
    } else if (client.role === 'student') {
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

  // Teacher PIN Authentication Routes
  app.get('/api/teacher/auth/status', (_req, res) => {
    const source = getTeacherAuthSource();
    res.json({
      configured: source !== 'none',
      source,
    });
  });

  app.post('/api/teacher/auth/setup', (req, res) => {
    if (isTeacherPinConfigured()) {
      res.status(409).json({
        error: 'O PIN de professora já está configurado. Inicia sessão com o PIN existente.',
      });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4 || pin.length > 64) {
      res.status(400).json({
        error: 'Define um PIN com pelo menos 4 caracteres (máximo 64).',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPinWithScrypt(pin, salt);
    const record: StoredTeacherAuth = {
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };
    claimedTeacherAuth = record;
    persistClaimedTeacherAuth(record);

    const token = issueTeacherToken();
    res.status(201).json({ token, source: 'claimed' });
  });

  app.post('/api/teacher/auth/login', (req, res) => {
    if (!isTeacherPinConfigured()) {
      res.status(409).json({
        error: 'Ainda não existe nenhum PIN definido. Configura o PIN primeiro.',
      });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Demasiadas tentativas falhadas. Tenta novamente dentro de ${rate.retryAfterSeconds}s.`,
      });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    if (!verifyTeacherPin(pin)) {
      recordFailedLogin(ip);
      res.status(401).json({ error: 'PIN incorreto. Verifica e tenta novamente.' });
      return;
    }

    clearFailedLogins(ip);
    const token = issueTeacherToken();
    res.json({ token, source: getTeacherAuthSource() });
  });

  app.post('/api/teacher/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      activeTeacherTokens.delete(token);
      for (const client of clients) {
        if (client.role === 'teacher' && client.teacherToken === token) {
          client.ws.close(1000, 'Logged out');
          clients.delete(client);
        }
      }
    }
    res.json({ ok: true });
  });

  // Protected Teacher Session Routes
  app.get('/api/sessions', requireTeacherAuth, (_req, res) => {
    const list = Array.from(sessions.values()).map((s) => ({
      code: s.code,
      isOpen: s.isOpen,
      createdAt: s.createdAt,
      participantCount: s.participants.length,
    }));
    res.json({ sessions: list, defaultCode: DEFAULT_SESSION_CODE });
  });

  app.post('/api/sessions', requireTeacherAuth, (_req, res) => {
    let code = generateSessionCode();
    while (sessions.has(code)) {
      code = generateSessionCode();
    }
    const created = createEmptySession(code);
    sessions.set(code, created);
    schedulePersist();
    res.status(201).json({ session: created });
  });

  app.get('/api/sessions/:code', requireTeacherAuth, (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const session = sessions.get(code);
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada.' });
      return;
    }
    res.json({ session });
  });

  app.get('/api/sessions/:code/export.csv', requireTeacherAuth, (req, res) => {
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

  app.patch('/api/sessions/:code/open', requireTeacherAuth, (req, res) => {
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

  app.post('/api/sessions/:code/reset', requireTeacherAuth, (req, res) => {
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
          const token = typeof msg.token === 'string' ? msg.token : '';
          if (!isValidTeacherToken(token)) {
            ws.send(
              JSON.stringify({
                type: 'auth_error',
                message: 'Sessão de professora inválida ou expirada. Introduz o PIN novamente.',
              })
            );
            return;
          }

          const code = String(msg.sessionCode || DEFAULT_SESSION_CODE).trim().toUpperCase();
          let session: QuizSessionState;
          try {
            session = getOrCreateSession(code);
          } catch {
            ws.send(JSON.stringify({ type: 'error', message: 'Sessão não encontrada.' }));
            return;
          }
          if (clientMeta) clients.delete(clientMeta);
          clientMeta = {
            ws,
            sessionCode: session.code,
            role: 'teacher',
            teacherToken: token,
          };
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
          const token = typeof msg.token === 'string' ? msg.token : clientMeta?.teacherToken;
          if (!isValidTeacherToken(token)) {
            ws.send(
              JSON.stringify({
                type: 'auth_error',
                message: 'Sessão de professora não autenticada.',
              })
            );
            return;
          }
          const code = String(msg.sessionCode || '').trim().toUpperCase();
          const session = sessions.get(code);
          if (!session) return;
          session.isOpen = Boolean(msg.isOpen);
          schedulePersist();
          broadcastSession(code);
          return;
        }

        if (msg.type === 'teacher:toggle_reveal') {
          const token = typeof msg.token === 'string' ? msg.token : clientMeta?.teacherToken;
          if (!isValidTeacherToken(token)) {
            ws.send(
              JSON.stringify({
                type: 'auth_error',
                message: 'Sessão de professora não autenticada.',
              })
            );
            return;
          }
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
