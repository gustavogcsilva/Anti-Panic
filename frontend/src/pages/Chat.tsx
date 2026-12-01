import { AppHeader } from '../components/layout/AppHeader';
import { FriendChatPanel } from '../components/chat/FriendChatPanel';

export function Chat() {
  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-gradient-to-b from-calm-50 via-white to-calm-100/60">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-3xl flex-1 min-h-0 flex-col px-2.5 py-2.5 sm:px-5 sm:py-4">
        <FriendChatPanel />
      </main>
    </div>
  );
}
