export const transcriptStatus = {
  AP: 'Aprovado', AE: 'Aproveitamento de estudos', DP: 'Dispensado', DE: 'Dispensa especial',
  DJ: 'Dispensa judicial', EA: 'Extraordinário aproveitamento', PF: 'Proficiência',
  RN: 'Reprovado por nota', RF: 'Reprovado por falta', NF: 'Reprovado por nota e falta',
  TR: 'Trancado', X: 'Cancelado', CS: 'Cursando',
} as const;
export type TranscriptStatus = keyof typeof transcriptStatus;
export type TranscriptEntry = {
  term: string; code: string; name: string; hours: number; extensionHours: number;
  grade: number | null; absences: number | null; classHours: number | null; status: TranscriptStatus;
};
export type Transcript = {
  version: 1; entries: TranscriptEntry[]; overallCoefficient?: number | null; coefficients: Record<string, number>; warnings: string[];
};
export const approvedStatus = new Set<TranscriptStatus>(['AP', 'AE', 'DP', 'DE', 'DJ', 'EA', 'PF']);
const termPattern = /^\d{4}\/[12]$/;

export function validateTranscript(value: unknown): Transcript {
  if (!value || typeof value !== 'object') throw new Error('Histórico inválido. Importe o PDF novamente.');
  const data = value as Transcript;
  if (data.version !== 1 || !Array.isArray(data.entries) || !data.entries.length || data.entries.length > 500
    || !data.coefficients || typeof data.coefficients !== 'object' || Array.isArray(data.coefficients)
    || !Array.isArray(data.warnings) || data.warnings.length > 500
    || data.warnings.some((item) => typeof item !== 'string' || item.length > 250)) throw new Error('Histórico inválido. Importe o PDF novamente.');
  for (const row of data.entries) {
    if (!row || !termPattern.test(row.term) || !/^[A-Z]{3}\d{3}$/.test(row.code)
      || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 200
      || !Object.hasOwn(transcriptStatus, row.status)
      || !Number.isInteger(row.hours) || row.hours < 0 || row.hours > 10000
      || !Number.isInteger(row.extensionHours) || row.extensionHours < 0 || row.extensionHours > row.hours
      || (row.grade !== null && (!Number.isFinite(row.grade) || row.grade < 0 || row.grade > 10))
      || [row.absences, row.classHours].some((n) => n !== null && (!Number.isInteger(n) || n < 0 || n > 20000))) {
      throw new Error('Há registros inválidos no histórico. Confira o PDF.');
    }
  }
  for (const [term, coefficient] of Object.entries(data.coefficients)) {
    if (!termPattern.test(term) || !Number.isFinite(coefficient) || coefficient < 0 || coefficient > 10) {
      throw new Error('Coeficiente semestral inválido.');
    }
  }
  const overallCoefficient = data.overallCoefficient ?? null;
  if (overallCoefficient !== null && (!Number.isFinite(overallCoefficient) || overallCoefficient < 0 || overallCoefficient > 10)) {
    throw new Error('Coeficiente geral inválido.');
  }
  // Retém apenas dados acadêmicos conhecidos, inclusive ao ler do armazenamento.
  return { version: 1, overallCoefficient, entries: data.entries.map(({ term, code, name, hours, extensionHours, grade, absences, classHours, status }) =>
    ({ term, code, name, hours, extensionHours, grade, absences, classHours, status })),
  coefficients: { ...data.coefficients }, warnings: [...data.warnings] };
}

export function parseTranscriptLines(lines: readonly string[]): Transcript {
  let overallCoefficient: number | null = null;
  const entries: TranscriptEntry[] = [];
  const coefficients: Record<string, number> = {};
  const warnings: string[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const overall = /TOTAL V[ÁA]LIDO:\s*\d+\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)\s*$/i.exec(line);
    if (overall) overallCoefficient = Number(overall[2].replace(',', '.'));
    const coefficient = /COEFICIENTE RENDIMENTO SEMESTRAL\s+(\d{4}\/[12])\s*:\s*([\d.,]+)/i.exec(line);
    if (coefficient) coefficients[coefficient[1]] = Number(coefficient[2].replace(',', '.'));
    if (!/^\d{4}\/[12]\s+[A-Z]{3}\d{3}\s*-/.test(line)) continue;
    const match = /^(\d{4}\/[12])\s+([A-Z]{3}\d{3})\s*-\s*(.*?)\s+(\d+)\s*\/\s*(\d+)(?:\s+(\d+(?:[.,]\d+)?))?(?:\s+(\d+)\s*\/\s*(\d+))?\s+([A-Z]{1,2})$/.exec(line);
    if (!match || !Object.hasOwn(transcriptStatus, match[9])) {
      warnings.push('Confira o registro de ' + line.slice(0, 18) + ': formato ou situação não reconhecidos.');
      continue;
    }
    const [, term, code, name, hours, extensionHours, grade, absences, classHours, status] = match;
    const key = term + ':' + code;
    if (seen.has(key)) throw new Error(`Registro duplicado de ${code} em ${term}. Confira o PDF.`);
    seen.add(key);
    entries.push({ term, code, name, hours: Number(hours), extensionHours: Number(extensionHours),
      grade: grade === undefined ? null : Number(grade.replace(',', '.')),
      absences: absences === undefined ? null : Number(absences), classHours: classHours === undefined ? null : Number(classHours),
      status: status as TranscriptStatus });
  }
  if (!entries.length) throw new Error('Não encontrei disciplinas. Use o histórico textual da UFOP; PDFs digitalizados precisam de reconhecimento de texto.');
  return validateTranscript({ version: 1, entries, coefficients, warnings, overallCoefficient });
}

type PdfItem = { str: string; transform: number[] };
export function transcriptLines(items: readonly PdfItem[]): string[] {
  const rows: { y: number; items: { x: number; text: string }[] }[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const y = item.transform[5];
    let row = rows.find((candidate) => Math.abs(candidate.y - y) < 2);
    if (!row) { row = { y, items: [] }; rows.push(row); }
    row.items.push({ x: item.transform[4], text: item.str });
  }
  return rows.sort((a, b) => b.y - a.y).map((row) =>
    row.items.sort((a, b) => a.x - b.x).map((item) => item.text).join(' '));
}

export async function readTranscript(file: File): Promise<Transcript> {
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('Escolha um arquivo PDF.');
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Escolha um PDF de até 10 MB.');
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: await file.arrayBuffer(), enableXfa: false });
  try {
    const document = await task.promise;
    if (document.numPages > 30) throw new Error('O histórico deve ter até 30 páginas.');
    const lines: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      lines.push(...transcriptLines(items.filter((item) => 'str' in item)));
      page.cleanup();
    }
    return parseTranscriptLines(lines);
  } finally { await task.destroy(); }
}
