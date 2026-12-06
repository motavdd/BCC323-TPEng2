import { useRef, useState, type FormEvent } from 'react';
import { AccountLayout } from '../../components/AccountLayout/AccountLayout';
import { requestPasswordReset } from '../../services/passwordRecovery';
import { message } from '../../utils/errors';

export function PasswordRecovery({ initialEmail, onBack }: { initialEmail: string; onBack: (email: string) => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || sent) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (cause) {
      setError(message(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <AccountLayout title="Recuperar senha" description="Informe o e-mail institucional usado no cadastro.">
      {sent ? (
        <div role="status" className="notice success">
          <p>Se houver uma conta com esse e-mail, você receberá um link para redefinir sua senha.</p>
          <p>Confira também a pasta de spam. Abra o link recebido para escolher a nova senha.</p>
        </div>
      ) : (
        <form className="access-form" onSubmit={(event) => void submit(event)} aria-busy={busy}>
          <label htmlFor="recovery-email">E-mail
            <input id="recovery-email" type="email" autoComplete="email" autoFocus required maxLength={254}
              placeholder="nome@aluno.ufop.edu.br" value={email} disabled={busy}
              onChange={(event) => setEmail(event.target.value)} />
          </label>
          {error && <p role="alert" className="notice danger">{error}</p>}
          <div className="actions">
            <button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link de recuperação'}</button>
          </div>
        </form>
      )}
      <button type="button" className="text-button switch-access" disabled={busy} onClick={() => onBack(email.trim())}>
        Voltar para entrar
      </button>
    </AccountLayout>
  );
}
