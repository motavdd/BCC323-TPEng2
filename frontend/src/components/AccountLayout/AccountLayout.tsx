import "./AccountLayout.css";
import type { ReactNode } from "react";

export function AccountLayout({ title, description, children }: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="account">
      <div className="account-layout">
        <aside className="account-aside" aria-label="MyPlanner">
          <strong className="account-brand">MyPlanner</strong>
          <div className="account-aside-copy">
            <p>Planejamento acadêmico</p>
            <p>Consulte a matriz curricular, acompanhe suas conclusões e organize o próximo semestre.</p>
          </div>
        </aside>
        <section className="account-content" aria-labelledby="account-title">
          <header>
            <h1 id="account-title">{title}</h1>
            {description && <p>{description}</p>}
          </header>
          {children}
        </section>
      </div>
    </main>
  );
}
