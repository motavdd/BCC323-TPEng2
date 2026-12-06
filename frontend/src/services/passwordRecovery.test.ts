import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from './firebase';
import { requestPasswordReset } from './passwordRecovery';

vi.mock('firebase/auth', () => ({ sendPasswordResetEmail: vi.fn() }));
vi.mock('./firebase', () => ({ auth: { languageCode: '' } }));
const send = vi.mocked(sendPasswordResetEmail);
beforeEach(() => { send.mockReset(); });

describe('recuperação de senha', () => {
  it('envia o link em português sem espaços extras no e-mail', async () => {
    send.mockResolvedValue();
    await requestPasswordReset(' aluno@aluno.ufop.edu.br ');
    expect(send).toHaveBeenCalledWith(auth, 'aluno@aluno.ufop.edu.br');
    expect(auth.languageCode).toBe('pt-BR');
  });
  it('aceita e-mail de servidor da UFOP', async () => {
    await requestPasswordReset('coord@ufop.edu.br');
    expect(send).toHaveBeenCalledOnce();
  });
  it.each(['', 'invalido', 'aluno@example.com', 'x@ufop.edu.br.example.com'])(
    'recusa e-mail inválido ou externo: %s', async (email) => {
      await expect(requestPasswordReset(email)).rejects.toThrow('institucional');
      expect(send).not.toHaveBeenCalled();
    });
  it('não revela conta inexistente', async () => {
    send.mockRejectedValue({ code: 'auth/user-not-found' });
    await expect(requestPasswordReset('aluno@ufop.edu.br')).resolves.toBeUndefined();
  });
  it.each(['auth/network-request-failed', 'auth/too-many-requests'])(
    'repassa falhas operacionais: %s', async (code) => {
      send.mockRejectedValue({ code });
      await expect(requestPasswordReset('aluno@ufop.edu.br')).rejects.toEqual({ code });
    });
});
