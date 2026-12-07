import "./Access.css";
import { AccountLayout } from "../../components/AccountLayout/AccountLayout";
import { useState, type FormEvent } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../services/firebase";
import { PasswordRecovery } from "../PasswordRecovery/PasswordRecovery";
import { message } from "../../utils/errors";

/**
 * Tela de login. O autocadastro fica em pages/Register/RegisterPage (issue #16).
 */
export function Access({ onCreateAccount }: { onCreateAccount: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");

    if (!email.trim() || !password) {
      setError("Por favor, preencha o e-mail e a senha.");
      return;
    }

    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  if (recovering) return <PasswordRecovery initialEmail={email} onBack={(value) => {
    setEmail(value);
    setRecovering(false);
    setError("");
  }} />;

  return (
    <AccountLayout title="Acesse sua conta" description="Entre com seu e-mail institucional para continuar.">
      <form className="access-form" onSubmit={(event) => void submit(event)}>
        <label htmlFor="email">
          E-mail
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nome@aluno.ufop.edu.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={254}
          />
        </label>

        <label htmlFor="password">Senha</label>
        <div className="password-field">
          <input
            id="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Digite sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
          <button
            type="button"
            className="text-button"
            aria-pressed={visible}
            aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
            onClick={() => setVisible(!visible)}
          >
            {visible ? "Ocultar" : "Mostrar"}
          </button>
        </div>

        {error && (
          <p role="alert" className="notice danger">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="submit" disabled={busy}>
            {busy ? "Aguarde…" : "Entrar"}
          </button>
        </div>
      </form>

      <button type="button" className="text-button switch-access" disabled={busy} onClick={() => {
        setPassword("");
        setVisible(false);
        setError("");
        setRecovering(true);
      }}>Esqueci minha senha</button>

      <button
        type="button"
        disabled={busy}
        className="text-button switch-access"
        onClick={onCreateAccount}
      >
        Primeiro acesso? Criar conta
      </button>
    </AccountLayout>
  );
}
