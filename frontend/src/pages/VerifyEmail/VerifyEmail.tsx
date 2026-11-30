import { AccountLayout } from "../../components/AccountLayout/AccountLayout";
import { useState } from "react";
import { sendEmailVerification, type User } from "firebase/auth";
import { isInstitutionalEmail } from "../../utils/registrationValidation";
import { message } from "../../utils/errors";

export function VerifyEmail({ user, onVerified, onSignOut, registrationIssue = "" }: {
  user: User;
  registrationIssue?: string;
  onVerified: () => void;
  onSignOut: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const institutional = isInstitutionalEmail(user.email ?? "");

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout title={institutional ? "Confirme seu e-mail institucional" : "Use seu e-mail da UFOP"}>
      <div className="verification">
        {institutional ? (
          <>
            {registrationIssue && !notice && <p role="alert" className="notice warning">
              Sua conta foi criada. {registrationIssue} Solicite um link para continuar.
            </p>}
            <p>Abra o link de confirmação de {user.email} e volte a esta tela. Se precisar, solicite outro link.</p>
            <div className="actions">
              <button disabled={busy} onClick={() => void perform(async () => {
                await user.reload();
                if (!user.emailVerified) throw new Error("A confirmação ainda está pendente.");
                await user.getIdToken(true);
                onVerified();
              })}>
                Já confirmei
              </button>
              <button className="secondary" disabled={busy} onClick={() => void perform(async () => {
                await sendEmailVerification(user);
                setNotice("Link de confirmação enviado.");
              })}>
                Enviar link de confirmação
              </button>
            </div>
          </>
        ) : (
          <p>Entre com uma conta de @aluno.ufop.edu.br ou @ufop.edu.br.</p>
        )}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="notice danger">{error}</p>}
        <button className="text-button" disabled={busy} onClick={() => void perform(onSignOut)}>Sair da conta</button>
      </div>
    </AccountLayout>
  );
}
