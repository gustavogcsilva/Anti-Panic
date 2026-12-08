import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import { AuthProvider } from '../contexts/AuthContext';
import { Register } from '../pages/Register';
import { api } from '../services/api';
import type { NeuralGraphResponse } from '../types';

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: height });
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function buildGraphForDeepLink(): NeuralGraphResponse {
  const now = new Date().toISOString();
  return {
    nodes: [
      {
        id: 'node-habit-a',
        userId: 'user-a',
        type: 'HABIT',
        label: 'Caminhada Matinal',
        description: 'Rotina matinal',
        intensity: 8,
        metadata: { status: 'confirmed' },
        createdAt: now,
      },
      {
        id: 'node-whatsapp-focus',
        userId: 'user-a',
        type: 'MOOD_CHECK',
        label: 'Restaurante com amigos (WhatsApp)',
        description: 'Chegou bem em casa após o jantar.',
        intensity: 6,
        metadata: {
          status: 'confirmed',
          location: {
            name: 'Restaurante com amigos',
            confirmedBy: 'manual',
          },
        },
        createdAt: now,
      },
    ],
    edges: [],
    links: [],
    meta: {
      totalNodes: 2,
      totalEdges: 0,
      countsByType: { HABIT: 1, TRIGGER: 0, CRISIS: 0, SOLUTION: 0, MOOD_CHECK: 1 },
      firstNodeAt: now,
      lastNodeAt: now,
    },
  };
}

describe('Register (Captcha moderno, Ver Senha, Confirmar Senha) & Deep Link focusNodeId', () => {
  it('valida confirmação de senha em tempo real, botão mostrar/ocultar senha e bloqueio sem checkbox Não sou um robô', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getCaptcha').mockResolvedValue({
      question: 'Confirme que você não é um robô',
      challengeToken: 'payload.sig',
      expiresAt: Date.now() + 600_000,
    });
    const registerSpy = vi.spyOn(api, 'register').mockResolvedValue({
      token: 'jwt-test-token',
      user: {
        id: 'user-1',
        nome: 'Ana Clara',
        email: 'ana@respira.test',
        dataNascimento: '1997-04-10',
        hasPreferences: false,
        onboardingCompleted: false,
        preferences: null,
      },
    });

    setViewport(360, 800);
    const { container } = render(
      <MemoryRouter>
        <AuthProvider>
          <Register />
        </AuthProvider>
      </MemoryRouter>
    );

    // Tema azul-marinho presente e sem desafio matemático de soma
    expect(container.innerHTML).toContain('#060D1F');
    expect(screen.queryByText(/Quanto é/i)).not.toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Criar conta e continuar/i });
    expect(submitBtn).toBeDisabled();

    await user.type(screen.getByLabelText('Nome completo'), 'Ana Clara');
    await user.type(screen.getByLabelText('E-mail'), 'ana@respira.test');
    await user.type(screen.getByLabelText('Data de nascimento'), '1997-04-10');

    const passInput = screen.getByLabelText('Senha');
    const confirmInput = screen.getByLabelText('Confirmar Senha');

    // Alternar mostrar/ocultar senha
    expect(passInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect(passInput).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }));
    expect(passInput).toHaveAttribute('type', 'password');

    // Senhas diferentes -> feedback imediato e submit bloqueado
    await user.type(passInput, 'SenhaForte123');
    await user.type(confirmInput, 'SenhaDiferente');
    expect(screen.getByText(/As senhas não coincidem/i)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Corrige confirmação -> senhas coincidem, mas ainda bloqueado sem "Não sou um robô"
    await user.clear(confirmInput);
    await user.type(confirmInput, 'SenhaForte123');
    expect(screen.getByText(/As senhas coincidem/i)).toBeInTheDocument();
    expect(submitBtn).toBeDisabled();

    // Marca checkbox "Não sou um robô" -> habilita e envia com confirmarSenha + token :human:
    const checkbox = await screen.findByRole('checkbox', { name: 'Não sou um robô' });
    await user.click(checkbox);

    await waitFor(() => {
      expect(submitBtn).toBeEnabled();
    });

    await user.click(submitBtn);
    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledTimes(1);
    });
    const sentPayload = registerSpy.mock.calls[0][0];
    expect(sentPayload.confirmarSenha).toBe('SenhaForte123');
    expect(sentPayload.captchaToken).toContain('payload.sig:human:');
  });

  it('foca automaticamente o nó via deep link focusNodeId (Mobile 360x800 e Desktop 1440x900) e ignora IDs de terceiros', async () => {
    const graph = buildGraphForDeepLink();

    // Desktop 1440x900 com focusNodeId válido do usuário
    setViewport(1440, 900);
    const { unmount } = render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} focusNodeId="node-whatsapp-focus" />
      </MemoryRouter>
    );

    const desktopPanel = await screen.findByTestId('neural-desktop-panel');
    expect(desktopPanel).toHaveTextContent('Restaurante com amigos (WhatsApp)');
    unmount();

    // Mobile 360x800 com focusNodeId válido -> abre Drawer inferior
    setViewport(360, 800);
    const { unmount: unmountMobile } = render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} focusNodeId="node-whatsapp-focus" />
      </MemoryRouter>
    );

    const mobileDrawer = await screen.findByTestId('neural-mobile-drawer');
    expect(mobileDrawer).toHaveTextContent('Restaurante com amigos (WhatsApp)');
    unmountMobile();

    // Isolamento: focusNodeId de outro usuário não existe no grafo e NÃO abre painel nem vaza dados
    setViewport(360, 800);
    render(
      <MemoryRouter>
        <NeuralNetwork3D initialData={graph} focusNodeId="node-de-outro-usuario-999" />
      </MemoryRouter>
    );
    expect(screen.queryByTestId('neural-mobile-drawer')).not.toBeInTheDocument();
  });
});
