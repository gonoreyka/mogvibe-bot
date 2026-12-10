import React, { useState } from 'react';
import { PenLine, Send, ShieldCheck, X } from 'lucide-react';
import type { PostItem, PostMoodTheme, Profile, TopicKey } from '../types';
import {
  ANON_LIKE_STARS_COST,
  POST_MOOD_THEMES,
  TOPICS,
  getRankByLikes,
} from '../lib/domain';
import { getCityLabel, getRankName, getTopicLabel, useI18n } from '../lib/i18n';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelCrown,
  PixelGamepadIcon,
  PixelHeart,
  PixelMask,
  PixelMascot,
  PixelStar,
} from './PixelArt';

interface PostsViewProps {
  me: Profile;
  posts: PostItem[];
  onCreatePost: (input: {
    topic: Exclude<TopicKey, 'all'>;
    text: string;
    moodTheme: PostMoodTheme;
  }) => Promise<void>;
  onLikePost: (postId: string, anonymous: boolean) => Promise<void>;
  onOpenSubscriptions: () => void;
  onOpenGames: () => void;
}

const MOOD_BANNER_STYLE: Record<PostMoodTheme, string> = {
  sunset: 'from-[#FF3E6C]/22 via-[#FF7A45]/16 to-[#FFD147]/14 border-[#FF3E6C]/35',
  neon: 'from-[#A78BFA]/24 via-[#6366F1]/16 to-[#38BDF8]/14 border-[#A78BFA]/40',
  mint: 'from-[#2CE8C6]/22 via-[#38BDF8]/14 to-[#14B8A6]/12 border-[#2CE8C6]/40',
  gold: 'from-[#FFD147]/24 via-[#F59E0B]/16 to-[#FF3E6C]/12 border-[#FFD147]/40',
  arcade: 'from-[#38BDF8]/24 via-[#A78BFA]/16 to-[#FF3E6C]/14 border-[#38BDF8]/40',
  violet: 'from-[#6366F1]/24 via-[#A78BFA]/16 to-[#FF3E6C]/12 border-[#818CF8]/40',
};

const MOOD_THEME_EN: Record<PostMoodTheme, string> = {
  sunset: 'Sunset',
  neon: 'Neon',
  mint: 'Mint',
  gold: 'Gold',
  arcade: 'Arcade',
  violet: 'Violet',
};

export const PostsView: React.FC<PostsViewProps> = ({
  me,
  posts,
  onCreatePost,
  onLikePost,
  onOpenSubscriptions,
  onOpenGames,
}) => {
  const { lang, tr } = useI18n();
  const [filterTopic, setFilterTopic] = useState<TopicKey>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [text, setText] = useState('');
  const [postTopic, setPostTopic] = useState<Exclude<TopicKey, 'all'>>('romance');
  const [moodTheme, setMoodTheme] = useState<PostMoodTheme>('sunset');
  const [publishing, setPublishing] = useState(false);
  const [busyPostKey, setBusyPostKey] = useState<string | null>(null);

  const visiblePosts =
    filterTopic === 'all' ? posts : posts.filter((p) => p.topic === filterTopic);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 2 || publishing) return;
    setPublishing(true);
    try {
      await onCreatePost({ topic: postTopic, text: text.trim(), moodTheme });
      playPixelSfx('levelup');
      triggerHaptic('success');
      emitPixelBurst(
        'like',
        window.innerWidth * 0.5,
        window.innerHeight * 0.3,
        tr('Пост в ленте!', 'Posted!')
      );
      setText('');
      setComposerOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleLikeClick = async (
    post: PostItem,
    anonymous: boolean,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const key = `${post.id}:${anonymous ? 'anon' : 'like'}`;
    if (busyPostKey) return;
    setBusyPostKey(key);
    const rect = e.currentTarget.getBoundingClientRect();
    try {
      await onLikePost(post.id, anonymous);
      playPixelSfx(anonymous ? 'superlike' : 'like');
      triggerHaptic(anonymous ? 'success' : 'light');
      emitPixelBurst(
        anonymous ? 'superlike' : 'like',
        rect.left + rect.width / 2,
        rect.top,
        anonymous ? '🎭 -10 ⭐' : '+1 ♥'
      );
    } finally {
      setBusyPostKey(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 pb-32 pt-4 lg:px-8 lg:pb-28 lg:pt-7">
      {/* Editorial Title & Action Strip */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <PixelMascot mood="party" size={44} />
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
              {tr('Лента постов', 'Community Posts')}
            </h1>
            <p className="mt-0.5 text-xs text-[#5A557A] dark:text-[#B4AFD6] sm:text-sm">
              {tr(
                'Делись вайбом, лови взаимные лайки или шпионящие анонимки за 10 ⭐',
                'Share your mood, catch mutual likes, or send secret anon likes for 10 ⭐'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              onOpenSubscriptions();
            }}
            className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFF6E8] px-3 font-mono-num text-xs font-bold text-[#1D1A33] dark:bg-[#23203D] dark:text-[#FFD147]"
          >
            <PixelStar className="h-4 w-4 text-[#FFD147]" />
            <span>{me.starsBalance} ⭐</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              onOpenGames();
            }}
            className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFD147] px-3 font-pixel text-xs font-bold text-[#11101E]"
          >
            <PixelGamepadIcon className="h-4 w-4" />
            <span>{tr('Аркада ∞', 'Arcade ∞')}</span>
          </button>

          <button
            type="button"
            data-testid="toggle-post-composer"
            onClick={() => {
              playPixelSfx('tap');
              setComposerOpen((v) => !v);
            }}
            className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FF3E6C] px-3.5 font-pixel text-xs font-bold text-white"
          >
            {composerOpen ? <X className="h-4 w-4" /> : <PenLine className="h-4 w-4" />}
            <span>{composerOpen ? tr('Закрыть', 'Close') : tr('Новый пост', 'New Post')}</span>
          </button>
        </div>
      </div>

      {/* Inline Pixel Post Composer */}
      {composerOpen && (
        <form
          data-testid="post-composer-form"
          onSubmit={(e) => void handlePublish(e)}
          className="pixel-card anim-pixel-pop space-y-4 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">
              {tr('Выложить свой пост в ленту', 'Publish a post to the feed')}
            </h2>
            <span className="font-mono-num text-xs text-[#5A557A] dark:text-[#B4AFD6]">
              {text.length} / 280
            </span>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            rows={3}
            placeholder={tr(
              'Расскажи, куда хочешь сходить вечером, какую игру запустить или какой трек сегодня на репите...',
              'Share where you want to hang out tonight, what game you are playing, or your song on repeat...'
            )}
            className="w-full rounded-2xl border-2 border-[#262144]/20 bg-[#FFF6E8] p-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={tr('Тематика поста', 'Post topic')}
                value={postTopic}
                onChange={(e) => setPostTopic(e.target.value as Exclude<TopicKey, 'all'>)}
                className="h-10 rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3 text-xs font-semibold outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {TOPICS.filter((t) => t.id !== 'all').map((t) => (
                  <option key={t.id} value={t.id}>
                    {getTopicLabel(t.id, t.label, lang)}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-1.5">
                {POST_MOOD_THEMES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playPixelSfx('tap');
                      setMoodTheme(m.id);
                    }}
                    title={lang === 'en' ? MOOD_THEME_EN[m.id] : m.label}
                    className={`h-8 rounded-lg border-2 px-2.5 text-[11px] font-semibold transition-transform active:scale-95 ${
                      moodTheme === m.id
                        ? 'border-[#11101E] text-[#11101E] shadow-[2px_2px_0px_#11101E] dark:border-white'
                        : 'border-[#262144]/15 bg-[#FFF6E8] text-[#5A557A] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#B4AFD6]'
                    }`}
                    style={moodTheme === m.id ? { backgroundColor: m.accent } : undefined}
                  >
                    {lang === 'en' ? MOOD_THEME_EN[m.id] : m.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={text.trim().length < 2 || publishing}
              className="pixel-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2CE8C6] px-5 font-pixel text-xs font-bold text-[#11101E] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {publishing ? tr('Публикуем...', 'Publishing...') : tr('Опубликовать', 'Publish')}
            </button>
          </div>
        </form>
      )}

      {/* Topic Filter Strip with smooth horizontal edge fade */}
      <div className="scroll-fade-x flex items-center gap-2 overflow-x-auto pb-1 pl-1 pr-8">
        {TOPICS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              setFilterTopic(t.id);
            }}
            className={`min-h-[38px] shrink-0 rounded-xl border-2 px-3.5 text-xs font-semibold transition-all whitespace-nowrap ${
              filterTopic === t.id
                ? 'border-[#11101E] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E] dark:border-white/30'
                : 'border-black/10 bg-white text-[#4E496E] dark:border-[#352F5E] dark:bg-[#1B1930] dark:text-[#C5C0E6]'
            }`}
          >
            {getTopicLabel(t.id, t.label, lang)}
          </button>
        ))}
      </div>

      {/* Posts Grid */}
      {visiblePosts.length === 0 ? (
        <div className="pixel-card rounded-3xl bg-[#FFFDF8] px-6 py-14 text-center dark:bg-[#1B1930]">
          <PixelMascot mood="mystery" size={60} className="mx-auto" />
          <h2 className="font-display mt-3 text-xl font-bold">
            {tr('В этой теме пока тихо', 'Quiet in this topic so far')}
          </h2>
          <p className="mt-1.5 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
            {tr(
              'Выложи первый пост — и получи первые лайки и анонимные симпатии!',
              'Publish the first post to catch likes & anonymous admirers!'
            )}
          </p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="pixel-btn mt-5 h-11 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-xs font-bold text-white"
          >
            {tr('Написать пост', 'Write a post')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visiblePosts.map((post) => {
            const rank = getRankByLikes(post.authorLikesCount);
            const topicObj = TOPICS.find((t) => t.id === post.topic);
            const topicLabel = topicObj ? getTopicLabel(topicObj.id, topicObj.label, lang) : post.topic;
            const isMine = post.userId === me.userId;
            const moodGradient = MOOD_BANNER_STYLE[post.moodTheme] || MOOD_BANNER_STYLE.sunset;

            return (
              <article
                key={post.id}
                data-testid={`post-card-${post.id}`}
                className="pixel-card flex flex-col justify-between overflow-hidden rounded-3xl bg-[#FFFDF8] p-4 sm:p-5 dark:bg-[#1B1930]"
              >
                <div>
                  {/* Author Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#11101E] bg-[#23203D] font-display text-lg font-bold text-white">
                        {post.authorAvatar ? (
                          <img
                            src={post.authorAvatar}
                            alt={post.authorName}
                            className="h-full w-full object-cover pixelated"
                          />
                        ) : (
                          <span>{post.authorName.slice(0, 1)}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate font-display text-base font-bold">
                            {post.authorName}, {post.authorAge}
                          </span>
                          {post.authorVerified && (
                            <ShieldCheck className="h-4 w-4 shrink-0 text-[#2CE8C6]" />
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                          <PixelCrown className="h-3.5 w-3.5 shrink-0 text-[#FFD147]" />
                          <span style={{ color: rank.accent }} className="truncate font-semibold">
                            {getRankName(rank.name, lang)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{getCityLabel(post.authorCity, lang)}</span>
                        </div>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-lg border border-[#262144]/15 bg-[#FFF6E8] px-2 py-1 text-[10.5px] font-semibold text-[#5A557A] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#C5C0E6]">
                      {topicLabel}
                    </span>
                  </div>

                  {/* Post Pixel Banner Body */}
                  <div
                    className={`mt-3.5 rounded-2xl border-2 bg-gradient-to-br p-3.5 text-sm leading-relaxed text-[#1D1A33] dark:text-[#F6F5FF] ${moodGradient}`}
                  >
                    {post.text}
                  </div>
                </div>

                {/* Action Bar: Normal Like + 10-Star Anonymous Like */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#262144]/10 pt-3 dark:border-[#3D3669]/60">
                  <button
                    type="button"
                    data-testid={`post-like-${post.id}`}
                    disabled={Boolean(busyPostKey)}
                    onClick={(e) => void handleLikeClick(post, false, e)}
                    className={`pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                      post.likedByMe
                        ? 'bg-[#FF3E6C] text-white'
                        : 'bg-white text-[#1D1A33] hover:bg-[#FFF0F3] dark:bg-[#272446] dark:text-white'
                    }`}
                  >
                    <PixelHeart className="h-4 w-4" />
                    <span className="font-mono-num">{post.likesCount}</span>
                    <span>{post.likedByMe ? tr('Лайкнуто', 'Liked') : tr('Лайк', 'Like')}</span>
                  </button>

                  {!isMine ? (
                    <button
                      type="button"
                      data-testid={`post-anon-like-${post.id}`}
                      disabled={Boolean(busyPostKey) || post.anonLikedByMe}
                      onClick={(e) => void handleLikeClick(post, true, e)}
                      className={`pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold disabled:opacity-65 ${
                        post.anonLikedByMe
                          ? 'bg-[#A78BFA]/25 text-[#A78BFA]'
                          : 'bg-[#1D1A33] text-[#FFD147] dark:bg-[#2E2556] dark:text-[#FFD147]'
                      }`}
                    >
                      <PixelMask className="h-4 w-4 text-[#A78BFA]" />
                      <span>
                        {post.anonLikedByMe
                          ? tr(`Тайный (${post.anonLikesCount})`, `Anon sent (${post.anonLikesCount})`)
                          : tr(`Анонимно · ${ANON_LIKE_STARS_COST} ⭐`, `Anon · ${ANON_LIKE_STARS_COST} ⭐`)}
                      </span>
                      {!post.anonLikedByMe && post.anonLikesCount > 0 && (
                        <span className="font-mono-num text-[11px] text-white/75">
                          ({post.anonLikesCount})
                        </span>
                      )}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA]">
                      <PixelMask className="h-4 w-4" />
                      {tr('Тайных лайков:', 'Secret likes:')}{' '}
                      <span className="font-mono-num">{post.anonLikesCount}</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
