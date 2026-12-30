import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

// Tangkap event install secara global sejak awal agar tidak terlewat sebelum modal/komponen terbuka
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    cachedPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    cachedPrompt = null;
    notifyListeners();
  });
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    Boolean(nav.standalone)
  );
}

function detectIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

export function usePwaInstall() {
  const [canPrompt, setCanPrompt] = useState<boolean>(() => cachedPrompt !== null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [isIos] = useState<boolean>(() => detectIos());

  useEffect(() => {
    const sync = () => {
      setCanPrompt(cachedPrompt !== null);
      setIsInstalled(detectStandalone());
    };
    listeners.add(sync);

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMqChange = () => setIsInstalled(detectStandalone());
    if (mq.addEventListener) {
      mq.addEventListener('change', onMqChange);
    }

    const onInstalled = () => {
      setIsInstalled(true);
      setCanPrompt(false);
    };
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      listeners.delete(sync);
      if (mq.removeEventListener) {
        mq.removeEventListener('change', onMqChange);
      }
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!cachedPrompt) return 'unavailable';
    try {
      await cachedPrompt.prompt();
      const choice = await cachedPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        cachedPrompt = null;
        notifyListeners();
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return {
    canPrompt,
    isInstalled,
    isIos,
    promptInstall,
  };
}
