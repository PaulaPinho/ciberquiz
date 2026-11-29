import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Plus,
  QrCode,
  RotateCcw,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { GOLDEN_RULES, QUIZ_QUESTIONS } from '../data/quizData.ts';
import type { OptionId, QuizSessionState } from '../types/quiz.ts';
import {
  buildCsvContent,
  buildShareableJoinUrl,
  calculateStudentScore,
  computeQuestionAnalytics,
  formatTimer,
} from '../utils/quizLogic.ts';
import { ConfirmModal } from './ConfirmModal.tsx';
import { QuestionImageFrame } from './QuestionImageFrame.tsx';
import type { TeacherTab } from './TopBar.tsx';

interface TeacherDashboardProps {
  session: QuizSessionState | null;
  connected: boolean;
  error: string | null;
  activeTab: TeacherTab;
  onToggleOpen: (isOpen: boolean) => Promise<void>;
  onToggleReveal: (questionId: number) => void;
  onCreateNewSession: () => Promise<QuizSessionState>;
  onResetSession: () => Promise<void>;
  onOpenShareModal: () => void;
  onEnterStudentPreview: () => void;
}

const OPTION_LETTERS: OptionId[] = ['a', 'b', 'c', 'd'];

export function TeacherDashboard({
  session,
  connected,
  error,
  activeTab,
  onToggleOpen,
  onToggleReveal,
  onCreateNewSession,
  onResetSession,
  onOpenShareModal,
  onEnterStudentPreview,
}: TeacherDashboardProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportedCsv, setExportedCsv] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [selectedSlide, setSelectedSlide] = useState<number>(1);

  const joinUrl = useMemo(() => {
    if (!session) return '';
    return buildShareableJoinUrl(window.location.origin, session.code);
  }, [session]);

  const analyticsByQuestion = useMemo(() => {
    if (!session) return [];
    return QUIZ_QUESTIONS.map((q) => ({
      question: q,
      stats: computeQuestionAnalytics(session.participants, q),
    }));
  }, [session]);

  const summary = useMemo(() => {
    if (!session) {
      return { total: 0, completed: 0, avgAccuracy: 0 };
    }
    const total = session.participants.length;
    const completed = session.participants.filter((p) => Boolean(p.completedAt)).length;
    let totalAnswers = 0;
    let totalCorrect = 0;
    for (const p of session.participants) {
      const s = calculateStudentScore(p, QUIZ_QUESTIONS);
      totalAnswers += s.answeredCount;
      totalCorrect += s.correctCount;
    }
    const avgAccuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;
    return { total, completed, avgAccuracy };
  }, [session]);

  const handleCopyLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onOpenShareModal();
    }
  };

  const handleDownloadCsv = () => {
    if (!session) return;
    const csv = buildCsvContent(session, QUIZ_QUESTIONS);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultados-ciberquiz-${session.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedCsv(true);
    setTimeout(() => setExportedCsv(false), 2500);
  };

  const handleConfirmReset = async () => {
    setResetBusy(true);
    try {
      await onResetSession();
    } finally {
      setResetBusy(false);
      setConfirmResetOpen(false);
    }
  };

  const handleCreateSession = async () => {
    setCreatingSession(true);
    try {
      await onCreateNewSession();
    } finally {
      setCreatingSession(false);
    }
  };

  if (!session) {
    return (
      <main className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            {error || 'A carregar a sessão em tempo real...'}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6">
      {/* Hero Control Strip */}
      <section className="rounded-xl bg-[#181A1B] p-6 text-white sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5EEAD4]">
              <span>9º Ano · TIC</span>
              <span aria-hidden="true">·</span>
              <span>6 Questões · 2 min por questão</span>
              <span aria-hidden="true">·</span>
              <span>{connected ? 'Tempo real ligado' : 'A restabelecer ligação...'}</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {session.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Acesso livre sem início de sessão: partilha o link abaixo com a turma para os alunos
              responderem em simultâneo, acompanha os resultados em tempo real e exporta tudo em CSV
              no final.
            </p>
          </div>

          {/* Shareable Link & Access Controls */}
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                Sessão{' '}
                <strong className="font-mono text-sm tracking-wider text-white">
                  {session.code}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onToggleOpen(!session.isOpen)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  session.isOpen
                    ? 'bg-[#13B8B2] text-[#0F172A] hover:bg-[#2DD4BF]'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {session.isOpen ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Acesso aberto
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Acesso encerrado
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Link de partilha para alunos"
                value={joinUrl}
                className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Copiado' : 'Copiar'}
              </button>
              <button
                type="button"
                onClick={onOpenShareModal}
                aria-label="Mostrar código QR da sessão"
                className="inline-flex shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
              >
                <QrCode className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCreateSession}
                  disabled={creatingSession}
                  className="inline-flex items-center gap-1 text-slate-300 transition-colors hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova sessão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  disabled={session.participants.length === 0}
                  className="inline-flex items-center gap-1 text-slate-300 transition-colors hover:text-white disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar respostas
                </button>
              </div>
              <button
                type="button"
                onClick={onEnterStudentPreview}
                className="font-medium text-[#5EEAD4] hover:underline"
              >
                Testar como aluno
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Row */}
      <section aria-label="Resumo em tempo real" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Participantes na sessão</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#181A1B] tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">Alunos ou pares registados</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Questionários concluídos</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#181A1B] tabular-nums">
            {summary.completed}
            <span className="text-base font-medium text-slate-400"> / {summary.total}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">6 de 6 questões submetidas</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Taxa média de acerto</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#0D9488] tabular-nums">
            {summary.avgAccuracy}%
          </p>
          <p className="mt-1 text-xs text-slate-500">Atualizado automaticamente</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Temporizador configurado</p>
          <p className="mt-2 font-mono text-3xl font-bold text-[#181A1B] tabular-nums">02:00</p>
          <p className="mt-1 text-xs text-slate-500">Por questão · 1 opção correta</p>
        </div>
      </section>

      {/* Tab Content */}
      {activeTab === 'live' && (
        <div className="space-y-8">
          {/* Per-question live distribution */}
          <section aria-labelledby="live-questions-heading" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="live-questions-heading" className="text-lg font-bold text-[#181A1B]">
                  Distribuição de respostas por questão
                </h2>
                <p className="text-sm text-slate-600">
                  Acompanha em tempo real qual opção os alunos estão a escolher em cada caso prático.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={session.participants.length === 0}
                className="inline-flex items-center gap-2 self-start rounded-lg bg-[#181A1B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto whitespace-nowrap"
              >
                {exportedCsv ? <Check className="h-4 w-4 text-[#5EEAD4]" /> : <Download className="h-4 w-4" />}
                {exportedCsv ? 'CSV transferido' : 'Exportar resultados (.csv)'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {analyticsByQuestion.map(({ question, stats }) => {
                const isRevealed = session.revealedQuestionIds.includes(question.id);
                return (
                  <article
                    key={question.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs font-medium text-slate-500">
                          Questão {question.id} · {stats.totalAnswered}{' '}
                          {stats.totalAnswered === 1 ? 'resposta' : 'respostas'}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleReveal(question.id)}
                          aria-label={
                            isRevealed
                              ? `Ocultar solução da questão ${question.id}`
                              : `Revelar solução da questão ${question.id}`
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:underline whitespace-nowrap"
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Ocultar
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Solução
                            </>
                          )}
                        </button>
                      </div>

                      <h3 className="mt-1.5 text-sm font-bold leading-snug text-[#181A1B]">
                        {question.topic}
                      </h3>

                      <div className="mt-4 space-y-2.5">
                        {OPTION_LETTERS.map((letter) => {
                          const count = stats.distribution[letter];
                          const pct =
                            stats.totalAnswered > 0
                              ? Math.round((count / stats.totalAnswered) * 100)
                              : 0;
                          const isCorrectOption = letter === question.correctOptionId;

                          return (
                            <div key={letter} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span
                                  className={`font-semibold ${
                                    isRevealed && isCorrectOption
                                      ? 'text-emerald-700'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  Opção {letter.toUpperCase()}
                                  {isRevealed && isCorrectOption ? ' · Correta' : ''}
                                </span>
                                <span className="font-mono text-slate-600 tabular-nums">
                                  {count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isRevealed && isCorrectOption
                                      ? 'bg-emerald-600'
                                      : 'bg-[#0D9488]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}

                        {stats.distribution.timeout > 0 && (
                          <div className="flex items-center justify-between pt-1 text-xs text-amber-700">
                            <span>Tempo esgotado (sem resposta)</span>
                            <span className="font-mono font-semibold tabular-nums">
                              {stats.distribution.timeout}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span>
                        Acertos:{' '}
                        <strong className="font-mono text-slate-800 tabular-nums">
                          {stats.accuracyPct}%
                        </strong>
                      </span>
                      <span>
                        Tempo médio:{' '}
                        <strong className="font-mono text-slate-800 tabular-nums">
                          {stats.avgTimeSeconds}s
                        </strong>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Real-time Student Response Matrix */}
          <section
            aria-labelledby="student-matrix-heading"
            className="rounded-xl border border-slate-200 bg-white"
          >
            <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="student-matrix-heading" className="text-lg font-bold text-[#181A1B]">
                  Respostas dos alunos em tempo real
                </h2>
                <p className="text-sm text-slate-600">
                  Cada linha atualiza automaticamente assim que um aluno ou par entra e submete cada
                  questão.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={session.participants.length === 0}
                className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto whitespace-nowrap"
              >
                {exportedCsv ? <Check className="h-4 w-4 text-emerald-600" /> : <Download className="h-4 w-4" />}
                {exportedCsv ? 'CSV transferido' : 'Exportar CSV'}
              </button>
            </div>

            {session.participants.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <Users className="h-9 w-9 text-slate-300" />
                <p className="mt-3 text-base font-semibold text-slate-800">
                  A aguardar entrada dos alunos
                </p>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  Partilha o link da sessão <span className="font-mono font-semibold">{session.code}</span>{' '}
                  com a turma ou clica em <strong>Testar como aluno</strong> para experimentar o
                  fluxo cronometrado em tempo real.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E]"
                  >
                    Mostrar QR e Link
                  </button>
                  <button
                    type="button"
                    onClick={onEnterStudentPreview}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Abrir Modo Aluno
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F6F8F9] text-xs font-semibold text-slate-600">
                      <th className="px-5 py-3">Aluno / Par</th>
                      <th className="px-3 py-3">Turma · Nº</th>
                      {QUIZ_QUESTIONS.map((q) => (
                        <th key={q.id} className="px-2.5 py-3 text-center font-mono">
                          Q{q.id}
                        </th>
                      ))}
                      <th className="px-4 py-3 text-right">Pontuação</th>
                      <th className="px-5 py-3 text-right">Estado / Tempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {session.participants.map((p) => {
                      const score = calculateStudentScore(p, QUIZ_QUESTIONS);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{p.name}</p>
                          </td>
                          <td className="px-3 py-3.5 text-xs text-slate-600">
                            {p.className || '—'}
                            {p.studentNumber ? ` · Nº ${p.studentNumber}` : ''}
                          </td>
                          {QUIZ_QUESTIONS.map((q) => {
                            const ans = p.answers[q.id];
                            if (!ans) {
                              return (
                                <td
                                  key={q.id}
                                  className="px-2.5 py-3.5 text-center font-mono text-xs text-slate-300"
                                >
                                  —
                                </td>
                              );
                            }
                            if (ans.timedOut && !ans.selectedOptionId) {
                              return (
                                <td key={q.id} className="px-2.5 py-3.5 text-center">
                                  <span
                                    title="Tempo esgotado"
                                    className="inline-flex items-center justify-center gap-1 text-xs font-medium text-amber-700"
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                    0s
                                  </span>
                                </td>
                              );
                            }
                            return (
                              <td key={q.id} className="px-2.5 py-3.5 text-center">
                                <span
                                  className={`inline-flex items-center justify-center gap-1 font-mono text-xs font-bold uppercase ${
                                    ans.isCorrect ? 'text-emerald-700' : 'text-red-700'
                                  }`}
                                >
                                  {ans.isCorrect ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" />
                                  )}
                                  {ans.selectedOptionId}
                                </span>
                              </td>
                            );
                          })}
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                            {score.correctCount}/{score.totalQuestions}{' '}
                            <span className="text-xs font-medium text-slate-500">
                              ({score.percentage}%)
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right text-xs text-slate-600 tabular-nums">
                            {p.completedAt ? (
                              <span className="font-medium text-emerald-700">
                                Concluído · {formatTimer(score.totalTimeSeconds)}
                              </span>
                            ) : (
                              <span className="font-medium text-[#0D9488]">
                                A responder Q{Math.min(p.currentQuestionIndex + 1, 6)}/6
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'questions' && (
        <section aria-labelledby="questions-review-heading" className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="questions-review-heading" className="text-lg font-bold text-[#181A1B]">
                Projeção e Revisão das 6 Questões
              </h2>
              <p className="text-sm text-slate-600">
                Usa esta vista no projetor para discutir cada caso prático e revelar a solução com a
                turma.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
              {QUIZ_QUESTIONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedSlide(q.id)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedSlide === q.id
                      ? 'bg-white text-[#181A1B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  #{q.id}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedSlide(7)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedSlide === 7
                    ? 'bg-white text-[#181A1B] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Regras de Ouro
              </button>
            </div>
          </div>

          {selectedSlide <= 6 ? (
            (() => {
              const q = QUIZ_QUESTIONS[selectedSlide - 1];
              const isRevealed = session.revealedQuestionIds.includes(q.id);
              const stats = computeQuestionAnalytics(session.participants, q);

              return (
                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <QuestionImageFrame
                      src={q.imageUrl}
                      alt={q.imageAlt}
                      caption={`Caso Prático #${q.id} · Tempo limite: 02:00`}
                    />
                  </div>
                  <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          Questão {q.id} de 6 · {stats.totalAnswered} resposta(s) recebida(s)
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleReveal(q.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E]"
                        >
                          {isRevealed ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Ocultar solução
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Revelar solução
                            </>
                          )}
                        </button>
                      </div>

                      <h3 className="mt-3 text-xl font-bold text-[#181A1B]">{q.topic}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700">{q.scenario}</p>
                      <p className="mt-2 text-base font-semibold text-[#181A1B]">{q.prompt}</p>

                      <div className="mt-5 space-y-3">
                        {q.options.map((opt) => {
                          const isCorrect = opt.id === q.correctOptionId;
                          const highlight = isRevealed && isCorrect;
                          return (
                            <div
                              key={opt.id}
                              className={`flex items-start gap-3 rounded-lg border p-3.5 text-sm transition-colors ${
                                highlight
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                                  : 'border-slate-200 bg-[#F6F8F9] text-slate-800'
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold uppercase ${
                                  highlight
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#181A1B] text-white'
                                }`}
                              >
                                {opt.id}
                              </span>
                              <div className="flex-1 leading-relaxed">
                                {opt.text}
                                {highlight && (
                                  <span className="mt-1 block text-xs font-semibold text-emerald-800">
                                    Resposta verdadeira
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {isRevealed && (
                      <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
                        <p className="font-semibold">Síntese pedagógica</p>
                        <p className="mt-1 leading-relaxed">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="rounded-xl bg-[#181A1B] p-8 text-white">
              <p className="text-xs font-medium text-[#5EEAD4]">
                Ideias-Chave · Encerramento da Aula
              </p>
              <h3 className="mt-2 text-2xl font-extrabold">As Regras de Ouro da Nossa Segurança</h3>
              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
                {GOLDEN_RULES.map((rule) => (
                  <div
                    key={rule.index}
                    className="rounded-xl border border-white/15 bg-[#0D9488]/20 p-6"
                  >
                    <p className="font-mono text-3xl font-bold text-[#5EEAD4]">{rule.index}</p>
                    <h4 className="mt-3 text-base font-bold text-white">{rule.title}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-slate-200">{rule.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        open={confirmResetOpen}
        title="Limpar todas as respostas desta sessão?"
        description={`Vais remover as ${session.participants.length} resposta(s) registadas na sessão ${session.code}. Exporta primeiro o ficheiro CSV se quiseres guardar estes resultados.`}
        confirmLabel="Sim, limpar respostas"
        destructive
        busy={resetBusy}
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </main>
  );
}
