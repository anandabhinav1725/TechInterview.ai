export enum InterviewTopic {
  REACT = 'React Developer',
  NODEJS = 'Node.js Backend Engineer',
  PYTHON = 'Python Data Scientist',
  SYSTEM_DESIGN = 'System Design Architect',
  DEVOPS = 'DevOps Engineer',
  WEB_DEV = 'Web Developer',
  SOFTWARE_DEV = 'Software Developer',
  GENERAL_IT = 'General IT Support'
}

export enum Language {
  ENGLISH = 'English',
  HINDI = 'Hindi'
}

export enum SessionStatus {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  ERROR = 'ERROR',
  ENDED = 'ENDED'
}

export interface AudioVolumeState {
  input: number;
  output: number;
}