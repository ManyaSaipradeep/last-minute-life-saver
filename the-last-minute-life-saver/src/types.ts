export interface Task {
  id: string;
  title: string;
  description: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  estimatedTime: string;
  category: string;
  completed: boolean;
  createdAt: number;
}

export interface Icebreaker {
  title: string;
  step: string;
  whyItWorks: string;
}

export interface EmailDraft {
  subject: string;
  recipient: string;
  body: string;
}

export interface PanicAnalysis {
  taskName: string;
  timeRemainingHours: number;
  isCompletionPossible: boolean;
  icebreaker: string;
  mitigationDraft: string | null;
}

export interface ServerState {
  tasks: Task[];
  icebreaker: Icebreaker;
  emailDraft: EmailDraft;
  latestAnalysis: PanicAnalysis | null;
}
