import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const project = process.env.FIREBASE_PROJECT_ID || 'demo-bcc323';
const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
if (!project.startsWith('demo-') || !/^[a-zA-Z0-9.-]+:\d{1,5}$/.test(host)) {
  throw new Error('O seed exige projeto demo-* e FIRESTORE_EMULATOR_HOST=host:porta.');
}

const args = process.argv.slice(2);
const unknownOptions = args.filter((arg) => arg.startsWith('--') && arg !== '--replace');
const files = args.filter((arg) => !arg.startsWith('--'));
if (unknownOptions.length || files.length > 1) {
  throw new Error('Uso: node scripts/seed-demo.mjs [matriz.json] [--replace]');
}
const replace = args.includes('--replace') || process.env.COURSE_REPLACE === '1';
const fixturePath = files[0] || process.env.COURSE_FIXTURE_PATH;
const fixture = fixturePath
  ? pathToFileURL(fixturePath)
  : new URL('../backend/test/fixtures/curriculum.json', import.meta.url);
const course = JSON.parse(await readFile(fixture, 'utf8'));
if (!course.illustrative || !/^[a-zA-Z0-9_-]+$/.test(course.id)) throw new Error('Use apenas um catálogo ilustrativo válido.');

// Mesmas regras que a API aplica ao montar o domínio; aqui o erro aponta a linha do problema
// em vez de virar um 503 genérico (invalid_curriculum) no site.
function validate(catalog) {
  const problems = [];
  const idPattern = /^[A-Za-z0-9_-]{1,50}$/;
  const dayPattern = /^(Seg|Ter|Qua|Qui|Sex|Sáb)$/;
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const isText = (value) => typeof value === 'string' && value.trim().length > 0 && value.length <= 100;

  if (!isText(catalog.name)) problems.push('O curso precisa de "name" (texto de até 100 caracteres).');
  const subjects = Array.isArray(catalog.subjects) ? catalog.subjects : [];
  const offerings = Array.isArray(catalog.offerings) ? catalog.offerings : [];
  if (!subjects.length || subjects.length > 500) problems.push('"subjects" deve ter de 1 a 500 disciplinas.');
  if (!Array.isArray(catalog.offerings)) problems.push('"offerings" deve ser uma lista (pode ser vazia).');

  const ids = new Set();
  for (const [index, subject] of subjects.entries()) {
    const label = `subjects[${index}] ${subject?.id ?? '(sem id)'}`;
    if (!subject || typeof subject.id !== 'string' || !idPattern.test(subject.id)) {
      problems.push(`${label}: "id" inválido (use letras, números, _ ou -).`);
      continue;
    }
    if (ids.has(subject.id)) problems.push(`${label}: id repetido.`);
    ids.add(subject.id);
    if (!isText(subject.name)) problems.push(`${label}: "name" ausente ou longo demais.`);
    if (!Number.isInteger(subject.hours) || subject.hours < 0 || subject.hours > 10000) problems.push(`${label}: "hours" deve ser inteiro de 0 a 10000.`);
    if (!Number.isInteger(subject.period) || subject.period < 1 || subject.period > 20) problems.push(`${label}: "period" deve ser inteiro de 1 a 20.`);
    if (typeof subject.requirementsKnown !== 'boolean') problems.push(`${label}: "requirementsKnown" deve ser true ou false.`);
    if (!Array.isArray(subject.prerequisites) || subject.prerequisites.some((item) => typeof item !== 'string')) {
      problems.push(`${label}: "prerequisites" deve ser uma lista de ids (pode ser vazia).`);
    }
  }

  const graph = new Map();
  for (const subject of subjects) {
    if (!subject || !Array.isArray(subject.prerequisites)) continue;
    for (const pre of subject.prerequisites) {
      if (pre === subject.id) problems.push(`${subject.id}: não pode ser pré-requisito dele mesmo.`);
      else if (!ids.has(pre)) problems.push(`${subject.id}: pré-requisito "${pre}" não existe na matriz.`);
    }
    graph.set(subject.id, subject.prerequisites.filter((pre) => ids.has(pre) && pre !== subject.id));
  }
  const state = new Map();
  const visit = (id, path) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) {
      problems.push(`Ciclo de pré-requisitos: ${[...path.slice(path.indexOf(id)), id].join(' -> ')}.`);
      return;
    }
    state.set(id, 1);
    for (const pre of graph.get(id) || []) visit(pre, [...path, id]);
    state.set(id, 2);
  };
  for (const id of graph.keys()) visit(id, []);

  const offeringIds = new Set();
  for (const [index, offering] of offerings.entries()) {
    const label = `offerings[${index}] ${offering?.id ?? '(sem id)'}`;
    if (!offering || typeof offering.id !== 'string' || !idPattern.test(offering.id)) {
      problems.push(`${label}: "id" inválido.`);
      continue;
    }
    if (offeringIds.has(offering.id)) problems.push(`${label}: id repetido.`);
    offeringIds.add(offering.id);
    if (!ids.has(offering.subjectId)) problems.push(`${label}: "subjectId" ${JSON.stringify(offering.subjectId)} não existe na matriz.`);
    if (!isText(offering.group)) problems.push(`${label}: "group" (turma) ausente.`);
    if (offering.professor !== undefined && !isText(offering.professor)) problems.push(`${label}: "professor" inválido.`);
    if (!Array.isArray(offering.times) || !offering.times.length || offering.times.length > 24) {
      problems.push(`${label}: "times" deve ter de 1 a 24 horários.`);
      continue;
    }
    for (const [slotIndex, slot] of offering.times.entries()) {
      const where = `${label}, times[${slotIndex}]`;
      if (!slot || !dayPattern.test(slot.day)) problems.push(`${where}: "day" deve ser Seg, Ter, Qua, Qui, Sex ou Sáb.`);
      else if (!timePattern.test(slot.start) || !timePattern.test(slot.end)) problems.push(`${where}: "start" e "end" usam o formato HH:mm.`);
      else if (slot.start >= slot.end) problems.push(`${where}: o término deve ser depois do início.`);
      if (slot?.room !== undefined && !isText(slot.room)) problems.push(`${where}: "room" inválida.`);
    }
  }
  return { problems, subjects, offerings };
}

const { problems, subjects, offerings } = validate(course);
if (problems.length) {
  console.error(`A matriz tem ${problems.length} problema(s) e nada foi gravado:`);
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
const pending = subjects.filter((item) => !item.requirementsKnown).length;
const withClasses = new Set(offerings.map((item) => item.subjectId)).size;
console.log(`Matriz válida: ${subjects.length} disciplinas, ${offerings.length} turmas.`);
if (pending) console.log(`Aviso: ${pending} disciplina(s) com requisitos a validar; aparecem como "?" e não entram no planejamento.`);
if (withClasses < subjects.length) console.log(`Aviso: só ${withClasses} de ${subjects.length} disciplinas têm turma cadastrada; as demais não podem entrar no plano.`);

function encode(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)])) } };
}
const url = `http://${host}/v1/projects/${project}/databases/(default)/documents/courses/${course.id}`;
const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const body = JSON.stringify({ fields: encode(course).mapValue.fields });
const existing = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
if (existing.ok && !replace) {
  console.log(`Catálogo ${course.id} já cadastrado; dados preservados. Use --replace para substituí-lo.`);
} else if (existing.ok) {
  // PATCH sem updateMask troca o documento inteiro, inclusive removendo campos que não existem mais.
  const response = await fetch(url, { method: 'PATCH', headers, body, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Não foi possível substituir o catálogo: ${response.status}`);
  console.log(`Catálogo ${course.id} substituído no emulador.`);
} else {
  if (existing.status !== 404) throw new Error(`Não foi possível consultar o emulador: ${existing.status}`);
  const response = await fetch(`${url}?currentDocument.exists=false`, { method: 'PATCH', headers, body, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Não foi possível cadastrar o catálogo: ${response.status}`);
  console.log(`Catálogo ilustrativo ${course.id} cadastrado no emulador.`);
}