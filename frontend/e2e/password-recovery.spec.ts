import { expect, test } from '@playwright/test';
import { authBase, createAccount, signIn } from './auth-emulator';

test('recupera senha pelo acesso e autentica somente com a nova senha', async ({ page, request }) => {
  const email = `recovery-${Date.now()}@aluno.ufop.edu.br`;
  await createAccount(request, email, 'senha-antiga123');
  await page.goto('/');
  await page.getByLabel('E-mail', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  await expect(page.getByLabel('E-mail')).toHaveValue(email);
  await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
  await expect(page.getByRole('status')).toContainText('Se houver uma conta');
  const response = await request.get(`${authBase}/emulator/v1/projects/demo-bcc323/oobCodes`);
  expect(response.ok()).toBeTruthy();
  const { oobCodes } = await response.json() as { oobCodes: { email: string; oobCode: string; requestType: string }[] };
  const code = oobCodes.find((item) => item.email === email && item.requestType === 'PASSWORD_RESET');
  expect(code).toBeDefined();
  // A página hospedada pelo Firebase conclui a operação com este mesmo endpoint.
  const endpoint = `${authBase}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo-key`;
  expect((await request.post(endpoint, { data: { oobCode: code!.oobCode } })).ok()).toBeTruthy();
  expect((await request.post(endpoint, { data: { oobCode: code!.oobCode, newPassword: 'senha-nova123' } })).ok()).toBeTruthy();
  expect((await request.post(endpoint, { data: { oobCode: code!.oobCode, newPassword: 'outra-senha123' } })).ok()).toBeFalsy();
  const old = await request.post(`${authBase}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`, {
    data: { email, password: 'senha-antiga123', returnSecureToken: true },
  });
  expect(old.ok()).toBeFalsy();
  expect((await signIn(request, email, 'senha-nova123')).idToken).toBeTruthy();
  await page.getByRole('button', { name: 'Voltar para entrar' }).click();
  await expect(page.getByLabel('E-mail')).toHaveValue(email);
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
});

test('recusa e-mail externo antes do envio', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Esqueci minha senha' }).click();
  await page.getByLabel('E-mail').fill('aluno@example.com');
  await page.getByRole('button', { name: 'Enviar link de recuperação' }).click();
  await expect(page.getByRole('alert')).toHaveText('Informe um e-mail institucional da UFOP.');
});
