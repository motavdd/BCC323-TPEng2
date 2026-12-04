import "./Register.css";
import { AccountLayout } from "../../components/AccountLayout/AccountLayout";
import { useState, type FormEvent } from "react";
import { useRegistration } from "../../hooks/useRegistration";
import type {
  RegistrationData,
  RegistrationField,
} from "../../types/registration";
import {
  COURSE_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PERIOD_MAX,
  PERIOD_MIN,
} from "../../utils/registrationValidation";

type Props = {
  /** Cria a conta e o perfil; rejeita a Promise em caso de falha. */
  onRegister: (data: RegistrationData) => Promise<void>;
  /** Volta para a tela de login. */
  onBackToLogin: () => void;
};

const INITIAL_DATA: RegistrationData = {
  name: "",
  email: "",
  password: "",
  passwordConfirmation: "",
  course: "Ciência da Computação",
  period: 1,
};

/** Mensagem de erro exibida logo abaixo do campo inválido. */
function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="field-error">
      {text}
    </p>
  );
}

/** Formulário de autocadastro do aluno (issue #16). */
export function RegisterPage({ onRegister, onBackToLogin }: Props) {
  const [data, setData] = useState<RegistrationData>(INITIAL_DATA);
  const [visible, setVisible] = useState(false);
  const { state, fieldErrors, submit, clearFieldError } =
    useRegistration(onRegister);
  const busy = state.status === "submitting";

  function update<K extends RegistrationField>(
    field: K,
    value: RegistrationData[K],
  ) {
    setData((current) => ({ ...current, [field]: value }));
    clearFieldError(field);
  }

  /** Atributos de acessibilidade que ligam o campo à sua mensagem de erro. */
  function errorProps(field: RegistrationField, hint?: string) {
    const invalid = Boolean(fieldErrors[field]);
    return {
      "aria-invalid": invalid,
      "aria-describedby": invalid ? `${field}-error` : hint,
    };
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    void submit(data).then((invalidField) => {
      if (invalidField) form.querySelector<HTMLElement>("#" + invalidField)?.focus();
    });
  }

  return (
    <AccountLayout title="Crie sua conta"
      description="Após o cadastro, enviaremos um link para confirmar seu e-mail institucional.">
      <form
        className="panel register-form"
        aria-busy={busy}
        onSubmit={handleSubmit}
        noValidate
      >
        <fieldset disabled={busy}>
          <legend>Identificação e acesso</legend>

          <div className="register-field">
            <label htmlFor="name">
              Nome completo
              <input
                id="name"
                autoComplete="name"
                value={data.name}
                onChange={(e) => update("name", e.target.value)}
                maxLength={NAME_MAX_LENGTH}
                required
                {...errorProps("name")}
              />
            </label>
            <FieldError id="name-error" text={fieldErrors.name} />
          </div>

          <div className="register-field">
            <label htmlFor="email">
              E-mail
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nome@aluno.ufop.edu.br"
                value={data.email}
                onChange={(e) => update("email", e.target.value)}
                maxLength={254}
                required
                {...errorProps("email", "email-hint")}
              />
            </label>
            <FieldError id="email-error" text={fieldErrors.email} />
            {!fieldErrors.email && <p id="email-hint" className="field-hint">Use @aluno.ufop.edu.br ou @ufop.edu.br.</p>}
          </div>

          <div className="register-field">
            <label htmlFor="password">Senha</label>
            <div className="register-password">
              <input
                id="password"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                value={data.password}
                onChange={(e) => update("password", e.target.value)}
                minLength={PASSWORD_MIN_LENGTH}
                required
                {...errorProps("password", "password-hint")}
              />
              <button
                type="button"
                className="text-button"
                aria-controls="password passwordConfirmation"
                aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setVisible((current) => !current)}
              >
                {visible ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            <FieldError id="password-error" text={fieldErrors.password} />
            {!fieldErrors.password && <p id="password-hint" className="field-hint">Use pelo menos {PASSWORD_MIN_LENGTH} caracteres.</p>}
          </div>

          <div className="register-field">
            <label htmlFor="passwordConfirmation">
              Confirmar senha
              <input
                id="passwordConfirmation"
                type={visible ? "text" : "password"}
                autoComplete="new-password"
                value={data.passwordConfirmation}
                onChange={(e) => update("passwordConfirmation", e.target.value)}
                required
                {...errorProps("passwordConfirmation")}
              />
            </label>
            <FieldError
              id="passwordConfirmation-error"
              text={fieldErrors.passwordConfirmation}
            />
          </div>
        </fieldset>

        <fieldset disabled={busy}>
          <legend>Dados acadêmicos</legend>

          <div className="register-field">
            <label htmlFor="course">
              Curso
              <input
                id="course"
                value={data.course}
                onChange={(e) => update("course", e.target.value)}
                maxLength={COURSE_MAX_LENGTH}
                required
                {...errorProps("course")}
              />
            </label>
            <FieldError id="course-error" text={fieldErrors.course} />
          </div>

          <div className="register-field">
            <label htmlFor="period">
              Período atual
              <input
                id="period"
                type="number"
                inputMode="numeric"
                min={PERIOD_MIN}
                max={PERIOD_MAX}
                step={1}
                value={Number.isNaN(data.period) ? "" : data.period}
                onChange={(e) => update("period", e.target.valueAsNumber)}
                required
                {...errorProps("period", "period-hint")}
              />
            </label>
            <FieldError id="period-error" text={fieldErrors.period} />
            {!fieldErrors.period && (
              <p id="period-hint" className="field-hint">
                Informe um período de {PERIOD_MIN} a {PERIOD_MAX}.
              </p>
            )}
          </div>
          <div className="register-field">
            <label htmlFor="enrollmentNumber">
              Matrícula <span className="register-optional">(opcional)</span>
              <input id="enrollmentNumber" inputMode="numeric" maxLength={20}
                value={data.enrollmentNumber ?? ""}
                onChange={(event) => update("enrollmentNumber", event.target.value)}
                {...errorProps("enrollmentNumber", "enrollment-hint")} />
            </label>
            <FieldError id="enrollmentNumber-error" text={fieldErrors.enrollmentNumber} />
            {!fieldErrors.enrollmentNumber && <p id="enrollment-hint" className="field-hint">Informe somente os números da matrícula.</p>}
          </div>
          <div className="register-field">
            <label htmlFor="entryTerm">
              Semestre de ingresso <span className="register-optional">(opcional)</span>
              <input id="entryTerm" placeholder="2026-1" maxLength={6}
                value={data.entryTerm ?? ""}
                onChange={(event) => update("entryTerm", event.target.value)}
                {...errorProps("entryTerm", "entry-term-hint")} />
            </label>
            <FieldError id="entryTerm-error" text={fieldErrors.entryTerm} />
            {!fieldErrors.entryTerm && <p id="entry-term-hint" className="field-hint">Use AAAA-1 ou AAAA-2.</p>}
          </div>
        </fieldset>

        {state.status === "error" && (
          <p role="alert" className="notice danger">
            {state.message}
          </p>
        )}

        <div className="register-actions">
          <button type="submit" disabled={busy}>
            {busy ? "Aguarde…" : "Criar conta"}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={onBackToLogin}
          >
            Já tenho conta
          </button>
        </div>
      </form>
    </AccountLayout>
  );
}
