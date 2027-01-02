import { useId, useState } from 'react';
import { ScientificCalculator } from './ScientificCalculator';
import { ProgrammerCalculator } from './ProgrammerCalculator';
import { UnitConverter } from './UnitConverter';
import { MathUtilities } from './MathUtilities';
import { ComplexCalculator, EquationSolver } from './EquationTools';

const TABS = [
  { id: 'scientific', label: 'Scientific', Component: ScientificCalculator },
  { id: 'programmer', label: 'Programmer', Component: ProgrammerCalculator },
  { id: 'units', label: 'Units', Component: UnitConverter },
  { id: 'utilities', label: 'Math tools', Component: MathUtilities },
  { id: 'complex', label: 'Complex', Component: ComplexCalculator },
  { id: 'equations', label: 'Equations', Component: EquationSolver },
] as const;
type TabId = (typeof TABS)[number]['id'];

/**
 * All six tools stay mounted and are only hidden when inactive, so switching tabs
 * (or minimising the floating panel) never loses what the student typed.
 */
export function CalculatorPanel() {
  const [active, setActive] = useState<TabId>('scientific');
  const base = useId();
  return (
    <div className="text-slate-900">
      <div role="tablist" aria-label="Calculator tools" className="mb-3 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`${base}-tab-${t.id}`}
            aria-selected={active === t.id}
            aria-controls={`${base}-panel-${t.id}`}
            onClick={() => setActive(t.id)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
              active === t.id ? 'border-brand-700 text-brand-text' : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {TABS.map(({ id, Component }) => (
        <div key={id} role="tabpanel" id={`${base}-panel-${id}`} aria-labelledby={`${base}-tab-${id}`} hidden={active !== id}>
          <Component />
        </div>
      ))}
    </div>
  );
}

export function CalculatorPage() {
  return (
    <main className="mx-auto max-w-2xl p-4">
      <p className="eyebrow">Tools</p>
      <h1 className="mb-4 mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Calculator</h1>
      <CalculatorPanel />
    </main>
  );
}
