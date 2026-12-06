import { describe, expect, it } from 'vitest';
import { parseTranscriptLines, transcriptLines, validateTranscript } from './transcript';

const lines = [
  'Nome CPF Identidade Dados pessoais que não devem ser salvos',
  '2023/1 ABC123 - Disciplina Inicial 60/0 4.5 8/72 RN',
  '2023/2 ABC123 - Disciplina Inicial 60/0 7,5 2/72 AP',
  '2023/2 DEF456 - Outro Componente 90/15 TR',
  '2024/1 DEF456 - Outro Componente 90/15 CS',
  '2024/1 ATV100 - Atividades 60/0 AP',
  'COEFICIENTE RENDIMENTO SEMESTRAL 2023/2: 7.5',
  '2023/1 ABC123 Professor de exemplo',
];

describe('histórico UFOP', () => {
  it('preserva tentativas, situações e valores ausentes sem capturar o cabeçalho', () => {
    const value = parseTranscriptLines(lines);
    expect(value.entries).toHaveLength(5);
    expect(value.entries[0]).toMatchObject({ grade: 4.5, absences: 8, classHours: 72, status: 'RN' });
    expect(value.entries[1]).toMatchObject({ grade: 7.5, status: 'AP' });
    expect(value.entries[2]).toMatchObject({ grade: null, absences: null, status: 'TR', extensionHours: 15 });
    expect(value.entries[3].status).toBe('CS');
    expect(value.entries[4].grade).toBeNull();
    expect(value.coefficients).toEqual({ '2023/2': 7.5 });
    expect(JSON.stringify(value)).not.toContain('CPF');
    expect(value.warnings).toEqual([]);
  });
  it('não deduz aprovação só pela nota e não duplica professores como tentativas', () => {
    const value = parseTranscriptLines(['2023/1 ABC123 - Exemplo 60/0 9.0 40/72 NF', '2023/1 ABC123 Dr. Exemplo']);
    expect(value.entries).toHaveLength(1);
    expect(value.entries[0].status).toBe('NF');
  });
  it('reconstrói linhas e colunas pela posição no PDF', () => {
    const item = (str: string, x: number, y: number) => ({ str, transform: [1, 0, 0, 1, x, y] });
    const result = transcriptLines([item('60/0 7.0 0/72 AP', 300, 100), item('2023/1', 10, 100), item('ABC123 - Exemplo', 100, 100.5), item('Rodapé', 10, 20)]);
    expect(parseTranscriptLines(result).entries[0].code).toBe('ABC123');
  });
  it('informa linhas não reconhecidas sem adivinhar situação', () => {
    const value = parseTranscriptLines([...lines, '2024/1 XYZ123 - Outro 60/0 ZZ']);
    expect(value.warnings).toHaveLength(1);
    expect(value.entries).toHaveLength(5);
  });
  it('recusa documento sem disciplinas, duplicações e notas fora da escala', () => {
    expect(() => parseTranscriptLines(['Professor ABC123'])).toThrow('Não encontrei');
    expect(() => parseTranscriptLines([lines[1], lines[1]])).toThrow('duplicado');
    expect(() => parseTranscriptLines(['2023/1 ABC123 - Exemplo 60/0 12.0 0/72 AP'])).toThrow('inválidos');
  });
  it('descarta campos desconhecidos ao validar dados salvos', () => {
    const value = parseTranscriptLines(lines);
    const cleaned = validateTranscript({ ...value, cpf: 'não persistir', entries: value.entries.map((row) => ({ ...row, cpf: 'não persistir' })) });
    expect(JSON.stringify(cleaned)).not.toContain('cpf');
  });
});


it('lê o coeficiente geral separadamente da média e permite históricos antigos sem ele', () => {
  const value = parseTranscriptLines([...lines, '3300 OBR: 120 TOTAL: 120 TOTAL VÁLIDO: 120 7.5 6.2']);
  expect(value.overallCoefficient).toBe(6.2);
  expect(value.coefficients['2023/2']).toBe(7.5);
  expect(parseTranscriptLines(lines).overallCoefficient).toBeNull();
  expect(() => validateTranscript({ ...value, overallCoefficient: 12 })).toThrow('Coeficiente geral inválido');
});
