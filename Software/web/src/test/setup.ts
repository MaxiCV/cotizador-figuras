import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
import { serveExample } from './server';

// Las esperas suman la pausa al escribir y el reintento: un equipo lento necesita más que el segundo habitual.
configure({ asyncUtilTimeout: 3000 });
window.scrollTo = vi.fn();
Element.prototype.scrollIntoView = vi.fn();

beforeEach(() => {
  serveExample();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
