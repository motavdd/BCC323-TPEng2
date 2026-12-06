import { describe, expect, it } from 'vitest';
import type { Curriculum, Evaluation, Subject } from '../services/api';
import { completedHoursOf, completionBlock } from './history';

const subject = (id: string, name: string, hours: number, prerequisites: string[], minimumHours = 0): Subject =>
  ({ id, name, hours, period: 1, prerequisites, requirementsKnown: true, archived: false, minimumHours });
const catalog: Curriculum = {
  id: 'curso', name: 'Curso', illustrative: false, offerings: [],
  subjects: [
    subject('BCC201', 'Introdução à Programação', 90, []),
    subject('BCC202', 'Estrutura de Dados I', 90, ['BCC201']),
    subject('BCC203', 'Estrutura de Dados II', 60, ['BCC202']),
    subject('BCC503', 'Informática e Sociedade', 30, [], 150),
  ],
};
const states: Evaluation['subjects'] = {
  BCC201: { state: 'available', missing: [] },
  BCC202: { state: 'blocked', missing: ['BCC201'] },
  BCC203: { state: 'completed', missing: ['BCC202'] },
  BCC503: { state: 'blocked', missing: [] },
};
const find = (id: string) => catalog.subjects.find((item) => item.id === id)!;

describe('regras para concluir disciplinas', () => {
  it('soma as horas das disciplinas concluídas da matriz e ignora ids de fora', () => {
    expect(completedHoursOf(catalog, ['BCC201', 'BCC203', 'FORA'])).toBe(150);
    expect(completedHoursOf(catalog, [])).toBe(0);
  });
  it('libera disciplina sem pendências', () => {
    expect(completionBlock(find('BCC201'), states, catalog, [])).toBe('');
  });
  it('bloqueia enquanto faltar pré-requisito e cita nome e código', () => {
    expect(completionBlock(find('BCC202'), states, catalog, [])).toBe('Conclua antes: Introdução à Programação (BCC201).');
  });
  it('bloqueia quando a carga horária mínima não foi atingida', () => {
    expect(completionBlock(find('BCC503'), states, catalog, ['BCC201'])).toBe('Exige pelo menos 150 h concluídas (você tem 90 h).');
    expect(completionBlock(find('BCC503'), states, catalog, ['BCC201', 'BCC203'])).toBe('');
  });
  it('junta os dois motivos quando ambos faltam', () => {
    const both = { ...subject('X', 'Avançada', 60, ['BCC201'], 100) };
    const text = completionBlock(both, { X: { state: 'blocked', missing: ['BCC201'] } }, catalog, []);
    expect(text).toBe('Conclua antes: Introdução à Programação (BCC201). Exige pelo menos 100 h concluídas (você tem 0 h).');
  });
  it('permite sempre desmarcar uma disciplina já concluída', () => {
    expect(completionBlock(find('BCC203'), states, catalog, ['BCC203'])).toBe('');
  });
  it('cita só o código quando o pré-requisito não está na matriz', () => {
    expect(completionBlock(find('BCC202'), { BCC202: { state: 'blocked', missing: ['ZZZ'] } }, catalog, [])).toBe('Conclua antes: ZZZ.');
  });
});
