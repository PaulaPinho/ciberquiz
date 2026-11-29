import { Share2 } from 'lucide-react';

export type TeacherTab = 'live' | 'questions';

interface TopBarProps {
  mode: 'teacher' | 'student_locked' | 'student_preview';
  activeTab: TeacherTab;
  onSelectTab: (tab: TeacherTab) => void;
  onEnterStudentPreview: () => void;
  onExitStudentPreview: () => void;
  onOpenShareModal: () => void;
  onLogout?: () => void;
}

export function TopBar({
  mode,
  activeTab,
  onSelectTab,
  onEnterStudentPreview,
  onExitStudentPreview,
  onOpenShareModal,
  onLogout,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href={mode === 'student_locked' ? undefined : '/professor'}
          onClick={(e) => {
            if (mode === 'student_locked') {
              e.preventDefault();
            } else if (mode === 'student_preview') {
              e.preventDefault();
              onExitStudentPreview();
            } else {
              e.preventDefault();
              onSelectTab('live');
            }
          }}
          className="font-display text-lg font-extrabold tracking-tight text-[#181A1B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
        >
          CiberQuiz 9º Ano
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        {mode === 'teacher' && (
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <button
              type="button"
              onClick={() => onSelectTab('live')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#181A1B] ${
                activeTab === 'live'
                  ? 'border-b-2 border-[#0D9488] font-semibold text-[#181A1B]'
                  : ''
              }`}
            >
              Painel ao Vivo
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('questions')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#181A1B] ${
                activeTab === 'questions'
                  ? 'border-b-2 border-[#0D9488] font-semibold text-[#181A1B]'
                  : ''
              }`}
            >
              Questões
            </button>
            <button
              type="button"
              onClick={onEnterStudentPreview}
              className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#181A1B]"
            >
              Modo Aluno
            </button>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="py-1 text-slate-500 transition-colors whitespace-nowrap shrink-0 hover:text-red-700"
              >
                Bloquear painel
              </button>
            )}
          </nav>
        )}

        {mode === 'student_preview' && (
          <nav
            aria-label="Navegação de pré-visualização"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            <button
              type="button"
              onClick={onExitStudentPreview}
              className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#181A1B]"
            >
              Voltar ao Painel do Professor
            </button>
          </nav>
        )}

        {mode === 'student_locked' && (
          <div className="hidden text-sm text-slate-500 md:block">
            9º Ano · Cibersegurança e Privacidade
          </div>
        )}

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {mode === 'teacher' && (
            <button
              type="button"
              onClick={onOpenShareModal}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488] whitespace-nowrap shrink-0"
            >
              <Share2 className="h-4 w-4" />
              Partilhar Link
            </button>
          )}

          {mode === 'student_preview' && (
            <button
              type="button"
              onClick={onExitStudentPreview}
              className="rounded-lg bg-[#181A1B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Sair da Pré-visualização
            </button>
          )}

          {mode === 'student_locked' && (
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              6 questões · 2 min/questão
            </span>
          )}
        </div>
      </div>

      {/* Mobile tab switcher for Teacher mode */}
      {mode === 'teacher' && (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          <button
            type="button"
            onClick={() => onSelectTab('live')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeTab === 'live' ? 'bg-[#181A1B] text-white' : 'text-slate-600'
            }`}
          >
            Painel ao Vivo
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('questions')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              activeTab === 'questions' ? 'bg-[#181A1B] text-white' : 'text-slate-600'
            }`}
          >
            Questões
          </button>
          <button
            type="button"
            onClick={onEnterStudentPreview}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
          >
            Modo Aluno
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-md px-3 py-1.5 text-xs font-medium text-red-700 whitespace-nowrap"
            >
              Bloquear painel
            </button>
          )}
        </div>
      )}
    </header>
  );
}
