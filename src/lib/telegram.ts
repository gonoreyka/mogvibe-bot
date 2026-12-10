export interface TelegramUserInfo {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}

interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    user?: TelegramUserInfo;
    start_param?: string;
  };
  colorScheme?: 'light' | 'dark';
  ready: () => void;
  expand: () => void;
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  openTelegramLink?: (url: string) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function initTelegramWebApp(): {
  isTelegram: boolean;
  initData: string;
  tgUser: TelegramUserInfo | null;
} {
  if (typeof window === 'undefined') {
    return { isTelegram: false, initData: '', tgUser: null };
  }
  const wa = window.Telegram?.WebApp;
  if (wa && wa.initData) {
    try {
      wa.ready();
      wa.expand();
    } catch {
      // Ignore outside Telegram client
    }
    return {
      isTelegram: true,
      initData: wa.initData,
      tgUser: wa.initDataUnsafe?.user ?? null,
    };
  }
  return { isTelegram: false, initData: '', tgUser: null };
}

export function triggerHaptic(kind: 'light' | 'medium' | 'success' | 'selection'): void {
  if (typeof window === 'undefined') return;
  const wa = window.Telegram?.WebApp;
  if (!wa?.initData || !wa.HapticFeedback) return;
  const hf = wa.HapticFeedback;
  try {
    if (kind === 'selection') hf.selectionChanged();
    else if (kind === 'success') hf.notificationOccurred('success');
    else hf.impactOccurred(kind);
  } catch {
    // No-op outside Telegram
  }
}
