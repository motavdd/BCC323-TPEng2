import type { Curriculum, Offering } from '../services/api';

/** Dias da agenda semanal: [abreviação, nome sem acento, rótulo exibido]. */
export const WEEK_DAYS = [
  ['seg', 'segunda', 'Segunda'],
  ['ter', 'terca', 'Terça'],
  ['qua', 'quarta', 'Quarta'],
  ['qui', 'quinta', 'Quinta'],
  ['sex', 'sexta', 'Sexta'],
  ['sab', 'sabado', 'Sábado'],
] as const;

export type Shift = 'manha' | 'tarde' | 'noite';

export const SHIFTS: Shift[] = ['manha', 'tarde', 'noite'];

export const SHIFT_LABELS: Record<Shift, string> = {
  manha: 'Manhã',
  tarde: 'Tarde',
  noite: 'Noite',
};

/** Aula da grade já com o nome da disciplina e a posição na semana. */
export type Lesson = {
  dayIndex: number;
  day: string;
  start: string;
  end: string;
  room: string;
  professor: string;
  subjectId: string;
  name: string;
  group: string;
  code: string;
};

export type ScheduleDay = {
  day: string;
  shifts: { shift: Shift; label: string; lessons: Lesson[] }[];
};

/**
 * Posição do dia na semana (0 = segunda … 5 = sábado), ou -1 quando não reconhecido.
 * Aceita abreviações e nomes completos, com ou sem acento e "-feira".
 */
export function dayIndex(value: string): number {
  const day = value.trim().toLowerCase().replace(/-feira$/, '')
    .normalize('NFD').replace(/\p{Diacritic}/gu, '');
  return WEEK_DAYS.findIndex(([short, full]) => day === short || day === full);
}

/** Turno pelo horário de início: manhã até 11:59, tarde até 17:59, noite a partir das 18:00. */
export function shiftOf(start: string): Shift {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) {
    throw new Error(`Horário inválido: ${start}`);
  }
  const hour = Number(start.slice(0, 2));
  if (hour < 12) return 'manha';
  if (hour < 18) return 'tarde';
  return 'noite';
}

/** Lista as aulas das turmas escolhidas, com o nome da disciplina vindo da matriz. */
export function lessonsOf(offerings: Offering[], catalog: Curriculum): Lesson[] {
  const names = new Map(catalog.subjects.map(({ id, name }) => [id, name]));
  return offerings.flatMap((offering) => offering.times.map((time) => ({
    dayIndex: dayIndex(time.day),
    day: time.day,
    start: time.start,
    end: time.end,
    room: time.room ?? '',
    professor: offering.professor ?? '',
    subjectId: offering.subjectId,
    name: names.get(offering.subjectId) ?? offering.subjectId,
    group: offering.group,
    code: offering.id,
  })));
}

const byTime = (a: Lesson, b: Lesson) =>
  a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.name.localeCompare(b.name, 'pt-BR');

/**
 * Organiza a grade por dia da semana (segunda a sábado) e, dentro do dia, por turno.
 * Só entram dias e turnos com aula. Aulas em dia não reconhecido ficam em "unlisted".
 */
export function groupByDayAndShift(offerings: Offering[], catalog: Curriculum): {
  days: ScheduleDay[];
  unlisted: Lesson[];
} {
  const lessons = lessonsOf(offerings, catalog);
  const days = WEEK_DAYS.map(([, , label], index) => ({
    day: label,
    shifts: SHIFTS.map((shift) => ({
      shift,
      label: SHIFT_LABELS[shift],
      lessons: lessons.filter((lesson) => lesson.dayIndex === index && shiftOf(lesson.start) === shift).sort(byTime),
    })).filter(({ lessons: items }) => items.length > 0),
  })).filter(({ shifts }) => shifts.length > 0);
  return { days, unlisted: lessons.filter((lesson) => lesson.dayIndex < 0).sort(byTime) };
}

function describe(lesson: Lesson): string {
  return [
    `${lesson.start}–${lesson.end}`,
    `${lesson.subjectId} ${lesson.name}`,
    `Turma ${lesson.group}`,
    lesson.room && `Sala ${lesson.room}`,
    lesson.professor && `Prof. ${lesson.professor}`,
  ].filter(Boolean).join(' · ');
}

/** Texto da grade por dia e turno, pronto para copiar e colar (mensagem, anotação etc.). */
export function formatWeeklySchedule(offerings: Offering[], catalog: Curriculum): string {
  const { days, unlisted } = groupByDayAndShift(offerings, catalog);
  if (!days.length && !unlisted.length) return 'Nenhuma aula na semana.';
  const lines: string[] = [];
  for (const { day, shifts } of days) {
    if (lines.length) lines.push('');
    lines.push(day);
    for (const { label, lessons } of shifts) {
      lines.push(`  ${label}`);
      for (const lesson of lessons) lines.push(`    ${describe(lesson)}`);
    }
  }
  if (unlisted.length) {
    if (lines.length) lines.push('');
    lines.push('Fora do calendário de segunda a sábado');
    for (const lesson of unlisted) lines.push(`  ${lesson.day} · ${describe(lesson)}`);
  }
  return lines.join('\n');
}

function csvCell(value: string): string {
  return /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * Planilha CSV da grade (separador ";", que o Excel em português abre direto).
 * Uma linha por aula, ordenada por dia, turno e horário.
 */
export function weeklyScheduleCsv(offerings: Offering[], catalog: Curriculum): string {
  const { days, unlisted } = groupByDayAndShift(offerings, catalog);
  const header = ['Dia', 'Turno', 'Início', 'Fim', 'Código', 'Disciplina', 'Turma', 'Sala', 'Professor'];
  const row = (day: string, shift: string, l: Lesson) =>
    [day, shift, l.start, l.end, l.subjectId, l.name, l.group, l.room, l.professor].map(csvCell).join(';');
  const rows = days.flatMap(({ day, shifts }) =>
    shifts.flatMap(({ label, lessons }) => lessons.map((lesson) => row(day, label, lesson))));
  for (const lesson of unlisted) rows.push(row(lesson.day, SHIFT_LABELS[shiftOf(lesson.start)], lesson));
  return [header.join(';'), ...rows].join('\r\n');
}
