export interface ProctorLog {
  id: string;
  timestamp: string;
  type: ProctorEventType;
  description: string;
  candidateName: string;
  riskScore: number;
  screenshot?: string;
}

export type ProctorEventType = 
  | 'FACE_VERIFIED'
  | 'FACE_LOST'
  | 'MULTIPLE_FACES'
  | 'LOOKING_AWAY'
  | 'PHONE_DETECTED'
  | 'TAB_SWITCH'
  | 'EXAM_STARTED'
  | 'EXAM_COMPLETED';

export interface ProctorState {
  isExamActive: boolean;
  candidateName: string;
  currentRiskScore: number;
  violationsCount: number;
  lastViolation: string | null;
  status: 'low' | 'medium' | 'high';
}

export interface DetectionResult {
  hasFace: boolean;
  facesCount: number;
  isLookingAway: boolean;
  hasPhone: boolean;
}
