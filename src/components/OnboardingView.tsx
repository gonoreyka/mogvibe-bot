import React, { useState } from 'react';
import { Camera, Check, Sparkles, Trash2 } from 'lucide-react';
import type { Gender, GoalKey, Profile, TopicKey } from '../types';
import { GOALS_MAP, TOPICS } from '../lib/domain';
import { getGoalLabel, getTopicLabel, useI18n } from '../lib/i18n';
import { readImageAsDataUrl } from '../lib/imageUpload';
import { playPixelSfx } from '../lib/pixelAudio';
import { PixelMascot, PixelSparkle } from './PixelArt';

interface OnboardingViewProps {
  me: Profile;
  onComplete: (patch: Partial<Profile> & { completeOnboarding: boolean }) => Promise<void>;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({ me, onComplete }) => {
  const { lang, tr } = useI18n();
  const [name, setName] = useState(me.name || '');
  const [age, setAge] = useState<string>(me.age ? String(me.age) : '');
  const [gender, setGender] = useState<Gender>(me.gender || 'm');
  const [lookFor, setLookFor] = useState<'m' | 'f' | 'all'>(me.lookFor || 'all');
  const [city, setCity] = useState(me.city || '');
  const [goal, setGoal] = useState<GoalKey>(me.goal || 'love');
  const [topic, setTopic] = useState<Exclude<TopicKey, 'all'>>(me.topic || 'romance');
  const [bio, setBio] = useState(me.bio || '');
  const [photos, setPhotos] = useState<string[]>(me.photos || []);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePhotoAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      playPixelSfx('coin');
      setPhotos((prev) => [dataUrl, ...prev].slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Не удалось загрузить фото', 'Failed to upload photo'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = Number(age);
    if (!name.trim()) {
      setError(tr('Укажи своё имя', 'Enter your name'));
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 16 || parsedAge > 99) {
      setError(tr('Укажи возраст от 16 до 99 лет', 'Enter age between 16 and 99'));
      return;
    }
    if (!city.trim()) {
      setError(tr('Укажи свой город', 'Enter your city'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onComplete({
        name: name.trim(),
        age: Math.round(parsedAge),
        gender,
        lookFor,
        city: city.trim(),
        goal,
        topic,
        bio: bio.trim(),
        photos,
        completeOnboarding: true,
      });
      playPixelSfx('levelup');
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('Ошибка сохранения', 'Failed to save'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pixel-bg-pattern min-h-screen bg-[#FFF8EE] px-4 py-6 text-[#1D1A33] dark:bg-[#11101E] dark:text-[#F6F5FF]">
      <div className="mx-auto w-full max-w-xl">
        <div className="pixel-card rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930] sm:p-7">
          <div className="flex items-center gap-3">
            <PixelMascot mood="happy" size={48} />
            <div>
              <div className="inline-flex items-center gap-1.5 font-pixel text-[11px] font-bold text-[#FF3E6C]">
                <PixelSparkle className="h-3.5 w-3.5" />
                <span>MOGVIBE · {tr('СОЗДАНИЕ АНКЕТЫ', 'CREATE PROFILE')}</span>
              </div>
              <h1 className="font-display text-2xl font-bold leading-tight">
                {tr('Добро пожаловать!', 'Welcome to MogVibe!')}
              </h1>
              <p className="mt-0.5 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  'Заполни анкету один раз — она синхронизируется с ботом и Mini App.',
                  'Fill out your card once — it syncs with the Bot and Mini App.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {/* Photo Upload */}
            <div className="rounded-2xl border-2 border-[#262144]/15 bg-[#FFF6E8] p-3.5 dark:border-[#3D3669] dark:bg-[#141226]">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-pixel text-xs font-bold">
                  {tr('Фото анкеты (до 3 шт.)', 'Profile Photos (up to 3)')}
                </span>
                <span className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                  {photos.length}/3
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {photos.map((src, idx) => (
                  <div
                    key={`${idx}-${src.slice(0, 24)}`}
                    className="relative h-20 w-20 overflow-hidden rounded-xl border-2 border-[#11101E]"
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={tr('Удалить фото', 'Remove photo')}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-lg bg-[#11101E]/85 text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#FF3E6C]" />
                    </button>
                  </div>
                ))}
                {photos.length < 3 && (
                  <label className="flex h-20 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#FF3E6C]/60 bg-white/70 text-center text-[11px] font-bold text-[#FF3E6C] hover:bg-[#FF3E6C]/10 dark:bg-[#1B1930]">
                    <Camera className="h-5 w-5" />
                    <span>{uploading ? '...' : tr('Добавить', 'Add photo')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      onChange={(e) => void handlePhotoAdd(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="ob-name" className="mb-1 block text-xs font-semibold">
                  {tr('Имя', 'Name')} *
                </label>
                <input
                  id="ob-name"
                  type="text"
                  required
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={tr('Например, Артём', 'e.g. Alex')}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>

              <div>
                <label htmlFor="ob-age" className="mb-1 block text-xs font-semibold">
                  {tr('Возраст', 'Age')} *
                </label>
                <input
                  id="ob-age"
                  type="number"
                  required
                  min={16}
                  max={99}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="22"
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>

              <div>
                <label htmlFor="ob-gender" className="mb-1 block text-xs font-semibold">
                  {tr('Твой пол', 'Your Gender')} *
                </label>
                <select
                  id="ob-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  <option value="m">{tr('Парень', 'Male')}</option>
                  <option value="f">{tr('Девушка', 'Female')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="ob-lookfor" className="mb-1 block text-xs font-semibold">
                  {tr('Кого ищешь', 'Looking for')}
                </label>
                <select
                  id="ob-lookfor"
                  value={lookFor}
                  onChange={(e) => setLookFor(e.target.value as 'm' | 'f' | 'all')}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  <option value="all">{tr('Всех', 'Everyone')}</option>
                  <option value="f">{tr('Девушек', 'Women')}</option>
                  <option value="m">{tr('Парней', 'Men')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="ob-city" className="mb-1 block text-xs font-semibold">
                  {tr('Город', 'City')} *
                </label>
                <input
                  id="ob-city"
                  type="text"
                  required
                  maxLength={50}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={tr('Москва', 'City')}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>

              <div>
                <label htmlFor="ob-goal" className="mb-1 block text-xs font-semibold">
                  {tr('Цель знакомства', 'Dating Goal')}
                </label>
                <select
                  id="ob-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as GoalKey)}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  {(Object.keys(GOALS_MAP) as GoalKey[]).map((k) => (
                    <option key={k} value={k}>
                      {getGoalLabel(k, GOALS_MAP[k], lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ob-topic" className="mb-1 block text-xs font-semibold">
                  {tr('Главная тематика', 'Main Vibe Topic')}
                </label>
                <select
                  id="ob-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as Exclude<TopicKey, 'all'>)}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  {TOPICS.filter((t) => t.id !== 'all').map((t) => (
                    <option key={t.id} value={t.id}>
                      {getTopicLabel(t.id, t.label, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="ob-bio" className="mb-1 block text-xs font-semibold">
                  {tr('Коротко о себе', 'About Me')}
                </label>
                <textarea
                  id="ob-bio"
                  rows={2}
                  maxLength={320}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder={tr('Музыка, кофе, вечерние прогулки...', 'Music, coffee, late night walks...')}
                  className="w-full rounded-xl border-2 border-[#262144]/20 bg-white p-3 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border-2 border-[#FF3E6C]/40 bg-[#FF3E6C]/10 px-3.5 py-2.5 text-xs font-semibold text-[#FF3E6C]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploading}
              className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] font-pixel text-sm font-bold text-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {submitting ? tr('Создаём анкету...', 'Creating...') : tr('Создать анкету и начать', 'Create Profile & Start')}
              </span>
              <Check className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
