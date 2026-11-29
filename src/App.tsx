import { useMemo, useState } from 'react';
import { QrShareModal } from './components/QrShareModal.tsx';
import { StudentQuizFlow } from './components/StudentQuizFlow.tsx';
import { TeacherDashboard } from './components/TeacherDashboard.tsx';
import { TopBar, type TeacherTab } from './components/TopBar.tsx';
import { useStudentSession, useTeacherSession } from './hooks/useLiveSession.ts';
import { buildShareableJoinUrl } from './utils/quizLogic.ts';

function getInitialRouteParams() {
  const params = new URLSearchParams(window.location.search);
  const joinCode = params.get('join')?.trim().toUpperCase() || null;
  const sessionParam = params.get('session')?.trim().toUpperCase() || 'CIBER9';
  const tabParam = params.get('tab');
  const initialTab: TeacherTab = tabParam === 'questions' ? 'questions' : 'live';
  return { joinCode, sessionParam, initialTab };
}

function LockedStudentShell({ sessionCode }: { sessionCode: string }) {
  const { connected, sessionOpen, participant, error, joinSession, submitAnswer } =
    useStudentSession(sessionCode);

  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <TopBar
        mode="student_locked"
        activeTab="live"
        onSelectTab={() => {}}
        onEnterStudentPreview={() => {}}
        onExitStudentPreview={() => {}}
        onOpenShareModal={() => {}}
      />
      <StudentQuizFlow
        sessionCode={sessionCode}
        connected={connected}
        sessionOpen={sessionOpen}
        participant={participant}
        serverError={error}
        onJoin={joinSession}
        onSubmitAnswer={submitAnswer}
      />
    </div>
  );
}

function StudentPreviewShell({
  sessionCode,
  onExit,
}: {
  sessionCode: string;
  onExit: () => void;
}) {
  const { connected, sessionOpen, participant, error, joinSession, submitAnswer } =
    useStudentSession(sessionCode);

  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <TopBar
        mode="student_preview"
        activeTab="live"
        onSelectTab={() => {}}
        onEnterStudentPreview={() => {}}
        onExitStudentPreview={onExit}
        onOpenShareModal={() => {}}
      />
      <StudentQuizFlow
        sessionCode={sessionCode}
        connected={connected}
        sessionOpen={sessionOpen}
        participant={participant}
        serverError={error}
        onJoin={joinSession}
        onSubmitAnswer={submitAnswer}
      />
    </div>
  );
}

function TeacherShell({
  initialSessionCode,
  initialTab,
}: {
  initialSessionCode: string;
  initialTab: TeacherTab;
}) {
  const [activeTab, setActiveTab] = useState<TeacherTab>(initialTab);
  const [previewStudent, setPreviewStudent] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const {
    sessionCode,
    session,
    connected,
    error,
    toggleSessionOpen,
    toggleRevealQuestion,
    createNewSession,
    resetCurrentSession,
  } = useTeacherSession(initialSessionCode);

  const joinUrl = useMemo(
    () => buildShareableJoinUrl(window.location.origin, session?.code || sessionCode),
    [session?.code, sessionCode]
  );

  if (previewStudent) {
    return (
      <StudentPreviewShell
        sessionCode={session?.code || sessionCode}
        onExit={() => setPreviewStudent(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <TopBar
        mode="teacher"
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onEnterStudentPreview={() => setPreviewStudent(true)}
        onExitStudentPreview={() => setPreviewStudent(false)}
        onOpenShareModal={() => setShareModalOpen(true)}
      />

      <TeacherDashboard
        session={session}
        connected={connected}
        error={error}
        activeTab={activeTab}
        onToggleOpen={toggleSessionOpen}
        onToggleReveal={toggleRevealQuestion}
        onCreateNewSession={createNewSession}
        onResetSession={resetCurrentSession}
        onOpenShareModal={() => setShareModalOpen(true)}
        onEnterStudentPreview={() => setPreviewStudent(true)}
      />

      <QrShareModal
        open={shareModalOpen}
        sessionCode={session?.code || sessionCode}
        joinUrl={joinUrl}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  const { joinCode, sessionParam, initialTab } = useMemo(() => getInitialRouteParams(), []);

  if (joinCode) {
    return <LockedStudentShell sessionCode={joinCode} />;
  }

  return <TeacherShell initialSessionCode={sessionParam} initialTab={initialTab} />;
}
