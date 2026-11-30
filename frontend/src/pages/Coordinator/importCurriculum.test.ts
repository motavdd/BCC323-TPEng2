import { expect, test } from "vitest";
import { parseCsv, parsePdfPage } from "./importCurriculum";

test("lê CSV com aspas, separador no nome e eletiva sem período", () => {
  const rows = parseCsv("\uFEFFcodigo;nome;horas;periodo;tipo;pre_requisitos;horas_minimas\r\n"
    + 'BCC123;"Dados; ""avançados""";60;;eletiva;BCC121|BCC122;720\r\n');
  expect(rows).toEqual([{
    id: "BCC123", name: 'Dados; "avançados"', hours: 60, period: 0, kind: "elective",
    prerequisites: ["BCC121", "BCC122"], minimumHours: 720, requirementsKnown: true,
  }]);
  expect(() => parseCsv('codigo,nome,horas,periodo\nBCC123,"incompleto,60,1')).toThrow(/CSV inválido/);
});

test("associa as continuações do PDF ao componente e usa CHS em horas", () => {
  const cells: [number, number, string][] = [
    [130, 650, "DISCIPLINAS ELETIVAS"], [31, 630, "BCC123"], [73, 630, "PROGRAMAÇÃO"],
    [440, 630, "60/30"], [480, 630, "72"], [315, 627, "720 horas"],
    [73, 621, "WEB"], [315, 620, "BCC121"], [34, 608, "BCC124"],
    [73, 608, "REDES"], [440, 608, "90/0"],
  ];
  expect(parsePdfPage(cells.map(([x, y, str]) => ({ str, transform: [1, 0, 0, 1, x, y] })), 595))
    .toMatchObject([
      { id: "BCC123", name: "PROGRAMAÇÃO WEB", hours: 60, kind: "elective", minimumHours: 720, prerequisites: ["BCC121"] },
      { id: "BCC124", hours: 90, minimumHours: 0, prerequisites: [] },
    ]);
});
