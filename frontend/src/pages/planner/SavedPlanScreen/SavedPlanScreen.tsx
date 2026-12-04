import type { Curriculum, Offering } from "../../../services/api";
import { Panel } from "../../../components/Panel/Panel";
import { ScheduleExport } from "../../../components/ScheduleExport/ScheduleExport";

type Props = {
  catalog: Curriculum;
  selected: Offering[];
  planHours: number;
  go: (route: string) => void;
};

export function SavedPlanScreen({ catalog, selected, planHours, go }: Props) {
  return (
    <>
      <Panel tone="success">
        <h2>✓ Plano salvo com sucesso</h2>
        <p>Seu rascunho pessoal foi salvo. A API acadêmica ainda não valida a proposta.</p>
        <p>
          Próximo semestre · {selected.length} disciplinas · {planHours} horas
        </p>
      </Panel>
      <Panel>
        {selected.map((item) => (
          <h3 key={item.id}>
            {catalog.subjects.find((s) => s.id === item.subjectId)?.name} ·
            Turma {item.group}
          </h3>
        ))}
        {!selected.length && <p>Plano vazio salvo.</p>}
        <p>Confira a oferta oficial antes de se matricular.</p>
      </Panel>
      {selected.length > 0 && (
        <Panel>
          <ScheduleExport offerings={selected} catalog={catalog} />
        </Panel>
      )}
      <Panel tone="warning">
        <b>Este plano não realiza nem garante sua matrícula.</b>
      </Panel>
      <div className="actions">
        <button onClick={() => go("plan")}>Voltar ao planejamento</button>
        <button className="secondary" onClick={() => go("overview")}>
          Ver visão geral
        </button>
      </div>
    </>
  );
}
