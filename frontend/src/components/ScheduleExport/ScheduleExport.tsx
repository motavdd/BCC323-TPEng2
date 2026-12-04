import { useState } from "react";
import type { Curriculum, Offering } from "../../services/api";
import {
  formatWeeklySchedule,
  groupByDayAndShift,
  weeklyScheduleCsv,
} from "../../utils/weeklySchedule";
import "./ScheduleExport.css";

type Props = {
  offerings: Offering[];
  catalog: Curriculum;
};

/** Grade organizada por dia e turno, com opções de copiar o texto e baixar a planilha. */
export function ScheduleExport({ offerings, catalog }: Props) {
  const [status, setStatus] = useState("");
  const { days, unlisted } = groupByDayAndShift(offerings, catalog);
  const empty = !days.length && !unlisted.length;

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatWeeklySchedule(offerings, catalog));
      setStatus("Horários copiados.");
    } catch {
      setStatus("Não foi possível copiar. Selecione o texto da grade e copie manualmente.");
    }
  }

  function download() {
    // BOM para o Excel reconhecer os acentos (UTF-8).
    const blob = new Blob(["﻿" + weeklyScheduleCsv(offerings, catalog)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "grade-horarios.csv";
    link.click();
    URL.revokeObjectURL(url);
    setStatus("Planilha baixada.");
  }

  return (
    <section className="schedule-export" aria-labelledby="schedule-export-title">
      <h2 id="schedule-export-title">Horários por dia e turno</h2>
      {empty ? (
        <p>Nenhuma aula na semana.</p>
      ) : (
        <>
          {days.map(({ day, shifts }) => (
            <div className="schedule-day" key={day}>
              <h3>{day}</h3>
              {shifts.map(({ shift, label, lessons }) => (
                <div className="schedule-shift" key={shift}>
                  <h4>{label}</h4>
                  <ul>
                    {lessons.map((lesson) => (
                      <li key={`${lesson.code}-${lesson.start}`}>
                        <span className="schedule-time">{lesson.start}–{lesson.end}</span>
                        <span><b>{lesson.name}</b> · Turma {lesson.group}{lesson.room && ` · Sala ${lesson.room}`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
          {unlisted.length > 0 && (
            <p className="muted">
              Fora do calendário: {unlisted.map((l) => `${l.name} (${l.day} ${l.start}–${l.end})`).join(", ")}
            </p>
          )}
          <div className="actions">
            <button type="button" onClick={() => void copy()}>Copiar horários</button>
            <button type="button" className="secondary" onClick={download}>Baixar planilha (CSV)</button>
          </div>
        </>
      )}
      <p role="status" className="muted">{status}</p>
    </section>
  );
}
