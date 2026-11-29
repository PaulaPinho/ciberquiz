import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Lock } from 'lucide-react';
import { QUIZ_QUESTIONS, QUIZ_SUBTITLE, QUIZ_TITLE } from '../data/quizData.ts';
import type { OptionId, ParticipantRecord } from '../types/quiz.ts';
import { formatTimer, validateStudentJoinInput } from '../utils/quizLogic.ts';
import { QuestionImageFrame } from './QuestionImageFrame.tsx';

interface StudentQuizFlowProps {
  sessionCode: string;
  connected: boolean;
  sessionOpen: boolean | null;
  participant: ParticipantRecord | null;
  serverError: string | null;
  onJoin: (name: string, className: string, studentNumber: string) => void;
  onSubmitAnswer: (
    questionId: number,
    selectedOptionId: OptionId | null,
    timeSpentSeconds: number,
    timedOut: boolean
  ) => void;
}

export function StudentQuizFlow({
  sessionCode,
  connected,
  sessionOpen,
  participant,
  serverError,
  onJoin,
  onSubmitAnswer,
}: StudentQuizFlowProps) {
  const [name, setName] = useState('');
  const [className, setClassName] = useState('9ºB');
  const [studentNumber, setStudentNumber] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedOption, setSelectedOption] = useState<OptionId | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(120);
  const [submittingQuestionId, setSubmittingQuestionId] = useState<number | null>(null);

  const selectedOptionRef = useRef<OptionId | null>(null);
  selectedOptionRef.current = selectedOption;

  const activeQuestionIndex = participant
    ? Math.min(participant.currentQuestionIndex, QUIZ_QUESTIONS.length)
    : 0;
  const isFinished = Boolean(participant && activeQuestionIndex >= QUIZ_QUESTIONS.length);
  const activeQuestion = !isFinished && participant ? QUIZ_QUESTIONS[activeQuestionIndex] : null;

  const handleSubmitCurrent = useCallback(
    (timedOut: boolean) => {
      if (!activeQuestion || submittingQuestionId === activeQuestion.id) return;
      const choice = selectedOptionRef.current;
      if (!timedOut && !choice) return;

      setSubmittingQuestionId(activeQuestion.id);
      const timeSpent = Math.max(1, activeQuestion.timeLimitSeconds - secondsLeft);
      onSubmitAnswer(
        activeQuestion.id,
        choice,
        timedOut ? activeQuestion.timeLimitSeconds : timeSpent,
        timedOut
      );
    },
    [activeQuestion, secondsLeft, submittingQuestionId, onSubmitAnswer]
  );

  // Reset per-question timer whenever moving to a new question
  useEffect(() => {
    if (!activeQuestion) return;
    setSelectedOption(null);
    setSubmittingQuestionId(null);
    setSecondsLeft(activeQuestion.timeLimitSeconds);
  }, [activeQuestion?.id]);

  // Live 1-second countdown for the active question (2 minutes = 120s)
  useEffect(() => {
    if (!activeQuestion || isFinished) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeQuestion?.id, isFinished]);

  // Auto-submit immediately when timer reaches 0
  useEffect(() => {
    if (!activeQuestion || isFinished) return;
    if (secondsLeft === 0 && submittingQuestionId !== activeQuestion.id) {
      handleSubmitCurrent(true);
    }
  }, [secondsLeft, activeQuestion, isFinished, submittingQuestionId, handleSubmitCurrent]);

  // Keyboard shortcuts for selection (A/B/C/D or 1/2/3/4 and Enter)
  useEffect(() => {
    if (!activeQuestion || isFinished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'a' || key === '1') setSelectedOption('a');
      else if (key === 'b' || key === '2') setSelectedOption('b');
      else if (key === 'c' || key === '3') setSelectedOption('c');
      else if (key === 'd' || key === '4') setSelectedOption('d');
      else if (key === 'enter' && selectedOptionRef.current) {
        handleSubmitCurrent(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeQuestion, isFinished, handleSubmitCurrent]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateStudentJoinInput(name, className);
    if (!check.valid) {
      setFormError(check.error || 'Verifica os dados introduzidos.');
      return;
    }
    setFormError(null);
    onJoin(name.trim(), className.trim(), studentNumber.trim());
  };

  // Screen 1: Student Join Screen
  if (!participant) {
    return (
      <main className="mx-auto max-w-[1040px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Left Rules Panel */}
          <section className="flex flex-col justify-between rounded-xl bg-[#181A1B] p-7 text-white lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-[#5EEAD4]">{QUIZ_SUBTITLE}</p>
              <h1 className="mt-2 text-2xl font-extrabold leading-tight text-white">
                {QUIZ_TITLE}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Desafio de diagnóstico e decisão segura. Lê com atenção cada caso prático e analisa
                a imagem antes de responderes.
              </p>

              <ol className="mt-7 space-y-4">
                <li className="flex items-start gap-3.5">
                  <span className="font-mono text-lg font-bold text-[#5EEAD4]">01</span>
                  <div className="text-sm text-slate-200">
                    <strong className="block text-white">Identificação do aluno ou par</strong>
                    Indica o teu nome (ou os nomes do par), turma e número.
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <span className="font-mono text-lg font-bold text-[#5EEAD4]">02</span>
                  <div className="text-sm text-slate-200">
                    <strong className="block text-white">6 questões · 4 opções cada</strong>
                    Apenas uma das quatro opções (a, b, c ou d) é verdadeira.
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <span className="font-mono text-lg font-bold text-[#5EEAD4]">03</span>
                  <div className="text-sm text-slate-200">
                    <strong className="block text-white">2 minutos por questão</strong>
                    Tens 2 minutos para responder a cada questão (avança automaticamente no fim do tempo).
                  </div>
                </li>
              </ol>
            </div>

            <div className="mt-8 border-t border-white/15 pt-4 text-xs text-slate-400">
              Sessão <span className="font-mono font-semibold text-white">{sessionCode}</span> ·{' '}
              {connected ? 'Ligação em tempo real pronta' : 'A ligar ao servidor...'}
            </div>
          </section>

          {/* Right Join Form */}
          <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-7 lg:col-span-7">
            <div>
              <h2 className="text-xl font-bold text-[#181A1B]">Entrar no questionário</h2>
              <p className="mt-1 text-sm text-slate-600">
                As tuas respostas são enviadas em tempo real ao professor assim que submetes cada
                questão.
              </p>

              {sessionOpen === false && (
                <div className="mt-5 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-semibold">Acesso temporariamente encerrado</p>
                    <p className="mt-0.5 text-xs text-amber-900">
                      O professor fechou a entrada nesta sessão. Aguarda que o acesso seja reaberto.
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleJoinSubmit} className="mt-6 space-y-5" noValidate>
                <div>
                  <label htmlFor="student-name" className="block text-sm font-semibold text-slate-800">
                    Nome completo (ou nomes do par) *
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Ex.: Inês Martins e Diogo Ferreira"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="student-class"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Turma
                    </label>
                    <input
                      id="student-class"
                      type="text"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="Ex.: 9ºB"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="student-number"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Nº de aluno
                    </label>
                    <input
                      id="student-number"
                      type="text"
                      value={studentNumber}
                      onChange={(e) => setStudentNumber(e.target.value)}
                      placeholder="Ex.: 08 / 14"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                    />
                  </div>
                </div>

                {(formError || serverError) && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {formError || serverError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={sessionOpen === false}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Iniciar Questionário (6 Questões)
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </section>
        </div>
      </main>
    );
  }

  // Screen 3: Clean Submission Confirmation (no feedback, no score, no missed questions, no golden rules)
  if (isFinished) {
    return (
      <main className="mx-auto max-w-[680px] px-4 py-14 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-8 text-center sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>

          <h1 className="mt-5 text-2xl font-extrabold text-[#181A1B]">
            Questionário submetido com sucesso
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Obrigado, <strong className="text-slate-900">{participant.name}</strong>. As tuas 6
            respostas foram registadas e enviadas ao professor. Podes aguardar pelas próximas
            instruções na aula.
          </p>

          <div className="mt-6 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <span>{participant.className || '9º Ano'}</span>
            {participant.studentNumber && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Nº {participant.studentNumber}</span>
              </>
            )}
            <span aria-hidden="true"> · </span>
            <span>Sessão {sessionCode}</span>
            <span aria-hidden="true"> · </span>
            <span>6 de 6 questões enviadas</span>
          </div>
        </section>
      </main>
    );
  }

  // Screen 2: Active Timed Question Screen
  if (!activeQuestion) return null;

  const timerPct = Math.max(
    0,
    Math.min(100, (secondsLeft / activeQuestion.timeLimitSeconds) * 100)
  );
  const isUrgent = secondsLeft <= 15;
  const isWarning = secondsLeft <= 30 && !isUrgent;

  return (
    <main className="mx-auto max-w-[1160px] space-y-5 px-4 py-6 sm:px-6">
      {/* Question Progress & 2-Minute Countdown Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {participant.name}
              {participant.className ? ` · ${participant.className}` : ''} · Questão{' '}
              <strong className="font-mono text-slate-900">
                {activeQuestion.id}/{QUIZ_QUESTIONS.length}
              </strong>
            </p>
            <h1 className="mt-0.5 text-base font-bold text-[#181A1B] sm:text-lg">
              #{activeQuestion.id} · {activeQuestion.topic}
            </h1>
          </div>

          <div
            data-testid="question-timer"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 font-mono text-base font-bold tabular-nums ${
              isUrgent
                ? 'border-red-300 bg-red-50 text-red-700'
                : isWarning
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-[#F6F8F9] text-[#181A1B]'
            }`}
          >
            {isUrgent ? <AlertTriangle className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
            <span>{formatTimer(secondsLeft)}</span>
            {isUrgent && <span className="font-sans text-xs font-semibold">Últimos segundos</span>}
          </div>
        </div>

        {/* Visual Countdown Timer Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isUrgent ? 'bg-red-600' : isWarning ? 'bg-amber-500' : 'bg-[#0D9488]'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      </section>

      {/* 2-Column Case Study + Multiple Choice Split */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <QuestionImageFrame
            src={activeQuestion.imageUrl}
            alt={activeQuestion.imageAlt}
            caption="Analisa atentamente a imagem do caso prático. Clica para ampliar."
          />
        </div>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div>
            <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
              {activeQuestion.scenario}
            </p>
            <h2 className="mt-3 text-base font-bold text-[#181A1B] sm:text-lg">
              {activeQuestion.prompt}
            </h2>

            <fieldset className="mt-5 space-y-3">
              <legend className="sr-only">
                Escolhe a única opção verdadeira para a questão {activeQuestion.id}
              </legend>
              {activeQuestion.options.map((opt) => {
                const isSelected = selectedOption === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedOption(opt.id)}
                    className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#0D9488]/8 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-[#F6F8F9]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold uppercase transition-colors ${
                        isSelected
                          ? 'bg-[#0D9488] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt.id}
                    </span>
                    <span className="flex-1 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
                      {opt.text}
                    </span>
                  </button>
                );
              })}
            </fieldset>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">1 opção verdadeira · Teclas A–D e Enter</p>
            <button
              type="button"
              disabled={!selectedOption || submittingQuestionId === activeQuestion.id}
              onClick={() => handleSubmitCurrent(false)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              {activeQuestion.id === QUIZ_QUESTIONS.length
                ? 'Submeter Questionário'
                : 'Confirmar e Avançar'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
