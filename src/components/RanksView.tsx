import React from 'react';
import { ArrowLeft, Check, ShieldCheck, TrendingUp } from 'lucide-react';
import type { Profile } from '../types';
import { RANKS, getNextRankProgress, getRankByLikes } from '../lib/domain';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import { PixelCrown, PixelHeart, PixelMascot } from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface RanksViewProps {
  me: Profile;
  leaderboard: Profile[];
  onQuickLike: (targetId: number) => Promise<void>;
  onOpenSubscriptions: () => void;
  onBack?: () => void;
}

export const RanksView: React.FC<RanksViewProps> = ({
  me,
  leaderboard,
  onQuickLike,
  onOpenSubscriptions,
  onBack,
}) => {
  const progress = getNextRankProgress(me.likesCount);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-32 pt-4 lg:px-8 lg:pb-28 lg:pt-6">
      {onBack && (
        <div>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              onBack();
            }}
            className="pixel-btn inline-flex h-10 items-center gap-2 rounded-xl bg-white px-3.5 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#1B1930] dark:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Назад в Профиль</span>
          </button>
        </div>
      )}
      {/* Hero Rank Progress Card */}
      <section className="pixel-card grid grid-cols-1 gap-6 rounded-3xl bg-[#FFFDF8] p-6 dark:bg-[#1B1930] sm:p-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FFD147]">
            <PixelCrown className="h-4 w-4" />
            <span>Пиксельная лестница рангов по входящим лайкам</span>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <PixelMascot mood="party" size={48} />
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              Твой ранг: {progress.current.name}
            </h1>
          </div>
          <p className="mt-2 max-w-xl text-sm text-[#5A557A] dark:text-[#B4AFD6]">
            Каждый лайк и пиксель-подарок прокачивают твой уровень в MogVibe. Новые ранги открывают бонусные свайпы, приоритет в городе и попадание в топ.
          </p>

          <div className="mt-6 max-w-lg">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-mono-num font-bold text-[#FF3E6C]">
                {me.likesCount} входящих лайков
              </span>
              {progress.next ? (
                <span className="font-pixel text-[#5A557A] dark:text-[#B4AFD6]">
                  Следующий: {progress.next.name} ({progress.next.minLikes})
                </span>
              ) : (
                <span className="font-pixel font-bold text-[#FFD147]">
                  Максимальный ранг достигнут!
                </span>
              )}
            </div>
            {/* Chunky Pixel XP Progress Bar */}
            <div className="mt-2 h-4 w-full overflow-hidden rounded-lg border-2 border-[#11101E] bg-[#FFF2DE] p-0.5 dark:bg-[#121024]">
              <div
                className="h-full rounded-sm transition-all duration-500"
                style={{
                  width: `${Math.max(6, progress.progressPct)}%`,
                  backgroundColor: progress.current.accent,
                }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-[#5A557A] dark:text-[#B4AFD6]">
              <span>Активный бонус: {progress.current.perk}</span>
              {progress.next && (
                <span className="font-mono-num font-semibold">
                  Осталось {progress.likesRemaining}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#262144]/20 bg-[#FFF6E8] p-5 dark:border-[#3D3669] dark:bg-[#141226] lg:col-span-5">
          <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FF3E6C]">
            <TrendingUp className="h-4 w-4" />
            <span>Как быстрее прокачать ранг</span>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[#423D5E] dark:text-[#D5D1EC]">
            <li>• Крути «Колесо Вайба» — там часто падает +10 к рангу</li>
            <li>• Заполни профиль на 100% и поставь яркую рамку анкеты</li>
            <li>• Получай 2D пиксель-подарки в чатах (+1…+8 к рангу сразу)</li>
            <li>• Подключи Буст 24ч или Premium Black (приоритет ×5)</li>
          </ul>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              onOpenSubscriptions();
            }}
            className="pixel-btn h-11 w-full rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
          >
            Ускорить рост бустом
          </button>
        </div>
      </section>

      {/* Two-Column: 8-Rank Ladder + Leaderboard */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* All 8 Ranks */}
        <section className="space-y-4 lg:col-span-6">
          <h2 className="font-display text-xl font-bold">Лестница из 8 рангов</h2>
          <div className="pixel-card divide-y-2 divide-[#262144]/10 overflow-hidden rounded-3xl bg-[#FFFDF8] dark:divide-[#3D3669]/60 dark:bg-[#1B1930]">
            {RANKS.map((rank, index) => {
              const unlocked = me.likesCount >= rank.minLikes;
              const isCurrent = progress.current.id === rank.id;
              return (
                <div
                  key={rank.id}
                  className={`flex items-center justify-between gap-4 px-5 py-4 ${
                    isCurrent ? 'bg-[#FFD147]/12 dark:bg-[#FFD147]/10' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className="font-mono-num flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] text-xs font-bold shadow-[2px_2px_0px_#11101E]"
                      style={{
                        backgroundColor: unlocked ? rank.accent : '#272446',
                        color: unlocked ? '#11101E' : '#9E99C4',
                      }}
                    >
                      0{index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-sm font-bold">{rank.name}</span>
                        {isCurrent && (
                          <span className="font-pixel text-[11px] font-bold text-[#FF3E6C]">
                            ← Твой уровень
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                        {rank.perk}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 text-right">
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

        {/* Leaderboard */}
        <section className="space-y-4 lg:col-span-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-bold">Топ популярных анкет</h2>
            <span className="font-pixel text-xs text-[#5A557A] dark:text-[#B4AFD6]">
              По числу лайков
            </span>
          </div>
          <div className="pixel-card divide-y-2 divide-[#262144]/10 overflow-hidden rounded-3xl bg-[#FFFDF8] dark:divide-[#3D3669]/60 dark:bg-[#1B1930]">
            {leaderboard.slice(0, 8).map((person, idx) => {
              const rank = getRankByLikes(person.likesCount);
              const isMe = person.userId === me.userId;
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
                  className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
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
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-pixel text-sm font-bold">
                          {person.name}, {person.age}
                          {isMe ? ' (ты)' : ''}
                        </span>
                        {person.isVerified && (
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                        <span style={{ color: rank.accent }} className="font-bold">
                          {rank.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{person.city}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono-num text-xs font-bold">
                      {person.likesCount} ♥
                    </span>
                    {!isMe && (
                      <button
                        type="button"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          playPixelSfx('like');
                          emitPixelBurst('like', rect.left + rect.width / 2, rect.top, '+1 ♥');
                          void onQuickLike(person.userId);
                        }}
                        aria-label={`Лайкнуть ${person.name}`}
                        className="pixel-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#FF3E6C] hover:bg-[#FF3E6C] hover:text-white dark:bg-[#272446]"
                      >
                        <PixelHeart className="h-4 w-4" />
                      </button>
                    )}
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
