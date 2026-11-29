import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';

interface TeacherAuthGateProps {
  onAuthenticated: (token: string) => void;
  externalError?: string | null;
}

interface AuthStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'none';
}

export function TeacherAuthGate({ onAuthenticated, externalError }: TeacherAuthGateProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState<boolean>(true);
  const [source, setSource] = useState<'env' | 'claimed' | 'none'>('none');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/teacher/auth/status');
        if (!res.ok) throw new Error('Não foi possível verificar o estado de acesso.');
        const data = (await res.json()) as AuthStatusResponse;
        if (!active) return;
        setConfigured(Boolean(data.configured));
        setSource(data.source || 'none');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Erro ao ligar ao servidor.');
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = pin.trim();
    if (!configured) {
      if (trimmed.length < 4) {
        setError('Define um PIN com pelo menos 4 caracteres.');
        return;
      }
      if (trimmed !== confirmPin.trim()) {
        setError('Os dois campos do PIN não coincidem.');
        return;
      }
    } else if (!trimmed) {
      setError('Introduz o PIN da professora para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = configured ? '/api/teacher/auth/login' : '/api/teacher/auth/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.token) {
        if (res.status === 409 && !configured) {
          setConfigured(true);
        }
        setError(data.error || 'Não foi possível validar o PIN.');
        return;
      }

      setPin('');
      setConfirmPin('');
      onAuthenticated(data.token);
    } catch {
      setError('Erro de rede ao validar o PIN. Tenta novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <span className="font-display text-lg font-extrabold tracking-tight text-[#181A1B]">
            CiberQuiz 9º Ano
          </span>
          <span className="text-xs font-medium text-slate-500">Área Reservada · Professora</span>
        </div>
      </header>

      <main className="mx-auto flex max-w-[480px] flex-col justify-center px-4 py-14 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-7 shadow-xs sm:p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#181A1B] text-[#5EEAD4]">
            {configured ? <Lock className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </div>

          {statusLoading ? (
            <div className="mt-5 space-y-2">
              <h1 className="text-xl font-extrabold text-[#181A1B]">A verificar acesso...</h1>
              <p className="text-sm text-slate-500">
                A preparar o painel reservado da professora.
              </p>
            </div>
          ) : configured ? (
            <>
              <h1 className="mt-5 text-xl font-extrabold tracking-tight text-[#181A1B]">
                Acesso ao Painel da Professora
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Introduz o teu PIN para acompanhar as respostas da turma em tempo real e exportar
                resultados em CSV.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="teacher-pin-input"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    PIN de acesso
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="teacher-pin-input"
                      type={showPin ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoFocus
                      required
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Introduz o PIN"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {displayError && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {displayError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'A verificar...' : 'Entrar no Painel'}
                </button>
              </form>

              <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                {source === 'env'
                  ? 'PIN gerido através da variável de ambiente TEACHER_PIN do servidor.'
                  : 'Os alunos entram diretamente no endereço principal sem precisarem de PIN.'}
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-5 text-xl font-extrabold tracking-tight text-[#181A1B]">
                Definir PIN da Professora
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Primeiro acesso: escolhe um PIN (mínimo 4 caracteres) para proteger o painel de
                resultados. Os alunos nunca precisam de PIN para responder no link principal.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="teacher-pin-setup"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Novo PIN (mínimo 4 caracteres)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="teacher-pin-setup"
                      type={showPin ? 'text' : 'password'}
                      autoComplete="new-password"
                      autoFocus
                      required
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Ex.: 2026 ou uma palavra-passe"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-11 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="teacher-pin-confirm"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Confirmar PIN
                  </label>
                  <input
                    id="teacher-pin-confirm"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Repete o mesmo PIN"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 focus:outline-none"
                  />
                </div>

                {displayError && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {displayError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? 'A guardar PIN...' : 'Guardar PIN e Entrar'}
                </button>
              </form>

              <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                Dica para o Render: para manter o mesmo PIN de forma permanente mesmo após o
                servidor reiniciar, define também a variável{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
                  TEACHER_PIN
                </code>{' '}
                em Environment no Render.
              </p>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
