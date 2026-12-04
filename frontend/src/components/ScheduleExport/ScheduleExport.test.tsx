import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { Curriculum, Offering } from "../../services/api";
import { ScheduleExport } from "./ScheduleExport";

const catalog: Curriculum = {
  id: "computacao", name: "Computação", illustrative: true, offerings: [],
  subjects: [{ id: "BCC201", name: "Programação", hours: 60, period: 1, prerequisites: [], requirementsKnown: true, archived: false }],
};
const offerings: Offering[] = [{
  id: "BCC201-A", subjectId: "BCC201", group: "A", capacity: 30,
  times: [{ day: "Ter", start: "19:00", end: "20:40", room: "Lab 2" }],
}];

it("mostra a grade por dia e turno e copia o texto", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<ScheduleExport offerings={offerings} catalog={catalog} />);

  expect(screen.getByRole("heading", { name: "Terça" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Noite" })).toBeVisible();
  expect(screen.getByText(/Sala Lab 2/)).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Copiar horários" }));

  expect(await screen.findByText("Horários copiados.")).toBeVisible();
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Terça\n  Noite\n    19:00–20:40 · BCC201 Programação"));
});

it("avisa quando não há aulas e não oferece exportação", () => {
  render(<ScheduleExport offerings={[]} catalog={catalog} />);
  expect(screen.getByText("Nenhuma aula na semana.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Copiar horários" })).toBeNull();
});
