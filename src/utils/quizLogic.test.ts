import test from 'node:test';
import assert from 'node:assert/strict';
import { QUIZ_QUESTIONS } from '../data/quizData.ts';
import {
  buildCsvContent,
  buildExportRows,
  buildShareableJoinUrl,
  calculateStudentScore,
  computeQuestionAnalytics,
  formatTimer,
  validateStudentJoinInput,
} from './quizLogic.ts';
import type { ParticipantRecord, QuizSessionState } from '../types/quiz.ts';

test('quiz dataset has exactly 6 questions, each with 4 options, 120s limit, and 1 valid correct option', () => {
  assert.equal(QUIZ_QUESTIONS.length, 6);
  for (const q of QUIZ_QUESTIONS) {
    assert.equal(q.timeLimitSeconds, 120);
    assert.equal(q.options.length, 4);
    const optionIds = q.options.map((o) => o.id);
    assert.deepEqual(optionIds, ['a', 'b', 'c', 'd']);
    assert.ok(optionIds.includes(q.correctOptionId));
  }
  assert.deepEqual(
    QUIZ_QUESTIONS.map((q) => q.correctOptionId),
    ['b', 'c', 'd', 'a', 'b', 'c']
  );
});

test('formatTimer formats seconds accurately and clamps negative values', () => {
  assert.equal(formatTimer(120), '02:00');
  assert.equal(formatTimer(65), '01:05');
  assert.equal(formatTimer(9), '00:09');
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(-12), '00:00');
});

test('validateStudentJoinInput rejects empty names and accepts valid input', () => {
  assert.equal(validateStudentJoinInput('', '9ºB').valid, false);
  assert.equal(validateStudentJoinInput('A', '9ºB').valid, false);
  assert.equal(validateStudentJoinInput('Ana & Diogo', '9ºB').valid, true);
});

test('calculateStudentScore and computeQuestionAnalytics tally live answers accurately', () => {
  const p1: ParticipantRecord = {
    id: 'p1',
    name: 'Inês & Rui',
    className: '9ºB',
    studentNumber: '04 / 15',
    joinedAt: '2026-11-28T10:00:00.000Z',
    completedAt: '2026-11-28T10:06:00.000Z',
    currentQuestionIndex: 6,
    answers: {
      1: { questionId: 1, selectedOptionId: 'b', isCorrect: true, timedOut: false, timeSpentSeconds: 32, answeredAt: '2026-11-28T10:00:32.000Z' },
      2: { questionId: 2, selectedOptionId: 'a', isCorrect: false, timedOut: false, timeSpentSeconds: 48, answeredAt: '2026-11-28T10:01:20.000Z' },
      3: { questionId: 3, selectedOptionId: 'd', isCorrect: true, timedOut: false, timeSpentSeconds: 40, answeredAt: '2026-11-28T10:02:00.000Z' },
    },
  };

  const p2: ParticipantRecord = {
    id: 'p2',
    name: 'Tiago Silva',
    className: '9ºB',
    studentNumber: '21',
    joinedAt: '2026-11-28T10:01:00.000Z',
    completedAt: null,
    currentQuestionIndex: 1,
    answers: {
      1: { questionId: 1, selectedOptionId: null, isCorrect: false, timedOut: true, timeSpentSeconds: 120, answeredAt: '2026-11-28T10:03:00.000Z' },
    },
  };

  const score = calculateStudentScore(p1, QUIZ_QUESTIONS);
  assert.equal(score.correctCount, 2);
  assert.equal(score.answeredCount, 3);
  assert.equal(score.totalQuestions, 6);
  assert.equal(score.percentage, 33);
  assert.equal(score.totalTimeSeconds, 120);

  const q1Stats = computeQuestionAnalytics([p1, p2], QUIZ_QUESTIONS[0]);
  assert.equal(q1Stats.totalAnswered, 2);
  assert.equal(q1Stats.correctCount, 1);
  assert.equal(q1Stats.accuracyPct, 50);
  assert.equal(q1Stats.distribution.b, 1);
  assert.equal(q1Stats.distribution.timeout, 1);
});

test('buildShareableJoinUrl returns clean root URL for default CIBER9 and ?join=CODE for custom sessions', () => {
  assert.equal(
    buildShareableJoinUrl('https://escola.example.com/', 'ciber9'),
    'https://escola.example.com/'
  );
  assert.equal(
    buildShareableJoinUrl('https://escola.example.com/', 'turma9a'),
    'https://escola.example.com/?join=TURMA9A'
  );
});

test('buildExportRows and buildCsvContent format UTF-8 Excel-ready CSV with proper quote escaping', () => {
  const session: QuizSessionState = {
    code: 'CIBER9',
    title: 'Teste',
    subtitle: '9º Ano',
    isOpen: true,
    createdAt: '2026-11-28T10:00:00.000Z',
    revealedQuestionIds: [],
    participants: [
      {
        id: 'p1',
        name: 'Maria "Mimi" Costa',
        className: '9ºA',
        studentNumber: '07',
        joinedAt: '2026-11-28T10:00:00.000Z',
        completedAt: '2026-11-28T10:05:00.000Z',
        currentQuestionIndex: 6,
        answers: {
          1: { questionId: 1, selectedOptionId: 'b', isCorrect: true, timedOut: false, timeSpentSeconds: 25, answeredAt: '2026-11-28T10:00:25.000Z' },
        },
      },
    ],
  };

  const rows = buildExportRows(session, QUIZ_QUESTIONS);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, 14);
  assert.equal(rows[1][0], 'Maria "Mimi" Costa');
  assert.equal(rows[1][4], '1/6');
  assert.equal(rows[1][7], 'B (Correta)');

  const csv = buildCsvContent(session, QUIZ_QUESTIONS);
  assert.ok(csv.startsWith('\uFEFF"Nome / Par";"Turma"'));
  assert.ok(csv.includes('"Maria ""Mimi"" Costa"'));
});
