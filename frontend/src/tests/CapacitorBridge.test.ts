import { describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { DEFAULT_RENDER_API_URL, resolveApiBaseUrl } from '../services/capacitorBridge';

describe('Capacitor Bridge & API Base URL', () => {
  it('usa VITE_API_URL configurada para produção na Web e no Android', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    expect(resolveApiBaseUrl('https://respira-backend.onrender.com/')).toBe(
      'https://respira-backend.onrender.com'
    );
  });

  it('mantém fallback localhost:3333 em desenvolvimento Web quando VITE_API_URL está vazia', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    expect(resolveApiBaseUrl('')).toBe('http://localhost:3333');
  });

  it('força URL da Render no app nativo Android quando VITE_API_URL está vazia ou aponta para localhost', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    expect(resolveApiBaseUrl('')).toBe(DEFAULT_RENDER_API_URL);
    expect(resolveApiBaseUrl('http://localhost:3333')).toBe(DEFAULT_RENDER_API_URL);
    expect(resolveApiBaseUrl('http://127.0.0.1:3333')).toBe(DEFAULT_RENDER_API_URL);
    expect(resolveApiBaseUrl('https://meu-respira.onrender.com/')).toBe(
      'https://meu-respira.onrender.com'
    );
  });
});
