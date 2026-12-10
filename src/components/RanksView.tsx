import React, { useState } from 'react';
import { ArrowLeft, Check, ShieldCheck, TrendingUp, Zap } from 'lucide-react';
import type { Profile } from '../types';
import {
  DIRECT_CHAT_STARS_COST,
  RANKS,
  canAccessFeature,
  getNextRankProgress,
  getRankByLikes,
} from '../lib/domain';
import { getCityLabel, getRankName, getRankPerk, useI18n } from '../lib/i18n';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import { PixelCrown, PixelHeart, PixelMascot } from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface RanksViewProps {
  me: Profile;
  leaderboard: Profile[];
  onQuickLike: (targetId: number) => Promise<void>;
  onDirectChat: (target: Profile) => Promise<void>;
  onOpenSubscriptions: () => void;
  onBack?: () => void;
}

export const RanksView: React.FC<RanksViewProps> = ({
  me,
  leaderboard,
  onQuickLike,
  onDirectChat,
  onOpenSubscriptions,
  onBack,
}) => {
  const { lang, tr } = useI18n();
  const [likedIds, setLikedIds] = useState<number[]>([]);
  const [busyDirectId, setBusyDirectId] = useState<number | null>(null);
  const progress = getNextRankProgress(me.likesCount);
  const hasFreeDirect = canAccessFeature(me.subscriptionTier, 'direct_chat_no_match');

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-32 pt-3 lg:px-8 lg:pb-28 lg:pt-6">
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button
            type="button"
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
        <button
          type="button"
          onClick={() => {
            playPixelSfx('coin');
            onOpenSubscriptions();
          }}
          className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFD147] px-3.5 font-pixel text-xs font-bold text-[#11101E]"
        >
          <Zap className="h-3.5 w-3.5" />
          <span>{tr('Попасть в Топ ×5', 'Boost to Top ×5')}</span>
        </button>
      </div>

      {/* TOP MOST-LIKED LEADERBOARD (Front & Center with Like + Direct Chat!) */}
      <section data-testid="top-likes-leaderboard" className="space-y-3.5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 font-pixel text-xs font-bold text-[#FFD147]">
              <PixelCrown className="h-4 w-4" />
              <span>{tr('Рейтинг популярности MogVibe', 'MogVibe Popularity Ranking')}</span>
            </div>
            <h1 className="font-display mt-1 text-2xl font-bold sm:text-3xl">
              {tr('Топ самых залайканных анкет', 'Most-Liked Profiles Leaderboard')}
            </h1>
          </div>
          <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
            {tr(
              'Лайкай прямо из рейтинга или пиши сразу без мэтча с Premium ⚡',
              'Like straight from the leaderboard or Direct Chat instantly with Premium ⚡'
            )}
          </p>
        </div>

        <div className="pixel-card divide-y-2 divide-[#262144]/10 overflow-hidden rounded-3xl bg-[#FFFDF8] dark:divide-[#3D3669]/60 dark:bg-[#1B1930]">
          {leaderboard.slice(0, 12).map((person, idx) => {
            const rank = getRankByLikes(person.likesCount);
            const isMe = person.userId === me.userId;
            const likedNow = likedIds.includes(person.userId);
            const medalColor =
              idx === 0
                ? '#FFD147'
                : idx === 1
                  ? '#CBD5E1'
                  : idx === 2
                    ? '#F59E0B'
                    : null;

            return (
              <div
                key={person.userId}
                data-testid={`leaderboard-row-${person.userId}`}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-3 sm:px-5 sm:py-3.5 ${
                  isMe ? 'bg-[#2CE8C6]/10' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <span
                    className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      medalColor
                        ? 'border-2 border-[#11101E] text-[#11101E]'
                        : 'text-[#5A557A] dark:text-[#B4AFD6]'
                    }`}
                    style={medalColor ? { backgroundColor: medalColor } : undefined}
                  >
                    {idx + 1}
                  </span>
                  <ProfileMedia
                    profile={person}
                    compact
                    className="h-11 w-11 shrink-0 rounded-xl border-2 border-[#11101E]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate font-pixel text-xs font-bold sm:text-sm">
                        {person.name}, {person.age}
                        {isMe ? tr(' (ты)', ' (you)') : ''}
                      </span>
                      {person.isVerified && (
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                      <span style={{ color: rank.accent }} className="shrink-0 font-bold">
                        {getRankName(rank.name, lang)}
                      </span>
                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                      <span className="hidden truncate sm:inline">{getCityLabel(person.city, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num shrink-0 font-bold text-[#FF3E6C]">
                        {person.likesCount} ♥
                      </span>
                    </div>
                  </div>
                </div>

                {!isMe && (
                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      data-testid={`top-like-${person.userId}`}
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        playPixelSfx('like');
                        emitPixelBurst('like', rect.left + rect.width / 2, rect.top, '+1 ♥');
                        setLikedIds((prev) => (prev.includes(person.userId) ? prev : [...prev, person.userId]));
                        void onQuickLike(person.userId);
                      }}
                      aria-label={tr(`Лайкнуть ${person.name}`, `Like ${person.name}`)}
                      className={`pixel-btn flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                        likedNow
                          ? 'bg-[#FF3E6C] text-white'
                          : 'bg-white text-[#FF3E6C] hover:bg-[#FF3E6C] hover:text-white dark:bg-[#272446]'
                      }`}
                    >
                      <PixelHeart className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      data-testid={`top-direct-${person.userId}`}
                      disabled={busyDirectId === person.userId}
                      onClick={async () => {
                        setBusyDirectId(person.userId);
                        try {
                          await onDirectChat(person);
                        } finally {
                          setBusyDirectId(null);
                        }
                      }}
                      title={
                        hasFreeDirect
                          ? tr('Написать сразу (Premium)', 'Direct Message (Premium)')
                          : tr(`Написать сразу (${DIRECT_CHAT_STARS_COST} ⭐ или VIP)`, `Direct Chat (${DIRECT_CHAT_STARS_COST} ⭐ or VIP)`)
                      }
                      aria-label={tr(`Прямой чат с ${person.name}`, `Direct chat with ${person.name}`)}
                      className="pixel-btn inline-flex h-10 items-center gap-1 rounded-xl bg-gradient-to-r from-[#FFD147] to-[#FFA726] px-2.5 font-pixel text-[11px] font-bold text-[#11101E] sm:px-3 whitespace-nowrap"
                    >
                      <Zap className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">
                        {hasFreeDirect ? tr('Написать', 'Chat') : `${DIRECT_CHAT_STARS_COST} ⭐`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Hero Rank Progress Card + 8-Rank Ladder */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="pixel-card space-y-5 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930] sm:p-6 lg:col-span-5">
          <div className="flex items-center gap-3">
            <PixelMascot mood="party" size={44} />
            <div>
              <div className="font-pixel text-[11px] font-bold text-[#FFD147]">
                {tr('Твой текущий статус', 'Your Current Rank')}
              </div>
              <h2 className="font-display text-2xl font-bold">
                {getRankName(progress.current.name, lang)}
              </h2>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-mono-num font-bold text-[#FF3E6C]">
                {me.likesCount} ♥
              </span>
              {progress.next ? (
                <span className="font-pixel text-[#5A557A] dark:text-[#B4AFD6]">
                  {tr('Далее', 'Next')}: {getRankName(progress.next.name, lang)} ({progress.next.minLikes})
                </span>
              ) : (
                <span className="font-pixel font-bold text-[#FFD147]">MAX!</span>
              )}
            </div>
            <div className="mt-2 h-4 w-full overflow-hidden rounded-lg border-2 border-[#11101E] bg-[#FFF2DE] p-0.5 dark:bg-[#121024]">
              <div
                className="h-full rounded-sm transition-all duration-500"
                style={{
                  width: `${Math.max(6, progress.progressPct)}%`,
                  backgroundColor: progress.current.accent,
                }}
              />
            </div>
            <div className="mt-2 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
              {tr('Бонус', 'Perk')}: {getRankPerk(progress.current.perk, lang)}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#262144]/15 bg-[#FFF6E8] p-4 dark:border-[#3D3669] dark:bg-[#141226]">
            <div className="flex items-center gap-1.5 font-pixel text-xs font-bold text-[#FF3E6C]">
              <TrendingUp className="h-4 w-4" />
              <span>{tr('Как взлететь в Топ-3', 'How to reach Top 3')}</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-[#423D5E] dark:text-[#D5D1EC]">
              <li>• {tr('Буст 24ч даёт ×5 просмотров и +5 лайков сразу', '24h Boost gives ×5 views & +5 likes instantly')}</li>
              <li>• {tr('Посты в ленте собирают лайки и анонимные звёзды', 'Posts collect likes & anonymous Stars')}</li>
              <li>• {tr('Подарки в чатах добавляют +1…+15 ♥ к рангу', 'Gifts in chats boost your rank by +1…+15 ♥')}</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                onOpenSubscriptions();
              }}
              className="pixel-btn mt-3.5 h-10 w-full rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
            >
              {tr('Ускорить рост бустом', 'Boost My Profile')}
            </button>
          </div>
        </section>

        {/* All 8 Ranks */}
        <section className="space-y-3 lg:col-span-7">
          <h2 className="font-display text-xl font-bold">
            {tr('Лестница из 8 рангов', '8-Tier Rank Ladder')}
          </h2>
          <div className="pixel-card divide-y-2 divide-[#262144]/10 overflow-hidden rounded-3xl bg-[#FFFDF8] dark:divide-[#3D3669]/60 dark:bg-[#1B1930]">
            {RANKS.map((rank, index) => {
              const unlocked = me.likesCount >= rank.minLikes;
              const isCurrent = progress.current.id === rank.id;
              return (
                <div
                  key={rank.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 sm:px-5 ${
                    isCurrent ? 'bg-[#FFD147]/12 dark:bg-[#FFD147]/10' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="font-mono-num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] text-xs font-bold"
                      style={{
                        backgroundColor: unlocked ? rank.accent : '#272446',
                        color: unlocked ? '#11101E' : '#9E99C4',
                      }}
                    >
                      0{index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-sm font-bold">
                          {getRankName(rank.name, lang)}
                        </span>
                        {isCurrent && (
                          <span className="font-pixel text-[10px] font-bold text-[#FF3E6C]">
                            ← {tr('Твой уровень', 'You')}
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                        {getRankPerk(rank.perk, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                      {rank.minLikes}+
                    </span>
                    {unlocked && <Check className="h-4 w-4 text-[#2CE8C6]" />}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
