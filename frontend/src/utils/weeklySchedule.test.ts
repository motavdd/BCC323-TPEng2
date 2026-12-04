import { describe, expect, it } from 'vitest';
import type { Curriculum, Offering } from '../services/api';
import { dayIndex, formatWeeklySchedule, groupByDayAndShift, shiftOf, weeklyScheduleCsv } from './weeklySchedule';

const catalog: Curriculum = {
  id: 'computacao', name: 'Computação', illustrative: true, offerings: [],
  subjects: [
    { id: 'BCC201', name: 'Programação', hours: 60, period: 1, prerequisites: [], requirementsKnown: true, archived: false },
    { id: 'BCC202', name: 'Estruturas; de Dados', hours: 60, period: 2, prerequisites: [], requirementsKnown: true, archived: false },
  ],
};

const offerings: Offering[] = [
  {
    id: 'BCC201-A', subjectId: 'BCC201', group: 'A', capacity: 30, professor: 'Ana',
    times: [
      { day: 'Quarta-feira', start: '19:00', end: '20:40', room: '' },
      { day: 'Seg', start: '10:00', end: '11:40', room: '101' },
    ],
  },
  {
    id: 'BCC202-B', subjectId: 'BCC202', group: 'B', capacity: 30,
    times: [
      { day: 'segunda', start: '08:00', end: '09:40', room: '102' },
      { day: 'Seg', start: '13:30', end: '15:10', room: '' },
      { day: 'Domingo', start: '09:00', end: '10:00', room: '' },
    ],
  },
];

describe('shiftOf', () => {
  it('separa manhã, tarde e noite pelo horário de início', () => {
    expect(shiftOf('07:00')).toBe('manha');
    expect(shiftOf('11:59')).toBe('manha');
    expect(shiftOf('12:00')).toBe('tarde');
    expect(shiftOf('17:59')).toBe('tarde');
    expect(shiftOf('18:00')).toBe('noite');
    expect(() => shiftOf('25:00')).toThrow('Horário inválido');
  });
});

describe('dayIndex', () => {
  it('reconhece abreviações, nomes completos e acentos', () => {
    expect(dayIndex('Seg')).toBe(0);
    expect(dayIndex('Terça-feira')).toBe(1);
    expect(dayIndex('SÁB')).toBe(5);
    expect(dayIndex('Domingo')).toBe(-1);
  });
});

describe('groupByDayAndShift', () => {
  it('agrupa por dia e turno, em ordem, só com os dias e turnos que têm aula', () => {
    const { days, unlisted } = groupByDayAndShift(offerings, catalog);
    expect(days.map(({ day }) => day)).toEqual(['Segunda', 'Quarta']);
    const monday = days[0];
    expect(monday.shifts.map(({ label }) => label)).toEqual(['Manhã', 'Tarde']);
    expect(monday.shifts[0].lessons.map(({ start }) => start)).toEqual(['08:00', '10:00']);
    expect(days[1].shifts[0].label).toBe('Noite');
    expect(unlisted.map(({ day }) => day)).toEqual(['Domingo']);
  });
});

describe('formatWeeklySchedule', () => {
  it('gera texto legível por dia e turno', () => {
    const text = formatWeeklySchedule(offerings, catalog);
    expect(text.split('\n').slice(0, 5)).toEqual([
      'Segunda',
      '  Manhã',
      '    08:00–09:40 · BCC202 Estruturas; de Dados · Turma B · Sala 102',
      '    10:00–11:40 · BCC201 Programação · Turma A · Sala 101 · Prof. Ana',
      '  Tarde',
    ]);
    expect(text).toContain('Quarta\n  Noite\n    19:00–20:40 · BCC201 Programação · Turma A · Prof. Ana');
    expect(text).toContain('Fora do calendário de segunda a sábado\n  Domingo · 09:00–10:00');
  });

  it('avisa quando não há aulas', () => {
    expect(formatWeeklySchedule([], catalog)).toBe('Nenhuma aula na semana.');
  });
});

describe('weeklyScheduleCsv', () => {
  it('gera uma linha por aula e protege valores com ponto e vírgula', () => {
    const lines = weeklyScheduleCsv(offerings, catalog).split('\r\n');
    expect(lines[0]).toBe('Dia;Turno;Início;Fim;Código;Disciplina;Turma;Sala;Professor');
    expect(lines[1]).toBe('Segunda;Manhã;08:00;09:40;BCC202;"Estruturas; de Dados";B;102;');
    expect(lines).toHaveLength(6);
    expect(lines[5]).toBe('Domingo;Manhã;09:00;10:00;BCC202;"Estruturas; de Dados";B;;');
  });
});
