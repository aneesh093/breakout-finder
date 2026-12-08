// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../App';
it('light theme overrides a dark phone setting', async () => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener() {}, removeEventListener() {} }) as never;
  globalThis.fetch = vi.fn(async () => new Response('{}', { status: 404 })) as never;
  window.history.pushState({}, '', '/settings');
  render(<App />);
  const light = await screen.findByRole('button', { name: /light/i });
  fireEvent.click(light);
  expect(document.documentElement.classList.contains('dark')).toBe(false);
});
