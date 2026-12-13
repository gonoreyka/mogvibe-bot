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
  openInvoice?: (url: string, callback?: (status: 'paid' | 'cancelled' | 'failed' | 'pending') => void) => void;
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
  // Telegram includes the signed payload in the launch fragment even if the SDK is unavailable.
  const initData = wa?.initData || new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData') || '';
  if (wa && initData) {
    try {
      wa.ready();
      wa.expand();
    } catch {
      // Ignore outside Telegram client
    }
  }
  return {
    isTelegram: Boolean(initData),
    initData,
    tgUser: wa?.initData ? wa.initDataUnsafe?.user ?? null : null,
  };
}

export function openTelegramInvoice(
  url: string
): Promise<'paid' | 'cancelled' | 'failed' | 'pending'> {
  return new Promise((resolve) => {
    const wa = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
    if (wa?.openInvoice) {
      wa.openInvoice(url, (status) => {
        resolve(status);
      });
    } else if (wa?.openTelegramLink) {
      wa.openTelegramLink(url);
      resolve('pending');
    } else if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      resolve('pending');
    } else {
      resolve('failed');
    }
  });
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
