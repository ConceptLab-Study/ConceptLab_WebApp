import { useId } from 'react';

/** The ConceptLab mark: a lab flask with a small graph of three connected nodes inside it. */
export function Logo({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="shrink-0">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#0d9488" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      <path d="M12.3 6.6h7.4M13.6 6.6v6l-4.7 8.2a2.1 2.1 0 0 0 1.8 3.1h10.6a2.1 2.1 0 0 0 1.8-3.1l-4.7-8.2v-6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 17.4 13.4 21.6M16 17.4l2.6 4.2M13.4 21.6h5.2" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="16" cy="17.4" r="1.5" fill="#fff" />
      <circle cx="13.4" cy="21.6" r="1.5" fill="#fff" />
      <circle cx="18.6" cy="21.6" r="1.5" fill="#fff" />
    </svg>
  );
}
