import { createContext } from 'react';

/** What the layout tells a page about where it sits. Empty when a page is shown on its own (in tests). */
export const EyebrowContext = createContext<string | null>(null);
