import type { TelegramUserProfile } from '../types/wallet';

export const STAR_ICON_URL = '/assets/aistudio/IMG_7321_07be8ea2.webp';

interface TelegramWebApp {
  platform?: string;
  initData?: string;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
    };
  };
  HapticFeedback?: {
    impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged?: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function initTelegramMiniApp(): TelegramUserProfile {
  const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;

  if (tg) {
    try {
      tg.ready?.();
      tg.expand?.();
      tg.setHeaderColor?.('#000000');
      tg.setBackgroundColor?.('#000000');
    } catch {
      // Ignore unsupported methods in older WebApp clients
    }
  }

  const tgUser = tg?.initDataUnsafe?.user;
  if (tgUser) {
    return {
      id: tgUser.id,
      firstName: tgUser.first_name ?? null,
      lastName: tgUser.last_name ?? null,
      username: tgUser.username ?? null,
      photoUrl: tgUser.photo_url ?? null,
      isTelegramEnv: true,
    };
  }

  return {
    id: null,
    firstName: null,
    lastName: null,
    username: null,
    photoUrl: null,
    isTelegramEnv: false,
  };
}

const VIBRATION_PATTERNS: Record<
  'light' | 'medium' | 'success' | 'error' | 'selection',
  number | number[]
> = {
  selection: 8,
  light: 12,
  medium: 20,
  success: [12, 35, 18],
  error: [25, 35, 25, 35, 25],
};

export function triggerHaptic(
  kind: 'light' | 'medium' | 'success' | 'error' | 'selection' = 'light'
): void {
  if (typeof window === 'undefined') return;

  const tg = window.Telegram?.WebApp;
  const isNativeTelegram =
    Boolean(tg?.platform && tg.platform !== 'unknown') || Boolean(tg?.initData);

  if (isNativeTelegram && tg?.HapticFeedback) {
    try {
      if (kind === 'selection') {
        tg.HapticFeedback.selectionChanged?.();
      } else if (kind === 'success' || kind === 'error') {
        tg.HapticFeedback.notificationOccurred?.(kind);
      } else {
        tg.HapticFeedback.impactOccurred?.(kind);
      }
    } catch {
      // Ignore Telegram bridge errors
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(VIBRATION_PATTERNS[kind]);
    } catch {
      // Ignore blocked vibration calls
    }
  }
}

export function formatStars(value: number): string {
  const sign = value < 0 ? '−' : '';
  return `${sign}${new Intl.NumberFormat('ru-RU').format(Math.floor(Math.abs(value)))}`;
}

export function formatTransactionTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  const time = date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isToday) return `Сегодня, ${time}`;
  if (isYesterday) return `Вчера, ${time}`;

  const dayMonth = date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
  });
  return `${dayMonth}, ${time}`;
}
