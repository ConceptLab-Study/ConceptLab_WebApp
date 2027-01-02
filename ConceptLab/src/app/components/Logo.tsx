/** The ConceptLab mark from the brand artwork: a hexagonal C over an open book. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0">
      <img src="/brand/mark.png" alt="" width={size} height={size} className="logo-light" />
      <img src="/brand/mark-dark.png" alt="" width={size} height={size} className="logo-dark" />
    </span>
  );
}

/** The two-colour name. It reads as the single word "ConceptLab". */
export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`font-bold tracking-tight text-slate-900 ${className}`}>Concept<span className="text-brand-text">Lab</span></span>;
}
