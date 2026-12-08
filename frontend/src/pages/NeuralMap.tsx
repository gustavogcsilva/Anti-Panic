import { Brain } from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';

export function NeuralMap() {
  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-hidden bg-gradient-to-b from-calm-50 via-white to-calm-100/60 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-3 py-4 sm:px-5 sm:py-6">
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-calm-700 dark:text-calm-300">
            <Brain className="h-4 w-4" />
            Rede Neural de Bem-Estar
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100 sm:text-2xl">
            Sua Linha do Tempo Emocional em 3D
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
            Explore como seus hábitos, gatilhos, momentos de pico e soluções se conectam ao longo
            do tempo. Toque em qualquer ponto para ver os detalhes e insights preditivos.
          </p>
        </div>

        <NeuralNetwork3D />
      </main>
    </div>
  );
}
