import type { Subject } from "../../services/api";

export type DraftSubject = Omit<Subject, "archived" | "kind" | "minimumHours"> & {
  kind: NonNullable<Subject["kind"]>;
  minimumHours: number;
};

export function parseCsv(source: string): DraftSubject[] {
  const text = source.replace(/^\uFEFF/, "").trim();
  const delimiter = text.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  const cell = new RegExp('(?:"((?:[^"]|"")*)"|([^"' + delimiter + '\\r\\n]*))([' + delimiter + ']|\\r\\n|\\r|\\n|$)', "y");
  const records: string[][] = [];
  let row: string[] = [];
  let offset = 0;
  while (offset < text.length) {
    cell.lastIndex = offset;
    const match = cell.exec(text);
    if (!match) throw new Error("CSV inválido. Confira as aspas e os separadores.");
    row.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    offset = cell.lastIndex;
    if (match[3] !== delimiter || offset === text.length) {
      if (match[3] === delimiter) row.push("");
      if (row.some(Boolean)) records.push(row);
      row = [];
    }
  }

  const columns = records.shift()?.map((value) => value.toLowerCase()) ?? [];
  if (!["codigo", "nome", "horas", "periodo"].every((name) => columns.includes(name))
    || new Set(columns).size !== columns.length) {
    throw new Error("Use os cabeçalhos codigo, nome, horas e periodo. Baixe o modelo para ver os demais campos.");
  }

  return records.map((values, index) => {
    const field = (name: string) => values[columns.indexOf(name)] ?? "";
    if (values.length !== columns.length) throw new Error("Confira as colunas do registro " + (index + 1) + ".");
    const kind = ({ obrigatoria: "required", eletiva: "elective", atividade: "activity" } as const)[
      (field("tipo") || "obrigatoria") as "obrigatoria" | "eletiva" | "atividade"
    ];
    if (!["required", "elective", "activity"].includes(kind)) {
      throw new Error("Tipo inválido no registro " + (index + 1) + ".");
    }
    const known = field("requisitos_conferidos").toLowerCase();
    if (known && known !== "sim" && known !== "nao") {
      throw new Error("Use sim ou nao para requisitos_conferidos no registro " + (index + 1) + ".");
    }
    return {
      id: field("codigo"),
      name: field("nome"),
      hours: Number(field("horas")),
      period: Number(field("periodo")),
      kind,
      minimumHours: Number(field("horas_minimas")),
      prerequisites: field("pre_requisitos").split(/[|\s]+/).filter(Boolean),
      requirementsKnown: known !== "nao",
    };
  });
}

type PdfText = { str: string; transform: number[] };
const pdfCode = /^[A-Z]{3}\d{3}$/;

// A matriz da PROGRAD usa colunas fixas e pode ocupar várias páginas.
export function parsePdfPage(items: readonly PdfText[], width: number): DraftSubject[] {
  const text = items.map(({ str, transform }) => ({
    text: str.trim(),
    x: transform[4] * 595 / width,
    y: transform[5],
  })).filter((item) => item.text);
  const headings = text.filter(({ text }) =>
    /^(DISCIPLINAS (OBRIGATÓRIAS|ELETIVAS)|ATIVIDADES)$/.test(text));
  const stops = text.filter(({ text }) =>
    /^(CHS - Carga Horária|Componentes Curriculares Exigidos)/.test(text));
  const rows = text.filter(({ x, text }) => x >= 24 && x < 66 && pdfCode.test(text))
    .sort((a, b) => b.y - a.y);

  return rows.flatMap((row, index) => {
    const heading = headings.filter(({ y }) => y > row.y).sort((a, b) => a.y - b.y)[0];
    if (!heading || stops.some(({ y }) => y > row.y && y < heading.y)) return [];
    const kind = heading.text === "ATIVIDADES" ? "activity"
      : heading.text.endsWith("ELETIVAS") ? "elective" : "required";
    const nextY = Math.max(rows[index + 1]?.y ?? 0,
      ...[...headings, ...stops].filter(({ y }) => y < row.y).map(({ y }) => y));
    const cells = text.filter(({ y }) => y <= row.y + 2 && y > nextY + 2)
      .sort((a, b) => Math.abs(a.y - b.y) <= 1 ? a.x - b.x : b.y - a.y);
    const sameLine = cells.filter(({ y }) => Math.abs(y - row.y) <= 2);
    const chs = sameLine.find(({ x, text }) => kind === "activity"
      ? x >= 515 && x < 550 && /^\d+$/.test(text)
      : x >= 420 && x < 475 && /^\d+\/\d+$/.test(text));
    if (!chs) throw new Error("Carga horária ilegível no PDF para " + row.text + ".");
    const requirements = cells.filter(({ x }) => x >= 305 && x < 425)
      .flatMap(({ text }) => text.match(/[A-Z]{3}\d{3}|\d+\s+horas|\S+/g) ?? []);
    return [{
      id: row.text,
      name: cells.filter(({ x }) => x >= 65 && x < 305).map(({ text }) => text).join(" "),
      hours: Number(chs.text.split("/")[0]),
      period: Number(sameLine.find(({ x, text }) => x >= 550 && /^\d+$/.test(text))?.text ?? 0),
      kind,
      minimumHours: Math.max(0, ...requirements.filter((value) => /^\d+\s+horas$/.test(value)).map(parseFloat)),
      prerequisites: requirements.filter((value) => pdfCode.test(value)),
      requirementsKnown: requirements.every((value) => pdfCode.test(value) || /^\d+\s+horas$/.test(value)),
    }];
  });
}

async function readPdf(file: File): Promise<DraftSubject[]> {
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({ data: await file.arrayBuffer(), enableXfa: false });
  try {
    const document = await task.promise;
    if (document.numPages > 30) throw new Error("O PDF deve ter até 30 páginas.");
    const subjects: DraftSubject[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      const rows = parsePdfPage(items.filter((item) => "str" in item), page.view[2] - page.view[0]);
      if (!rows.length) throw new Error("Não encontrei componentes na página " + number + ". Use o PDF textual da PROGRAD ou o modelo CSV.");
      subjects.push(...rows);
    }
    return subjects;
  } finally {
    await task.destroy();
  }
}

export async function readCurriculum(file: File): Promise<DraftSubject[]> {
  if (file.size > 10 * 1024 * 1024) throw new Error("Escolha um arquivo de até 10 MB.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) return readPdf(file);
  if (name.endsWith(".csv")) {
    const bytes = await file.arrayBuffer();
    let text: string;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1252").decode(bytes);
    }
    return parseCsv(text);
  }
  throw new Error("Escolha um arquivo PDF ou CSV.");
}
