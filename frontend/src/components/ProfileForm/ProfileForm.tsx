import "./ProfileForm.css";
import { useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import type { ProfileInput } from "../../services/academic";
import type { Profile } from "../../services/api";
export function ProfileForm({
  user,
  profile,
  busy,
  save,
}: {
  user: User;
  profile: Profile | null;
  busy: boolean;
  save: (profile: ProfileInput) => Promise<void>;
}) {
  const [course, setCourse] = useState(
    profile?.course || "Ciência da Computação",
  );
  const [displayName, setDisplayName] = useState("");
  const [period, setPeriod] = useState(profile?.period || 1);
  const [enrollmentNumber, setEnrollmentNumber] = useState(profile?.enrollmentNumber ?? "");
  const [entryTerm, setEntryTerm] = useState(profile?.entryTerm ?? "");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (course.trim()) void save({
      course: course.trim(),
      period,
      displayName: profile?.displayName ? undefined : displayName.trim(),
      enrollmentNumber: enrollmentNumber.trim(),
      entryTerm: entryTerm.trim(),
    });
  }
  return (
    <form className="panel profile-form" onSubmit={submit}>
      <div className="profile-identity">
        {profile?.displayName && <strong>{profile.displayName}</strong>}
        <p>{user.email}</p>
      </div>
      <div className="profile-fields">
        {!profile?.displayName && <label htmlFor="profile-name">
          Nome completo
          <input id="profile-name" autoComplete="name" value={displayName}
            onChange={(event) => setDisplayName(event.target.value)} maxLength={100} />
        </label>}
        <label htmlFor="course">
          Curso
          <input
            id="course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            required
            maxLength={100}
          />
        </label>
        <label htmlFor="period">
          Período atual
          <input
            id="period"
            type="number"
            min={1}
            max={20}
            step={1}
            value={period}
            onChange={(e) => setPeriod(Number(e.target.value))}
            required
          />
        </label>
        <label htmlFor="profile-enrollment">
          Matrícula (opcional)
          <input id="profile-enrollment" inputMode="numeric" pattern="[0-9]{1,20}"
            title="Use até 20 dígitos" maxLength={20} value={enrollmentNumber}
            onChange={(event) => setEnrollmentNumber(event.target.value)} />
        </label>
        <label htmlFor="profile-entry-term">
          Semestre de ingresso (opcional)
          <input id="profile-entry-term" pattern="[1-9][0-9]{3}-[12]"
            title="Use AAAA-1 ou AAAA-2" placeholder="2026-1" maxLength={6} value={entryTerm}
            onChange={(event) => setEntryTerm(event.target.value)} />
        </label>
      </div>
      <button disabled={busy} type="submit">
        {busy
          ? "Salvando…"
          : profile
            ? "Salvar alterações"
            : "Salvar perfil e continuar"}
      </button>
    </form>
  );
}
