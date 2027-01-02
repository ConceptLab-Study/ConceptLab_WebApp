import { useContext, type ReactNode } from 'react';
import { EyebrowContext } from '../pageContext';

/** The heading block every page starts with: where you are, the title and one short introduction. */
export function PageHeader({ title, intro, eyebrow, children }: { title: string; intro?: ReactNode; eyebrow?: string; children?: ReactNode }) {
  const fromLayout = useContext(EyebrowContext);
  const label = eyebrow ?? fromLayout;
  return (
    <header className="border-b border-slate-200 pb-5">
      {label && <p className="eyebrow">{label}</p>}
      <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h1>
      {intro && <p className="mt-2 max-w-prose text-slate-700">{intro}</p>}
      {children}
    </header>
  );
}
