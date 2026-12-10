import React, { useState } from 'react';
import { ArrowLeft, Check, Zap } from 'lucide-react';
import type { BillingCycle, OneTimeProductId, SubscriptionTier } from '../types';
import {
  ONE_TIME_PRODUCTS,
  SUBSCRIPTION_PLANS,
  TIER_COMPARISON_ROWS,
  getPlanPrice,
} from '../lib/domain';
import {
  getLocalizedComparisonRow,
  getLocalizedOneTime,
  getLocalizedPlan,
  useI18n,
} from '../lib/i18n';
import { triggerHaptic } from '../lib/telegram';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelBolt,
  PixelCrown,
  PixelMascot,
  PixelSparkle,
  PixelStar,
} from './PixelArt';

interface SubscriptionsViewProps {
  currentTier: SubscriptionTier;
  starsBalance: number;
  onActivatePlan: (tier: SubscriptionTier, cycle: BillingCycle) => Promise<void>;
  onBuyOneTime: (itemId: OneTimeProductId) => Promise<void>;
  onBack?: () => void;
}

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  currentTier,
  starsBalance,
  onActivatePlan,
  onBuyOneTime,
  onBack,
}) => {
  const { lang, tr } = useI18n();
  const [cycle, setCycle] = useState<BillingCycle>('month');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handlePlan = async (tier: SubscriptionTier) => {
    setBusyId(tier);
    playPixelSfx(tier === 'free' ? 'tap' : 'levelup');
    triggerHaptic('success');
    if (tier !== 'free') {
      emitPixelBurst('levelup', window.innerWidth * 0.5, window.innerHeight * 0.35, `${tier.toUpperCase()} ON!`);
    }
    try {
      await onActivatePlan(tier, cycle);
    } finally {
      setBusyId(null);
    }
  };

  const handleItem = async (itemId: OneTimeProductId) => {
    setBusyId(itemId);
    playPixelSfx('coin');
    triggerHaptic('success');
    emitPixelBurst('wheel', window.innerWidth * 0.5, window.innerHeight * 0.5, tr('Активировано!', 'Activated!'));
    try {
      await onBuyOneTime(itemId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 px-4 pb-32 pt-3 lg:px-8 lg:pb-28 lg:pt-6">
      {/* Back + Live Stars Balance */}
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
            data-testid="plans-back-btn"
            onClick={() => {
              playPixelSfx('tap');
              onBack();
            }}
            className="pixel-btn inline-flex h-10 items-center gap-2 rounded-xl bg-white px-3.5 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#1B1930] dark:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{tr('Назад', 'Back')}</span>
          </button>
        ) : (
          <div />
        )}
        <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#FFD147]/50 bg-[#141226] px-3.5 py-2 font-mono-num text-xs font-bold text-[#FFD147]">
          <PixelStar className="h-4 w-4" />
          <span>
            {tr('Баланс', 'Balance')}: {starsBalance} ⭐
          </span>
        </div>
      </div>

      {/* Header + Billing Cycle Segmented Control */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFD147]">
            <PixelCrown className="h-4 w-4" />
            <span>
              {tr(
                'Тарифы & Магазин Telegram Stars ⭐',
                'Plans & Telegram Stars Store ⭐'
              )}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <PixelMascot mood="party" size={40} />
            <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
              {tr('Прокачай MogVibe на максимум', 'Upgrade Your MogVibe')}
            </h1>
          </div>
          <p className="mt-1.5 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
            {tr(
              'Premium Black открывает Прямой чат БЕЗ ответного лайка ⚡, показ ×5 в Топе Лайков и +50 ⭐ каждый месяц.',
              'Premium Black unlocks unlimited Direct Chats WITHOUT a mutual match ⚡, ×5 Top Likes boost, and +50 ⭐ monthly.'
            )}
          </p>
        </div>

        <div
          role="group"
          aria-label={tr('Период подписки', 'Billing cycle')}
          className="grid w-full grid-cols-3 gap-1 rounded-2xl border-2 border-[#262144]/20 bg-white/80 p-1 shadow-[3px_3px_0px_rgba(17,16,30,0.2)] dark:border-[#3D3669] dark:bg-[#1B1930] sm:w-auto"
        >
          {(
            [
              { id: 'month', label: tr('Месяц', '1 mo') },
              { id: 'quarter', label: tr('3м · −25%', '3m · −25%') },
              { id: 'year', label: tr('Год · −45%', '1y · −45%') },
            ] as { id: BillingCycle; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                setCycle(item.id);
              }}
              className={`min-h-[38px] rounded-xl px-2.5 text-xs font-bold transition-colors whitespace-nowrap sm:px-3.5 ${
                cycle === item.id
                  ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                  : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Subscription Plans Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {SUBSCRIPTION_PLANS.map((rawPlan) => {
          const plan = getLocalizedPlan(rawPlan, lang);
          const pricing = getPlanPrice(plan, cycle);
          const isActive = currentTier === plan.id;
          const isPremium = plan.id === 'premium';
          const isHighlighted = plan.highlighted;

          const cardClass = isPremium
            ? 'pixel-frame-gold bg-[#141226] text-white'
            : isHighlighted
              ? 'pixel-frame-holo bg-[#FFFDF8] dark:bg-[#1B1930]'
              : plan.id === 'lite'
                ? 'pixel-frame-mint bg-[#FFFDF8] dark:bg-[#1B1930]'
                : 'pixel-card bg-[#FFFDF8] dark:bg-[#1B1930]';

          return (
            <article
              key={plan.id}
              data-testid={`plan-card-${plan.id}`}
              className={`flex flex-col justify-between rounded-3xl p-5 transition-transform duration-200 hover:-translate-y-1 ${cardClass}`}
            >
              <div>
                <div className="flex items-center justify-between font-pixel text-xs font-bold">
                  <span
                    className={
                      isPremium
                        ? 'text-[#FFD147]'
                        : isHighlighted
                          ? 'text-[#FF3E6C]'
                          : plan.id === 'lite'
                            ? 'text-[#0E7A68] dark:text-[#2CE8C6]'
                            : 'text-[#5A557A] dark:text-[#B4AFD6]'
                    }
                  >
                    {plan.badge}
                  </span>
                  {isActive && <span className="text-[#2CE8C6]">✓ {tr('Активен', 'Active')}</span>}
                </div>

                <h2 className="font-display mt-2 text-2xl font-bold">{plan.name}</h2>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    isPremium ? 'text-white/75' : 'text-[#5A557A] dark:text-[#B4AFD6]'
                  }`}
                >
                  {plan.tagline}
                </p>

                <div className="mt-4 border-y-2 border-current/10 py-3.5">
                  {plan.monthlyRub === 0 ? (
                    <div className="font-display text-2xl font-bold">{tr('Бесплатно', 'Free')}</div>
                  ) : (
                    <>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-mono-num text-2xl font-bold">
                          {lang === 'en' ? `${pricing.perMonthStars} ⭐` : `${pricing.perMonthRub} ₽`}
                        </span>
                        <span
                          className={`text-xs ${
                            isPremium ? 'text-white/70' : 'text-[#5A557A] dark:text-[#B4AFD6]'
                          }`}
                        >
                          / {tr('мес', 'mo')}
                        </span>
                      </div>
                      <div
                        className={`font-mono-num mt-1 text-xs font-semibold ${
                          isPremium ? 'text-[#FFD147]' : 'text-[#5A557A] dark:text-[#B4AFD6]'
                        }`}
                      >
                        {lang === 'en'
                          ? `or ${pricing.perMonthRub} ₽ / mo`
                          : `или ${pricing.perMonthStars} ⭐ / мес`}
                      </div>
                    </>
                  )}
                </div>

                <ul className="mt-4 space-y-2 text-xs leading-relaxed">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          isPremium
                            ? 'text-[#FFD147]'
                            : plan.id === 'lite'
                              ? 'text-[#2CE8C6]'
                              : 'text-[#FF3E6C]'
                        }`}
                      />
                      <span className={isPremium ? 'text-white/90' : ''}>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                data-testid={`activate-plan-${plan.id}`}
                disabled={isActive || busyId === plan.id}
                onClick={() => void handlePlan(plan.id)}
                className={`pixel-btn mt-5 h-11 w-full rounded-xl font-pixel text-xs font-bold disabled:cursor-default disabled:opacity-60 ${
                  isActive
                    ? 'bg-transparent text-current'
                    : isPremium
                      ? 'bg-[#FFD147] text-[#11101E]'
                      : isHighlighted
                        ? 'bg-[#FF3E6C] text-white'
                        : plan.id === 'lite'
                          ? 'bg-[#2CE8C6] text-[#11101E]'
                          : 'bg-[#1D1A33] text-white dark:bg-white dark:text-[#11101E]'
                }`}
              >
                {isActive
                  ? tr('Текущий тариф', 'Current Plan')
                  : busyId === plan.id
                    ? tr('Активация...', 'Activating...')
                    : plan.monthlyRub === 0
                      ? tr('Перейти на Free', 'Switch to Free')
                      : tr(`Подключить ${plan.name}`, `Get ${plan.name}`)}
              </button>
            </article>
          );
        })}
      </div>

      {/* High-Converting Boosts, Direct Pass & Stars Packs */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">
            {tr('Разовые бусты, Прямой чат и Пакеты Stars ⭐', 'Boosts, Direct Chat Pass & Stars Packs ⭐')}
          </h2>
          <p className="mt-1 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
            {tr(
              'Мгновенная активация без подписки — для прямых чатов, подарков, ревайвов в играх и топа.',
              'Instant unlock with no subscription — for Direct Chats, gifts, arcade revives & top spotlight.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {ONE_TIME_PRODUCTS.map((rawItem) => {
            const item = getLocalizedOneTime(rawItem, lang);
            const Icon =
              item.id === 'direct_pass_1'
                ? Zap
                : item.id === 'boost_24h'
                  ? PixelBolt
                  : item.id.startsWith('stars_') || item.id === 'superlikes_5'
                    ? PixelStar
                    : PixelSparkle;
            const isVipPack = item.id === 'stars_500' || item.id === 'direct_pass_1';
            return (
              <div
                key={item.id}
                data-testid={`shop-item-${item.id}`}
                className={`pixel-card flex flex-col justify-between rounded-2xl p-4 ${
                  isVipPack
                    ? 'border-[#FFD147]/60 bg-gradient-to-br from-[#231942] to-[#141226] text-white'
                    : 'bg-[#FFFDF8] dark:bg-[#1B1930]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="h-5 w-5 text-[#FFD147]" />
                    <div className="flex items-center gap-1.5">
                      {rawItem.badge && (
                        <span className="rounded-md bg-[#FF3E6C] px-1.5 py-0.5 font-pixel text-[9px] font-bold text-white">
                          {lang === 'en' && rawItem.badge === 'ХИТ'
                            ? 'HOT'
                            : lang === 'en' && rawItem.badge === '×5 ЛАЙКОВ'
                              ? '×5 LIKES'
                              : lang === 'en' && rawItem.badge === 'ВЫГОДА +20%'
                                ? '+20% BONUS'
                                : rawItem.badge}
                        </span>
                      )}
                      <span className="font-mono-num text-xs font-bold text-[#FFD147]">
                        {item.stars} ⭐
                      </span>
                    </div>
                  </div>
                  <h3 className="mt-2.5 font-pixel text-sm font-bold leading-snug">{item.name}</h3>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      isVipPack ? 'text-white/80' : 'text-[#5A557A] dark:text-[#B4AFD6]'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleItem(item.id)}
                  className={`pixel-btn mt-4 h-10 w-full rounded-xl font-pixel text-xs font-bold ${
                    isVipPack
                      ? 'bg-[#FFD147] text-[#11101E]'
                      : 'bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white'
                  }`}
                >
                  {busyId === item.id
                    ? tr('Подключаем...', 'Processing...')
                    : lang === 'en'
                      ? `Buy · ${item.stars} ⭐`
                      : `Купить · ${item.stars} ⭐ (${item.rub} ₽)`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature Matrix */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          {tr('Сравнение всех возможностей', 'Full Tier Comparison')}
        </h2>
        <div
          data-testid="tier-comparison-matrix"
          className="pixel-card overflow-x-auto rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930]"
        >
          <table className="w-full min-w-[580px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#262144]/15 bg-[#FFF6E8] font-pixel text-xs dark:border-[#3D3669] dark:bg-[#141226]">
                <th className="px-4 py-3 font-bold">{tr('Возможность', 'Feature')}</th>
                <th className="px-3 py-3 font-bold text-[#5A557A] dark:text-[#B4AFD6]">Free</th>
                <th className="px-3 py-3 font-bold text-[#0E7A68] dark:text-[#2CE8C6]">Lite</th>
                <th className="px-3 py-3 font-bold text-[#FF3E6C]">Plus</th>
                <th className="px-4 py-3 font-bold text-[#C28A00] dark:text-[#FFD147]">Premium VIP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262144]/10 dark:divide-[#3D3669]/60">
              {TIER_COMPARISON_ROWS.map((rawRow) => {
                const row = getLocalizedComparisonRow(rawRow, lang);
                return (
                  <tr key={rawRow.feature}>
                    <td className="px-4 py-2.5 font-semibold">{row.feature}</td>
                    <td className="px-3 py-2.5 text-[#5A557A] dark:text-[#B4AFD6]">{row.free}</td>
                    <td className="px-3 py-2.5 font-semibold">{row.lite}</td>
                    <td className="px-3 py-2.5 font-semibold text-[#FF3E6C]">{row.plus}</td>
                    <td className="px-4 py-2.5 font-bold text-[#B37E00] dark:text-[#FFD147]">{row.premium}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
