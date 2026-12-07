import { expect, test } from '@playwright/test';
import { createAccount } from './auth-emulator';

// PDF textual sintético: nenhum dado de aluno real entra nos testes do repositório.
function examplePdf() {
  const lines = [
    'HISTORICO ESCOLAR - EXEMPLO',
    '2023/1 BCC201 - Programacao 90/0 7.0 0/108 AP',
    '2023/1 BCC202 - Estruturas 90/0 4.0 0/108 RN',
    '2023/2 BCC202 - Estruturas 90/0 8.0 0/108 AP',
    '2023/2 XYZ999 - Componente externo 30/0 AP',
    '2024/1 BCC321 - Banco de Dados I 60/0 CS',
    'COEFICIENTE RENDIMENTO SEMESTRAL 2023/2: 8.0',
    '3300 OBR: 180 TOTAL: 180 TOTAL VALIDO: 180 7.5 6.5',
  ];
  const stream = lines.map((line, index) => `BT /F1 10 Tf 30 ${750 - index * 25} Td (${line}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let text = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(text)); text += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(text);
  text += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(text);
}

test('importa histórico, preserva tentativas, atualiza planejamento e recupera após recarregar', async ({ page, request }) => {
  const email = `transcript-${Date.now()}@aluno.ufop.edu.br`;
  const account = await createAccount(request, email, 'senha12345');
  const headers = { Authorization: `Bearer ${account.idToken}` };
  expect((await request.put('/api/profile', { headers, data: { course: 'Ciência da Computação', period: 3 } })).ok()).toBeTruthy();
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByLabel('Senha', { exact: true }).fill('senha12345');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('link', { name: 'Histórico', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Importar histórico PDF', exact: true })).toBeEnabled();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importar histórico PDF', exact: true }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: 'historico-exemplo.pdf', mimeType: 'application/pdf', buffer: examplePdf() });
  await expect(page.getByRole('heading', { name: 'Prévia da importação' })).toBeVisible();
  await expect(page.getByText('5 registros encontrados', { exact: true })).toBeVisible();
  await expect(page.getByText('Coeficiente geral no documento')).toBeVisible();
  await expect(page.getByText('6,5', { exact: true })).toBeVisible();
  await expect(page.getByText('RN · Reprovado por nota', { exact: true })).toBeVisible();
  await expect(page.getByText(/Sem correspondência na matriz: XYZ999/)).toBeVisible();
  await page.getByRole('button', { name: 'Salvar histórico importado' }).click();
  await expect(page.getByText('Histórico salvo. Você já pode atualizar o planejamento.')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Atualizar planejamento', exact: true }).click();
  await expect(page.getByText('2 marcações adicionadas ao planejamento.')).toBeVisible();
  const current = await (await request.get('/api/history', { headers })).json();
  expect(current.completed).toEqual(['BCC201', 'BCC202']);
  expect(current.inProgress).toEqual([]);
  await page.reload();
  await expect(page.getByText('5 registros encontrados', { exact: true })).toBeVisible();
  await expect(page.getByText('RN · Reprovado por nota', { exact: true })).toBeVisible();
  await page.getByLabel('Situação no documento').selectOption('failed');
  await expect(page.getByText('1 registros encontrados', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Remover histórico importado' }).click();
  await expect(page.getByText('Histórico importado removido.')).toBeVisible();
  expect((await (await request.get('/api/history', { headers })).json()).completed).toEqual(['BCC201', 'BCC202']);
});
