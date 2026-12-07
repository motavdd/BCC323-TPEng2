import { useRef, useState, type FormEvent } from "react";
import type { Curriculum } from "../../services/api";
import { message } from "../../utils/errors";
import { subjectKind } from "../planner/constants";
import { readCurriculum, type DraftSubject } from "./importCurriculum";

const csv = "codigo;nome;horas;periodo;tipo;pre_requisitos;horas_minimas;requisitos_conferidos\r\n"
  + "EXM101;Disciplina exemplo;60;1;obrigatoria;;0;sim\r\n"
  + "EXM102;Disciplina eletiva;60;0;eletiva;EXM101;60;sim\r\n";

type Props = {
  catalog: Curriculum & { revision: string };
  busy: boolean;
  error: string;
  onPublish: (subjects: DraftSubject[], revision: string) => void;
  onClose: () => void;
};

export function MatrixImport({ catalog, busy, error, onPublish, onClose }: Props) {
  const [draft, setDraft] = useState<DraftSubject[]>([]);
  const [filename, setFilename] = useState("");
  const [fileVersion, setFileVersion] = useState(0);
  const [reading, setReading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [selected, setSelected] = useState(0);
  const row = draft[selected];
  const fileInput = useRef<HTMLInputElement>(null);

  async function read(file: File) {
    setReading(true);
    setLocalError("");
    try {
      const result = await readCurriculum(file);
      if (!result.length || result.length > 500) throw new Error("O arquivo deve ter entre 1 e 500 componentes.");
      setDraft(result);
      setFilename(file.name);
      setFileVersion((version) => version + 1);
      setSelected(0);
    } catch (cause) {
      setLocalError(message(cause));
    } finally {
      setReading(false);
    }
  }

  function update(values: Partial<DraftSubject>) {
    setDraft((previous) => previous.map((item, index) => index === selected ? { ...item, ...values } : item));
    setLocalError("");
  }

  const ids = new Set(draft.map((item) => item.id));
  const archived = catalog.subjects.filter((item) => !item.archived && !ids.has(item.id)).length;
  const removedOfferings = catalog.offerings.filter((item) => !ids.has(item.subjectId)).length;

  function submit(event: FormEvent) {
    event.preventDefault();
    const index = draft.findIndex((item, position) => !/^[\w-]{1,100}$/.test(item.id)
      || !item.name.trim() || item.name.length > 160
      || !Number.isInteger(item.hours) || item.hours < 1 || item.hours > 10000
      || !Number.isInteger(item.period) || item.period < 0 || item.period > 20
      || !Number.isInteger(item.minimumHours) || item.minimumHours < 0 || item.minimumHours > 10000
      || draft.findIndex((other) => other.id === item.id) < position
      || new Set(item.prerequisites).size !== item.prerequisites.length
      || item.prerequisites.some((id) => id === item.id || !ids.has(id)));
    if (index !== -1) {
      setSelected(index);
      setLocalError("Confira o código, o nome, as horas, o período e os pré-requisitos do registro " + (index + 1) + ".");
      return;
    }
    onPublish(draft.map((item) => ({ ...item, name: item.name.trim() })), catalog.revision);
  }

  return <form className="panel coordinator-form matrix-import" onSubmit={submit} noValidate>
    <h2>Importar matriz curricular</h2>
    <fieldset disabled={busy || reading}>
      <button type="button" onClick={() => fileInput.current?.click()}>
        {filename ? "Importar outro arquivo" : "Importar PDF ou CSV"}
      </button>
        <input ref={fileInput} hidden style={{ display: "none" }} aria-label="Arquivo da matriz" type="file" accept=".pdf,.csv" onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void read(file);
        }} />
      <p className="muted">Use um PDF textual da PROGRAD ou um CSV no formato do modelo.</p>
      <a download="modelo-matriz.csv" href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}>Baixar modelo CSV</a>
      {reading && <p role="status">Lendo arquivo…</p>}
      {row && <>
        <h3>Revisão · {filename}</h3>
        <p>{draft.length} componentes serão publicados para {catalog.name}.</p>
        {(archived > 0 || removedOfferings > 0) && <p className="notice warning">
          A publicação arquiva {archived} componentes ausentes do arquivo e retira {removedOfferings} turmas vinculadas a eles.
          As conclusões do histórico ficam registradas.
        </p>}
        <label>Componente para editar
          <select value={selected} onChange={(event) => setSelected(Number(event.target.value))}>
            {draft.map((item, index) => <option key={index} value={index}>
              {index + 1}. {item.id} · {item.name}{!item.requirementsKnown ? " · Requisitos em revisão" : ""}
            </option>)}
          </select>
        </label>
        <div className="coordinator-fields">
          <label>Código <input value={row.id} maxLength={100} onChange={(event) => update({ id: event.target.value.trim() })} /></label>
          <label>Nome <input value={row.name} maxLength={160} onChange={(event) => update({ name: event.target.value })} /></label>
        </div>
        <div className="coordinator-fields">
          <label>Tipo <select value={row.kind} onChange={(event) => update({ kind: event.target.value as DraftSubject["kind"] })}>
            {Object.entries(subjectKind).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>Carga horária <input type="number" min={1} max={10000}
            value={Number.isNaN(row.hours) ? "" : row.hours} onChange={(event) => update({ hours: event.target.valueAsNumber })} /></label>
          <label>Período sugerido <input type="number" min={0} max={20}
            value={Number.isNaN(row.period) ? "" : row.period} onChange={(event) => update({ period: event.target.valueAsNumber })} /></label>
          <label>Horas concluídas exigidas <input type="number" min={0} max={10000}
            value={Number.isNaN(row.minimumHours) ? "" : row.minimumHours} onChange={(event) => update({ minimumHours: event.target.valueAsNumber })} /></label>
        </div>
        <p className="muted">Use período 0 para componentes sem período sugerido e 0 horas para ausência de carga mínima.</p>
        <label>Pré-requisitos separados por espaço
          <input key={fileVersion + ":" + selected + ":" + draft.length} defaultValue={row.prerequisites.join(" ")}
            onChange={(event) => update({ prerequisites: event.target.value.split(/[|\s]+/).filter(Boolean) })} />
        </label>
        <label className="check-field">
          <input type="checkbox" checked={row.requirementsKnown}
            onChange={(event) => update({ requirementsKnown: event.target.checked })} />
          Pré-requisitos conferidos
        </label>
        <button type="button" className="text-button" onClick={() => {
          setDraft((previous) => previous.filter((_, index) => index !== selected));
          setSelected(Math.max(0, Math.min(selected, draft.length - 2)));
          setLocalError("");
        }}>Excluir componente do rascunho</button>
      </>}
      {(localError || error) && <p className="notice danger" role="alert">{localError || error}</p>}
      <div className="actions">
        {row && <button type="submit">{busy ? "Publicando…" : "Publicar matriz"}</button>}
        <button type="button" className="secondary" onClick={onClose}>Cancelar importação</button>
      </div>
    </fieldset>
  </form>;
}
