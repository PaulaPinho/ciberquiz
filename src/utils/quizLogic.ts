import type { OptionId, ParticipantRecord, QuizQuestion, QuizSessionState } from '../types/quiz.ts';

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface StudentScoreSummary {
  correctCount: number;
  answeredCount: number;
  totalQuestions: number;
  percentage: number;
  totalTimeSeconds: number;
}

export function calculateStudentScore(
  participant: Pick<ParticipantRecord, 'answers'>,
  questions: QuizQuestion[]
): StudentScoreSummary {
  const totalQuestions = questions.length;
  let correctCount = 0;
  let answeredCount = 0;
  let totalTimeSeconds = 0;

  for (const q of questions) {
    const ans = participant.answers[q.id];
    if (ans) {
      answeredCount += 1;
      totalTimeSeconds += Math.max(0, Math.round(ans.timeSpentSeconds));
      if (ans.isCorrect) {
        correctCount += 1;
      }
    }
  }

  const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  return {
    correctCount,
    answeredCount,
    totalQuestions,
    percentage,
    totalTimeSeconds,
  };
}

export interface QuestionAnalytics {
  questionId: number;
  totalAnswered: number;
  correctCount: number;
  accuracyPct: number;
  avgTimeSeconds: number;
  distribution: Record<OptionId | 'timeout', number>;
}

export function computeQuestionAnalytics(
  participants: ParticipantRecord[],
  question: QuizQuestion
): QuestionAnalytics {
  const distribution: Record<OptionId | 'timeout', number> = {
    a: 0,
    b: 0,
    c: 0,
    d: 0,
    timeout: 0,
  };

  let totalAnswered = 0;
  let correctCount = 0;
  let totalTime = 0;

  for (const p of participants) {
    const ans = p.answers[question.id];
    if (!ans) continue;
    totalAnswered += 1;
    totalTime += Math.max(0, ans.timeSpentSeconds);
    if (ans.isCorrect) {
      correctCount += 1;
    }
    if (ans.selectedOptionId && ['a', 'b', 'c', 'd'].includes(ans.selectedOptionId)) {
      distribution[ans.selectedOptionId] += 1;
    } else {
      distribution.timeout += 1;
    }
  }

  return {
    questionId: question.id,
    totalAnswered,
    correctCount,
    accuracyPct: totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0,
    avgTimeSeconds: totalAnswered > 0 ? Math.round(totalTime / totalAnswered) : 0,
    distribution,
  };
}

export function validateStudentJoinInput(
  name: string,
  className: string
): { valid: boolean; error?: string } {
  const trimmedName = name.trim();
  const trimmedClass = className.trim();
  if (trimmedName.length < 2) {
    return { valid: false, error: 'Indica o teu nome (ou nomes do par) para entrar.' };
  }
  if (trimmedName.length > 80) {
    return { valid: false, error: 'O nome não pode ultrapassar 80 caracteres.' };
  }
  if (trimmedClass.length > 20) {
    return { valid: false, error: 'A turma não pode ultrapassar 20 caracteres.' };
  }
  return { valid: true };
}

export function buildShareableJoinUrl(origin: string, sessionCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const normalized = sessionCode.trim().toUpperCase();
  if (!normalized || normalized === 'CIBER9') {
    return `${cleanOrigin}/`;
  }
  return `${cleanOrigin}/?join=${encodeURIComponent(normalized)}`;
}

export function generateSessionCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export function buildExportRows(
  session: QuizSessionState,
  questions: QuizQuestion[]
): string[][] {
  const header = [
    'Nome / Par',
    'Turma',
    'Nº',
    'Estado',
    'Pontuação',
    'Percentagem',
    'Tempo Total (s)',
    ...questions.map((q) => `Q${q.id} (Correta: ${q.correctOptionId.toUpperCase()})`),
    'Hora de Conclusão',
  ];

  const rows = session.participants.map((p) => {
    const score = calculateStudentScore(p, questions);
    const statusLabel = p.completedAt
      ? 'Concluído'
      : `Na questão ${Math.min(p.currentQuestionIndex + 1, questions.length)}/${questions.length}`;
    const qCells = questions.map((q) => {
      const ans = p.answers[q.id];
      if (!ans) return '—';
      if (ans.timedOut && !ans.selectedOptionId) return 'Tempo esgotado';
      const letter = ans.selectedOptionId ? ans.selectedOptionId.toUpperCase() : '—';
      return `${letter} (${ans.isCorrect ? 'Correta' : 'Incorreta'})`;
    });

    return [
      p.name,
      p.className || '—',
      p.studentNumber || '—',
      statusLabel,
      `${score.correctCount}/${score.totalQuestions}`,
      `${score.percentage}%`,
      String(score.totalTimeSeconds),
      ...qCells,
      p.completedAt ? new Date(p.completedAt).toLocaleString('pt-PT') : 'Em curso',
    ];
  });

  return [header, ...rows];
}

export function buildCsvContent(
  session: QuizSessionState,
  questions: QuizQuestion[]
): string {
  const rows = buildExportRows(session, questions);
  const body = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');
  return `\uFEFF${body}`;
}
