import { AppHeader } from '../components/layout/AppHeader';
import { FriendChatPanel } from '../components/chat/FriendChatPanel';

export function Chat() {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-calm-50 via-white to-calm-100/60">
      <AppHeader />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-2.5 py-3 sm:px-5 sm:py-4 h-[calc(100vh-4rem)]">
        <FriendChatPanel />
      </main>
    </div>
  );
}
