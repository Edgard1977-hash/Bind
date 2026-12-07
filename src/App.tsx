import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type PanInfo,
} from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { ActionSheet } from './components/ActionSheet';
import { StarIcon } from './components/StarIcon';
import type { StarTransaction, WalletFilter, WalletTab } from './types/wallet';
import {
  formatStars,
  formatTransactionTime,
  initTelegramMiniApp,
  triggerHaptic,
} from './utils/telegram';

const STORAGE_KEY_BALANCE = 'tg_stars_wallet_balance_v2';
const STORAGE_KEY_TXS = 'tg_stars_wallet_txs_v2';
const STORAGE_KEY_HIDDEN = 'tg_stars_wallet_hidden_v2';

const TOPUP_PRESETS = [100, 250, 500, 1000];

export default function App() {
  const user = useMemo(() => initTelegramMiniApp(), []);
  const prefersReducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<WalletTab>('home');
  const pagerRef = useRef<HTMLDivElement>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const x = useMotionValue(0);
  const activeTabRef = useRef<WalletTab>('home');
  activeTabRef.current = activeTab;

  const [balance, setBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_BALANCE);
      if (saved !== null) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return 0;
  });

  const [transactions, setTransactions] = useState<StarTransaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TXS);
      if (saved) {
        const parsed = JSON.parse(saved) as StarTransaction[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [isBalanceHidden, setIsBalanceHidden] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_HIDDEN) === 'true';
    } catch {
      return false;
    }
  });

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [filter, setFilter] = useState<WalletFilter>('all');

  const [activeSheet, setActiveSheet] = useState<'topup' | 'send' | 'profile' | null>(
    null
  );
  const [selectedTx, setSelectedTx] = useState<StarTransaction | null>(null);

  const [topupAmount, setTopupAmount] = useState<string>('');
  const [recipient, setRecipient] = useState<string>('');
  const [sendAmount, setSendAmount] = useState<string>('');
  const [sendError, setSendError] = useState<string>('');
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BALANCE, String(balance));
    } catch {
      // Ignore
    }
  }, [balance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(transactions));
    } catch {
      // Ignore
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HIDDEN, String(isBalanceHidden));
    } catch {
      // Ignore
    }
  }, [isBalanceHidden]);

  const filteredTransactions = useMemo(() => {
    if (filter === 'all') return transactions;
    return transactions.filter((tx) => tx.direction === filter);
  }, [transactions, filter]);

  const yieldStats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    const incomingTxs: StarTransaction[] = [];

    for (const tx of transactions) {
      if (tx.direction === 'in') {
        totalIn += tx.amount;
        incomingTxs.push(tx);
      } else {
        totalOut += tx.amount;
      }
    }

    return {
      totalIn,
      totalOut,
      net: totalIn - totalOut,
      incomingTxs,
    };
  }, [transactions]);

  const userInitials = useMemo(() => {
    const first = user.firstName?.charAt(0) ?? '';
    const second = user.lastName?.charAt(0) ?? '';
    return `${first}${second}`.toUpperCase();
  }, [user.firstName, user.lastName]);

  useEffect(() => {
    const el = pagerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setPageWidth(width);
        x.set(activeTabRef.current === 'home' ? 0 : -width);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [x]);

  useEffect(() => {
    if (pageWidth <= 0) return;
    const targetX = activeTab === 'home' ? 0 : -pageWidth;
    if (prefersReducedMotion) {
      x.set(targetX);
      return;
    }
    const controls = animate(x, targetX, {
      type: 'spring',
      stiffness: 380,
      damping: 38,
      mass: 0.85,
    });
    return () => controls.stop();
  }, [activeTab, pageWidth, prefersReducedMotion, x]);

  const handleToggleBalanceVisibility = () => {
    triggerHaptic('selection');
    setIsBalanceHidden((prev) => !prev);
  };

  const handleTabChange = (tab: WalletTab) => {
    if (tab === activeTab) return;
    triggerHaptic('selection');
    setActiveTab(tab);
  };

  const handlePagerDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (pageWidth <= 0) return;
    const threshold = pageWidth * 0.22;
    const velocityThreshold = 280;

    if (
      activeTab === 'home' &&
      (info.offset.x < -threshold || info.velocity.x < -velocityThreshold)
    ) {
      triggerHaptic('selection');
      setActiveTab('yield');
      return;
    }

    if (
      activeTab === 'yield' &&
      (info.offset.x > threshold || info.velocity.x > velocityThreshold)
    ) {
      triggerHaptic('selection');
      setActiveTab('home');
      return;
    }

    const targetX = activeTab === 'home' ? 0 : -pageWidth;
    if (prefersReducedMotion) {
      x.set(targetX);
      return;
    }
    animate(x, targetX, {
      type: 'spring',
      stiffness: 380,
      damping: 38,
      mass: 0.85,
    });
  };

  const handleOpenTopup = () => {
    triggerHaptic('light');
    setTopupAmount('');
    setActiveSheet('topup');
  };

  const handleOpenSend = () => {
    triggerHaptic('light');
    setSendError('');
    setSendAmount('');
    setActiveSheet('send');
  };

  const handleConfirmTopup = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Math.floor(Number(topupAmount));
    if (!Number.isFinite(numeric) || numeric <= 0) {
      triggerHaptic('error');
      return;
    }

    const newTx: StarTransaction = {
      id: `tx_${Date.now()}`,
      direction: 'in',
      title: 'Пополнение Stars',
      subtitle: 'Пополнение',
      amount: numeric,
      createdAt: new Date().toISOString(),
    };

    setBalance((prev) => prev + numeric);
    setTransactions((prev) => [newTx, ...prev]);
    triggerHaptic('success');
    setActiveSheet(null);
  };

  const handleConfirmSend = (e: FormEvent) => {
    e.preventDefault();
    const cleanRecipient = recipient.trim();
    const numeric = Math.floor(Number(sendAmount));

    if (!cleanRecipient) {
      setSendError('Укажите @username получателя');
      triggerHaptic('error');
      return;
    }

    if (!Number.isFinite(numeric) || numeric <= 0) {
      setSendError('Введите сумму больше нуля');
      triggerHaptic('error');
      return;
    }

    if (numeric > balance) {
      setSendError('Недостаточно Stars на балансе');
      triggerHaptic('error');
      return;
    }

    const formattedHandle = cleanRecipient.startsWith('@')
      ? cleanRecipient
      : `@${cleanRecipient}`;

    const newTx: StarTransaction = {
      id: `tx_${Date.now()}`,
      direction: 'out',
      title: `Вывод на ${formattedHandle}`,
      subtitle: 'Вывод',
      amount: numeric,
      counterparty: formattedHandle,
      createdAt: new Date().toISOString(),
    };

    setBalance((prev) => prev - numeric);
    setTransactions((prev) => [newTx, ...prev]);
    setRecipient('');
    setSendError('');
    triggerHaptic('success');
    setActiveSheet(null);
  };

  const handleCopyId = async () => {
    if (user.id === null) return;
    try {
      await navigator.clipboard.writeText(String(user.id));
      triggerHaptic('success');
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      triggerHaptic('error');
    }
  };

  const handleClearData = () => {
    triggerHaptic('medium');
    setBalance(0);
    setTransactions([]);
    setIsBalanceHidden(false);
    setActiveSheet(null);
  };

  const isAnySheetOpen = activeSheet !== null || selectedTx !== null;

  const bounceTapProps = prefersReducedMotion
    ? {}
    : {
        whileTap: { scale: 0.95 },
        transition: {
          type: 'spring' as const,
          stiffness: 520,
          damping: 16,
          mass: 0.55,
        },
      };

  const currentPageUrl =
    typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <div className="min-h-[100dvh] bg-black text-white flex flex-col">
      <main className="w-full max-w-5xl mx-auto flex-1 pt-safe pb-safe flex flex-col">
        {/* Top bar: 44px avatar with 2px white border + 2 44px rounded-full pills */}
        <header className="flex items-center justify-between gap-1.5 px-4 sm:px-8 pt-2 pb-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <motion.button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('profile');
              }}
              aria-label="Открыть профиль"
              {...bounceTapProps}
              className="w-11 h-11 flex items-center justify-center rounded-full shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            >
              <span className="w-11 h-11 rounded-full overflow-hidden bg-[#18181B] border-2 border-white flex items-center justify-center">
                {!avatarFailed && user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.firstName ?? 'Профиль'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : userInitials ? (
                  <span className="font-sf-rounded text-[15px] font-semibold text-white">
                    {userInitials}
                  </span>
                ) : (
                  <User className="w-[22px] h-[22px] text-zinc-300" />
                )}
              </span>
            </motion.button>

            <nav
              className="flex items-center gap-1.5 sm:gap-2"
              aria-label="Разделы кошелька"
            >
              <motion.button
                type="button"
                onClick={() => handleTabChange('home')}
                aria-current={activeTab === 'home' ? 'page' : undefined}
                {...bounceTapProps}
                className={`h-11 px-3.5 sm:px-4 rounded-full text-[14px] sm:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  activeTab === 'home'
                    ? 'bg-white text-black'
                    : 'bg-[#27272A] text-zinc-300 hover:bg-[#323236]'
                }`}
              >
                Главная
              </motion.button>

              <motion.button
                type="button"
                onClick={() => handleTabChange('yield')}
                aria-current={activeTab === 'yield' ? 'page' : undefined}
                {...bounceTapProps}
                className={`h-11 px-3.5 sm:px-4 rounded-full text-[14px] sm:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  activeTab === 'yield'
                    ? 'bg-white text-black'
                    : 'bg-[#27272A] text-zinc-300 hover:bg-[#323236]'
                }`}
              >
                Доходность
              </motion.button>
            </nav>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 -mr-1.5">
            <motion.a
              href={currentPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerHaptic('light')}
              aria-label="Открыть в новой вкладке"
              title="Открыть в новой вкладке"
              {...bounceTapProps}
              className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-full text-zinc-500 hover:text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              <ExternalLink className="w-[18px] h-[18px]" />
            </motion.a>

            <motion.button
              type="button"
              onClick={handleToggleBalanceVisibility}
              aria-label={isBalanceHidden ? 'Показать баланс' : 'Скрыть баланс'}
              {...bounceTapProps}
              className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center rounded-full text-zinc-500 hover:text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
            >
              {isBalanceHidden ? (
                <EyeOff className="w-[19px] h-[19px]" />
              ) : (
                <Eye className="w-[19px] h-[19px]" />
              )}
            </motion.button>
          </div>
        </header>

        {/* Horizontal swipeable screen pager */}
        <div
          ref={pagerRef}
          className="w-full flex-1 overflow-x-hidden touch-pan-y flex"
        >
          <motion.div
            style={{
              x,
              width: pageWidth > 0 ? pageWidth * 2 : '200%',
            }}
            drag={isAnySheetOpen ? false : 'x'}
            dragDirectionLock
            dragConstraints={{ left: pageWidth > 0 ? -pageWidth : 0, right: 0 }}
            dragElastic={0.14}
            dragMomentum={false}
            onDragEnd={handlePagerDragEnd}
            className="flex items-start min-h-full"
          >
            {/* Screen 1: Главная */}
            <div
              style={{ width: pageWidth > 0 ? pageWidth : '50%' }}
              className="shrink-0 px-5 sm:px-8 mt-5 lg:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start"
              aria-hidden={activeTab !== 'home'}
            >
            {/* Left Column: Left-aligned SF Rounded Balance + Attached Star Icon + Wider 100% Rounded Borderless Actions */}
            <section className="lg:col-span-5" aria-label="Баланс кошелька">
              <p className="text-[13px] font-medium text-zinc-500 mb-2">
                Баланс
              </p>

              <div className="flex items-center justify-start gap-2.5">
                <span className="font-sf-rounded text-[50px] sm:text-[58px] font-bold tracking-[-0.03em] leading-none text-white tabular-nums select-none">
                  {isBalanceHidden ? '••••' : formatStars(balance)}
                </span>
                <StarIcon
                  className="h-[40px] sm:h-[46px] w-auto translate-y-[1px]"
                  alt="Telegram Stars"
                />
              </div>

              {/* Wider 100% rounded buttons, no borders */}
              <div className="mt-8 grid grid-cols-2 gap-3 w-full">
                <motion.button
                  type="button"
                  onClick={handleOpenTopup}
                  {...bounceTapProps}
                  className="min-h-[52px] px-7 py-3.5 rounded-full bg-white text-black font-semibold text-[15px] flex items-center justify-center gap-2 hover:bg-zinc-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <Plus className="w-[18px] h-[18px] stroke-[2.4]" />
                  <span>Пополнить</span>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={handleOpenSend}
                  {...bounceTapProps}
                  className="min-h-[52px] px-7 py-3.5 rounded-full bg-[#27272A] text-white font-medium text-[15px] flex items-center justify-center gap-2 hover:bg-[#323236] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                >
                  <ArrowUpRight className="w-[18px] h-[18px] stroke-[2]" />
                  <span>Вывести</span>
                </motion.button>
              </div>
            </section>

            {/* Right Column / Below Balance: Minimalist Transaction History */}
            <section className="lg:col-span-7" aria-label="История операций">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-[15px] font-medium text-zinc-400">
                  История
                </h2>

                <div
                  className="flex items-center gap-2 w-full sm:w-auto"
                  role="tablist"
                  aria-label="Фильтр операций"
                >
                  {(
                    [
                      { id: 'all', label: 'Все' },
                      { id: 'in', label: 'Пополнения' },
                      { id: 'out', label: 'Списания' },
                    ] as const
                  ).map((tab) => {
                    const isActive = filter === tab.id;
                    return (
                      <motion.button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => {
                          triggerHaptic('selection');
                          setFilter(tab.id);
                        }}
                        {...bounceTapProps}
                        className={`flex-1 sm:flex-initial min-h-[38px] px-5 py-1.5 text-[13px] font-medium rounded-full transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${
                          isActive
                            ? 'bg-white text-black'
                            : 'bg-[#27272A] text-zinc-300 hover:bg-[#323236]'
                        }`}
                      >
                        {tab.label}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="py-12 border-t border-white/[0.08] text-left">
                  <p className="text-[14px] text-zinc-500">
                    Операций пока нет
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {filteredTransactions.map((tx) => {
                    const isIncoming = tx.direction === 'in';
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSelectedTx(tx);
                        }}
                        className="w-full min-h-[64px] py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors rounded-2xl px-2 -mx-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-[#18181B] flex items-center justify-center shrink-0">
                            {isIncoming ? (
                              <ArrowDownLeft className="w-4 h-4 text-amber-300" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4 text-zinc-400" />
                            )}
                          </span>

                          <div className="min-w-0">
                            <p className="text-[15px] font-medium text-white truncate">
                              {tx.title}
                            </p>
                            <p className="text-[12px] text-zinc-500 truncate mt-0.5">
                              {tx.subtitle} · {formatTransactionTime(tx.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`font-sf-rounded text-[16px] font-semibold tabular-nums ${
                              isIncoming ? 'text-white' : 'text-zinc-400'
                            }`}
                          >
                            {isBalanceHidden
                              ? '•••'
                              : `${isIncoming ? '+' : '−'}${formatStars(tx.amount)}`}
                          </span>
                          <StarIcon className="h-4 w-auto" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
            </div>

            {/* Screen 2: Доходность */}
            <div
              style={{ width: pageWidth > 0 ? pageWidth : '50%' }}
              className="shrink-0 px-5 sm:px-8 mt-5 lg:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start"
              aria-hidden={activeTab !== 'yield'}
            >
            <section className="lg:col-span-5" aria-label="Сводка доходности">
              <p className="text-[13px] font-medium text-zinc-500 mb-2">
                Чистый итог
              </p>

              <div className="flex items-center justify-start gap-2.5">
                <span className="font-sf-rounded text-[50px] sm:text-[58px] font-bold tracking-[-0.03em] leading-none text-white tabular-nums select-none">
                  {isBalanceHidden
                    ? '••••'
                    : `${yieldStats.net > 0 ? '+' : ''}${formatStars(yieldStats.net)}`}
                </span>
                <StarIcon
                  className="h-[40px] sm:h-[46px] w-auto translate-y-[1px]"
                  alt="Telegram Stars"
                />
              </div>

              <div className="mt-8 divide-y divide-white/[0.08] border-t border-b border-white/[0.08] max-w-[360px]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-[14px] text-zinc-400">Поступило</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-sf-rounded text-[16px] font-semibold text-white tabular-nums">
                      {isBalanceHidden ? '•••' : formatStars(yieldStats.totalIn)}
                    </span>
                    <StarIcon className="h-4 w-auto" />
                  </div>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-[14px] text-zinc-400">Списано</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-sf-rounded text-[16px] font-semibold text-zinc-400 tabular-nums">
                      {isBalanceHidden ? '•••' : formatStars(yieldStats.totalOut)}
                    </span>
                    <StarIcon className="h-4 w-auto" />
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-7" aria-label="Поступления">
              <h2 className="text-[15px] font-medium text-zinc-400 mb-3">
                Поступления
              </h2>

              {yieldStats.incomingTxs.length === 0 ? (
                <div className="py-12 border-t border-white/[0.08] text-left">
                  <p className="text-[14px] text-zinc-500">
                    Поступлений пока нет
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                  {yieldStats.incomingTxs.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSelectedTx(tx);
                      }}
                      className="w-full min-h-[64px] py-3.5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors rounded-2xl px-2 -mx-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-[#18181B] flex items-center justify-center shrink-0">
                          <ArrowDownLeft className="w-4 h-4 text-amber-300" />
                        </span>

                        <div className="min-w-0">
                          <p className="text-[15px] font-medium text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-[12px] text-zinc-500 truncate mt-0.5">
                            {formatTransactionTime(tx.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-sf-rounded text-[16px] font-semibold text-white tabular-nums">
                          {isBalanceHidden ? '•••' : `+${formatStars(tx.amount)}`}
                        </span>
                        <StarIcon className="h-4 w-auto" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Top Up Sheet */}
      <ActionSheet
        open={activeSheet === 'topup'}
        onClose={() => setActiveSheet(null)}
        title="Пополнить баланс"
      >
        <form onSubmit={handleConfirmTopup} className="space-y-5">
          <div>
            <label
              htmlFor="topup-input"
              className="block text-[12px] text-zinc-500 mb-2"
            >
              Количество Stars
            </label>
            <div className="flex items-center gap-3 bg-[#18181B] rounded-2xl px-4 py-3">
              <input
                id="topup-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent font-sf-rounded text-[28px] font-bold text-white tabular-nums focus:outline-none placeholder:text-zinc-600"
              />
              <StarIcon className="h-7 w-auto" />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {TOPUP_PRESETS.map((preset) => {
              const active = Number(topupAmount) === preset;
              return (
                <motion.button
                  key={preset}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setTopupAmount(String(preset));
                  }}
                  {...bounceTapProps}
                  className={`min-h-[44px] rounded-full font-sf-rounded text-[14px] font-semibold tabular-nums transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-black'
                      : 'bg-[#27272A] text-zinc-300 hover:bg-[#323236]'
                  }`}
                >
                  {formatStars(preset)}
                </motion.button>
              );
            })}
          </div>

          <motion.button
            type="submit"
            {...bounceTapProps}
            className="w-full min-h-[52px] px-6 rounded-full bg-white text-black font-semibold text-[15px] hover:bg-zinc-200 transition-colors"
          >
            Пополнить
          </motion.button>
        </form>
      </ActionSheet>

      {/* Withdraw Stars Sheet */}
      <ActionSheet
        open={activeSheet === 'send'}
        onClose={() => setActiveSheet(null)}
        title="Вывести Stars"
      >
        <form onSubmit={handleConfirmSend} className="space-y-4">
          <div>
            <label
              htmlFor="send-recipient"
              className="block text-[12px] text-zinc-500 mb-2"
            >
              Аккаунт в Telegram
            </label>
            <input
              id="send-recipient"
              type="text"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                if (sendError) setSendError('');
              }}
              placeholder="@username"
              className="w-full min-h-[48px] bg-[#18181B] rounded-2xl px-4 text-[15px] text-white placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="send-amount" className="text-[12px] text-zinc-500">
                Сумма
              </label>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSendAmount(String(balance));
                  if (sendError) setSendError('');
                }}
                className="text-[12px] text-zinc-400 hover:text-white transition-colors tabular-nums"
              >
                Доступно: {formatStars(balance)}
              </button>
            </div>
            <div className="flex items-center gap-3 bg-[#18181B] rounded-2xl px-4 py-3">
              <input
                id="send-amount"
                type="number"
                inputMode="numeric"
                min={1}
                max={balance}
                value={sendAmount}
                onChange={(e) => {
                  setSendAmount(e.target.value);
                  if (sendError) setSendError('');
                }}
                placeholder="0"
                className="w-full bg-transparent font-sf-rounded text-[28px] font-bold text-white tabular-nums focus:outline-none placeholder:text-zinc-600"
              />
              <StarIcon className="h-7 w-auto" />
            </div>
          </div>

          {sendError && (
            <p className="text-[13px] text-red-400" role="alert">
              {sendError}
            </p>
          )}

          <motion.button
            type="submit"
            {...bounceTapProps}
            className="w-full min-h-[52px] px-6 rounded-full bg-white text-black font-semibold text-[15px] hover:bg-zinc-200 transition-colors mt-2"
          >
            Вывести
          </motion.button>
        </form>
      </ActionSheet>

      {/* Profile Sheet */}
      <ActionSheet
        open={activeSheet === 'profile'}
        onClose={() => setActiveSheet(null)}
        title="Аккаунт"
      >
        <div className="space-y-5">
          <div className="flex items-center gap-3.5">
            <span className="w-14 h-14 rounded-full overflow-hidden bg-[#18181B] border-2 border-white flex items-center justify-center shrink-0">
              {!avatarFailed && user.photoUrl ? (
                <img
                  src={user.photoUrl}
                  alt={user.firstName ?? 'Профиль'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : userInitials ? (
                <span className="font-sf-rounded text-base font-semibold text-white">
                  {userInitials}
                </span>
              ) : (
                <User className="w-6 h-6 text-zinc-300" />
              )}
            </span>

            <div className="min-w-0">
              {user.firstName ? (
                <>
                  <p className="text-[17px] font-semibold text-white truncate">
                    {[user.firstName, user.lastName].filter(Boolean).join(' ')}
                  </p>
                  {user.username && (
                    <p className="text-[13px] text-zinc-400 truncate">
                      @{user.username}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-[15px] text-zinc-400">
                  Откройте приложение в Telegram
                </p>
              )}
            </div>
          </div>

          <div className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08]">
            {user.id !== null && (
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-[13px] text-zinc-500">Telegram ID</span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="min-h-[36px] flex items-center gap-2 text-[14px] font-medium text-white tabular-nums hover:text-zinc-300 transition-colors"
                >
                  <span>{user.id}</span>
                  {copiedId ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                </button>
              </div>
            )}

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-[13px] text-zinc-500">Баланс Stars</span>
              <div className="flex items-center gap-1.5">
                <span className="font-sf-rounded text-[15px] font-semibold text-white tabular-nums">
                  {formatStars(balance)}
                </span>
                <StarIcon className="h-4 w-auto" />
              </div>
            </div>
          </div>

          {(balance > 0 || transactions.length > 0) && (
            <motion.button
              type="button"
              onClick={handleClearData}
              {...bounceTapProps}
              className="w-full min-h-[46px] rounded-full bg-[#27272A] text-zinc-200 hover:bg-[#323236] hover:text-white text-[14px] font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Очистить историю</span>
            </motion.button>
          )}
        </div>
      </ActionSheet>

      {/* Transaction Details Sheet */}
      <ActionSheet
        open={selectedTx !== null}
        onClose={() => setSelectedTx(null)}
        title="Детали операции"
      >
        {selectedTx && (
          <div className="space-y-5">
            <div className="flex items-center justify-start gap-2.5 py-2">
              <span className="font-sf-rounded text-[36px] font-bold tracking-[-0.02em] leading-none text-white tabular-nums">
                {selectedTx.direction === 'in' ? '+' : '−'}
                {formatStars(selectedTx.amount)}
              </span>
              <StarIcon className="h-8 w-auto" />
            </div>

            <div className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08] text-[14px]">
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-zinc-500">Операция</span>
                <span className="text-white font-medium text-right">
                  {selectedTx.title}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-zinc-500">Тип</span>
                <span className="text-zinc-200 text-right">
                  {selectedTx.subtitle}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <span className="text-zinc-500">Время</span>
                <span className="text-zinc-200 tabular-nums text-right">
                  {formatTransactionTime(selectedTx.createdAt)}
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSelectedTx(null);
              }}
              {...bounceTapProps}
              className="w-full min-h-[46px] rounded-full bg-white text-black font-semibold text-[15px] hover:bg-zinc-200 transition-colors"
            >
              Готово
            </motion.button>
          </div>
        )}
      </ActionSheet>
    </div>
  );
}
