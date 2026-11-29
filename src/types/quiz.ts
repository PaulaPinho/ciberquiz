export type OptionId = 'a' | 'b' | 'c' | 'd';

export interface QuizOption {
  id: OptionId;
  text: string;
}

export interface QuizQuestion {
  id: number;
  topic: string;
  scenario: string;
  prompt: string;
  imageUrl: string;
  imageAlt: string;
  timeLimitSeconds: number;
  options: QuizOption[];
  correctOptionId: OptionId;
  explanation: string;
}

export interface StudentAnswer {
  questionId: number;
  selectedOptionId: OptionId | null;
  isCorrect: boolean;
  timedOut: boolean;
  timeSpentSeconds: number;
  answeredAt: string;
}

export interface ParticipantRecord {
  id: string;
  name: string;
  className: string;
  studentNumber: string;
  joinedAt: string;
  completedAt: string | null;
  currentQuestionIndex: number;
  answers: Record<number, StudentAnswer>;
}

export interface QuizSessionState {
  code: string;
  title: string;
  subtitle: string;
  isOpen: boolean;
  createdAt: string;
  revealedQuestionIds: number[];
  participants: ParticipantRecord[];
}

export interface GoldenRule {
  index: string;
  title: string;
  detail: string;
}
