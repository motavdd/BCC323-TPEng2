import { api, type Curriculum, type Evaluation, type Profile } from './api';

export type ProfileInput = Pick<Profile, 'course' | 'period'> & Partial<Pick<Profile, 'courseId' | 'displayName' | 'enrollmentNumber' | 'entryTerm'>>;

// Contrato compartilhado pelas telas do MVP. Não recebe UID: a API usa o token.
export const academicApi = {
  session: () => api<{ uid: string; coordinatorCourseId?: string }>('/session'),
  profile: () => api<{ profile: Profile | null }>('/profile'),
  saveProfile: (profile: ProfileInput) =>
    api<{ profile: Profile }>('/profile', profile, 'PUT'),
  courses: () => api<{ courses: { id: string; name: string; illustrative: boolean }[] }>('/courses'),
  curriculum: () => api<Curriculum>('/curriculum'),
  summary: () => api<Evaluation>('/academic/summary'),
  planning: () => api<{ curriculum: Curriculum; summary: Evaluation }>('/academic/planning'),
  history: () => api<{ completed: string[]; unmappedCompleted: string[]; inProgress: string[]; completedNames: Record<string, string> }>('/history'),
  setCompleted: (id: string, done: boolean) => api<Evaluation>(`/history/${encodeURIComponent(id)}`, undefined, done ? 'PUT' : 'DELETE'),
  // Disciplinas que o aluno está cursando no período atual (#105).
  setInProgress: (id: string, active: boolean) =>
    api<Evaluation>(`/history/in-progress/${encodeURIComponent(id)}`, undefined, active ? 'PUT' : 'DELETE'),
};
