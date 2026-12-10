import React, { useEffect, useState } from 'react';
import { Lock, MapPin, Plane, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { LookFor, SubscriptionTier, TopicKey, UserFilters } from '../types';
import {
  DRINKING_OPTIONS,
  SMOKING_OPTIONS,
  TELEPORT_CITIES,
  TOPICS,
  ZODIAC_SIGNS,
  canAccessFeature,
} from '../lib/domain';
import {
  getCityLabel,
  getHabitLabel,
  getTopicLabel,
  getZodiacLabel,
  useI18n,
} from '../lib/i18n';
import { playPixelSfx } from '../lib/pixelAudio';

interface FilterModalProps {
  open: boolean;
  filters: UserFilters;
  tier: SubscriptionTier;
  onClose: () => void;
  onApply: (next: UserFilters) => Promise<void>;
  onOpenPaywall: () => void;
}

const DEFAULT_FILTERS: UserFilters = {
  lookFor: 'all',
  minAge: 18,
  maxAge: 40,
  cityOnly: false,
  maxDistanceKm: 250,
  searchCity: '',
  topic: 'all',
  minHeight: 145,
  maxHeight: 215,
  minWeight: 40,
  maxWeight: 130,
  zodiac: '',
  smoking: '',
  drinking: '',
  verifiedOnly: false,
};

export const FilterModal: React.FC<FilterModalProps> = ({
  open,
  filters,
  tier,
  onClose,
  onApply,
  onOpenPaywall,
}) => {
  const { lang, tr } = useI18n();
  const [draft, setDraft] = useState<UserFilters>(filters);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(filters);
  }, [filters, open]);

  if (!open) return null;

  const hasAdvanced = canAccessFeature(tier, 'advanced_filters');
  const hasCityTeleport = canAccessFeature(tier, 'city_teleport');

  const handleSave = async () => {
    setSaving(true);
    playPixelSfx('coin');
    try {
      await onApply(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#090814]/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-dialog-title"
    >
      <div className="pixel-card anim-pixel-pop flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#1B1930] dark:text-[#F6F5FF] sm:rounded-3xl">
        {/* Mobile grab handle */}
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[#262144]/20 dark:bg-white/20 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#262144]/15 px-5 py-4 dark:border-[#3D3669] sm:px-6">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#FF3E6C]" />
            <h2 id="filter-dialog-title" className="font-display text-lg font-bold">
              {tr('Фильтры поиска', 'Search Filters')}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                setDraft(DEFAULT_FILTERS);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 font-pixel text-xs font-bold text-[#5A557A] transition-colors hover:bg-black/5 hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:bg-white/5 dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {tr('Сбросить', 'Reset')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Закрыть фильтры', 'Close filters')}
              className="pixel-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Basic Filters */}
          <section className="space-y-4">
            <div className="font-pixel text-xs font-bold text-[#2CE8C6]">
              {tr('Базовые параметры и расстояние', 'Basics & Distance')}
            </div>

            {/* Gender */}
            <div>
              <label className="mb-2 block text-xs font-semibold">
                {tr('Кого показывать', 'Show me')}
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-[#262144]/15 bg-[#FFF2DE] p-1 dark:border-[#3D3669] dark:bg-[#141226]">
                {(
                  [
                    { id: 'f', label: tr('Девушек', 'Women') },
                    { id: 'm', label: tr('Парней', 'Men') },
                    { id: 'all', label: tr('Всех', 'Everyone') },
                  ] as { id: LookFor; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playPixelSfx('tap');
                      setDraft((d) => ({ ...d, lookFor: opt.id }));
                    }}
                    className={`min-h-[40px] rounded-xl px-3 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
                      draft.lookFor === opt.id
                        ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                        : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Distance Radius Slider */}
            <div className="rounded-2xl border-2 border-[#262144]/15 bg-[#FFF2DE] p-4 dark:border-[#3D3669] dark:bg-[#141226]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="filter-distance"
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#FF3E6C]" />
                  {tr('Поиск по расстоянию', 'Search radius')}
                </label>
                <span
                  data-testid="filter-distance-label"
                  className="font-mono-num rounded-lg bg-[#FF3E6C]/15 px-2 py-0.5 text-xs font-bold text-[#FF3E6C]"
                >
                  {draft.maxDistanceKm >= 250
                    ? tr('Вся страна (250+ км)', 'Nationwide (250+ km)')
                    : tr(`до ${draft.maxDistanceKm} км`, `up to ${draft.maxDistanceKm} km`)}
                </span>
              </div>
              <input
                id="filter-distance"
                data-testid="filter-distance-slider"
                type="range"
                min={5}
                max={250}
                step={5}
                value={draft.maxDistanceKm}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, maxDistanceKm: Number(e.target.value) || 250 }))
                }
                className="h-2 w-full cursor-pointer accent-[#FF3E6C]"
              />
              <div className="mt-1.5 flex justify-between font-mono-num text-[10px] text-[#5A557A] dark:text-[#B4AFD6]">
                <span>5 {tr('км', 'km')}</span>
                <span>25 {tr('км', 'km')}</span>
                <span>50 {tr('км', 'km')}</span>
                <span>100 {tr('км', 'km')}</span>
                <span>250+ {tr('км', 'km')}</span>
              </div>
            </div>

            {/* City Teleport (Passport) */}
            <div className="rounded-2xl border-2 border-[#38BDF8]/35 bg-gradient-to-br from-[#38BDF8]/10 via-transparent to-[#A78BFA]/10 p-4 dark:border-[#38BDF8]/40">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-pixel text-xs font-bold text-[#38BDF8]">
                  <Plane className="h-3.5 w-3.5" />
                  {tr('Телепорт города (Passport)', 'City Teleport (Passport)')}
                </span>
                {!hasCityTeleport ? (
                  <button
                    type="button"
                    data-testid="filter-teleport-paywall"
                    onClick={() => {
                      playPixelSfx('tap');
                      onClose();
                      onOpenPaywall();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FF3E6C] px-2.5 py-1 font-pixel text-[11px] font-bold text-white whitespace-nowrap"
                  >
                    <Lock className="h-3 w-3" />
                    {tr('С тарифа Lite (99 ₽)', 'Lite+ (99 ₽)')}
                  </button>
                ) : (
                  <span className="font-pixel text-[11px] font-bold text-[#2CE8C6]">
                    {draft.searchCity ? `✈ ${getCityLabel(draft.searchCity, lang)}` : tr('Активен', 'Active')}
                  </span>
                )}
              </div>

              <p className="mb-3 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  'Ищи людей в любом другом городе — перед поездкой, отпуском или просто ради нового вайба.',
                  'Discover people in any other city — before a trip, vacation, or just for fresh vibes.'
                )}
              </p>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    setDraft((d) => ({ ...d, searchCity: '' }));
                  }}
                  className={`min-h-[34px] rounded-xl border-2 px-2.5 text-xs font-semibold transition-all ${
                    !draft.searchCity
                      ? 'border-[#11101E] bg-[#2CE8C6] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                      : 'border-[#262144]/15 bg-white text-[#5A557A] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#C5C0E6]'
                  }`}
                >
                  {tr('Текущий город', 'Current city')}
                </button>
                {TELEPORT_CITIES.map((cityName) => {
                  const selected = draft.searchCity.toLowerCase() === cityName.toLowerCase();
                  return (
                    <button
                      key={cityName}
                      type="button"
                      data-testid={`teleport-city-${cityName}`}
                      onClick={() => {
                        if (!hasCityTeleport) {
                          playPixelSfx('skip');
                          onClose();
                          onOpenPaywall();
                          return;
                        }
                        playPixelSfx('coin');
                        setDraft((d) => ({ ...d, searchCity: cityName, cityOnly: false }));
                      }}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border-2 px-2.5 text-xs font-semibold transition-all ${
                        selected
                          ? 'border-[#11101E] bg-[#38BDF8] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                          : 'border-[#262144]/15 bg-white text-[#5A557A] hover:border-[#38BDF8] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#C5C0E6]'
                      }`}
                    >
                      {!hasCityTeleport && <Lock className="h-3 w-3 opacity-60" />}
                      {getCityLabel(cityName, lang)}
                    </button>
                  );
                })}
              </div>

              {hasCityTeleport && (
                <input
                  type="text"
                  maxLength={40}
                  value={draft.searchCity}
                  onChange={(e) => setDraft((d) => ({ ...d, searchCity: e.target.value, cityOnly: false }))}
                  placeholder={tr('Или впиши любой город вручную...', 'Or type any city name...')}
                  aria-label={tr('Город для телепорта', 'Teleport city')}
                  className="mt-2.5 h-10 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3 text-xs outline-none focus:border-[#38BDF8] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              )}
            </div>

            {/* Age range */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-min-age" className="mb-1.5 block text-xs font-semibold">
                  {tr('Возраст от', 'Min age')}
                </label>
                <input
                  id="filter-min-age"
                  type="number"
                  min={16}
                  max={99}
                  value={draft.minAge}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      minAge: Math.max(16, Math.min(99, Number(e.target.value) || 18)),
                    }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
              <div>
                <label htmlFor="filter-max-age" className="mb-1.5 block text-xs font-semibold">
                  {tr('Возраст до', 'Max age')}
                </label>
                <input
                  id="filter-max-age"
                  type="number"
                  min={16}
                  max={99}
                  value={draft.maxAge}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      maxAge: Math.max(16, Math.min(99, Number(e.target.value) || 40)),
                    }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
            </div>

            {/* Topic */}
            <div>
              <label htmlFor="filter-topic" className="mb-1.5 block text-xs font-semibold">
                {tr('Тематическая комната', 'Topic vibe')}
              </label>
              <select
                id="filter-topic"
                value={draft.topic}
                onChange={(e) => setDraft((d) => ({ ...d, topic: e.target.value as TopicKey }))}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {getTopicLabel(t.id, t.label, lang)}
                  </option>
                ))}
              </select>
            </div>

            {/* City & Verified toggles */}
            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={draft.cityOnly}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      cityOnly: e.target.checked,
                      searchCity: e.target.checked ? '' : d.searchCity,
                    }))
                  }
                  className="h-4 w-4 accent-[#FF3E6C]"
                />
                <span>{tr('Только мой город', 'My city only')}</span>
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={draft.verifiedOnly}
                  onChange={(e) => setDraft((d) => ({ ...d, verifiedOnly: e.target.checked }))}
                  className="h-4 w-4 accent-[#FF3E6C]"
                />
                <span>{tr('Только верифицированные', 'Verified profiles only')}</span>
              </label>
            </div>
          </section>

          <hr className="border-[#262144]/15 dark:border-[#3D3669]" />

          {/* Extended Filters */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-pixel text-xs font-bold text-[#FFD147]">
                {tr('Точные параметры (рост, вес, зодиак, привычки)', 'Advanced (height, weight, zodiac, habits)')}
              </span>
              {!hasAdvanced && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPaywall();
                  }}
                  className="inline-flex items-center gap-1 font-pixel text-xs font-bold text-[#FF3E6C] hover:underline whitespace-nowrap"
                >
                  <Lock className="h-3 w-3" />
                  {tr('С тарифа Lite', 'Lite+')}
                </button>
              )}
            </div>

            {/* Height cm */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-min-height" className="mb-1.5 block text-xs font-semibold">
                  {tr('Рост от (см)', 'Min height (cm)')}
                </label>
                <input
                  id="filter-min-height"
                  type="number"
                  min={120}
                  max={230}
                  value={draft.minHeight}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, minHeight: Number(e.target.value) || 145 }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
              <div>
                <label htmlFor="filter-max-height" className="mb-1.5 block text-xs font-semibold">
                  {tr('Рост до (см)', 'Max height (cm)')}
                </label>
                <input
                  id="filter-max-height"
                  type="number"
                  min={120}
                  max={230}
                  value={draft.maxHeight}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, maxHeight: Number(e.target.value) || 215 }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
            </div>

            {/* Weight kg */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-min-weight" className="mb-1.5 block text-xs font-semibold">
                  {tr('Вес от (кг)', 'Min weight (kg)')}
                </label>
                <input
                  id="filter-min-weight"
                  type="number"
                  min={35}
                  max={180}
                  value={draft.minWeight}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, minWeight: Number(e.target.value) || 40 }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
              <div>
                <label htmlFor="filter-max-weight" className="mb-1.5 block text-xs font-semibold">
                  {tr('Вес до (кг)', 'Max weight (kg)')}
                </label>
                <input
                  id="filter-max-weight"
                  type="number"
                  min={35}
                  max={180}
                  value={draft.maxWeight}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, maxWeight: Number(e.target.value) || 130 }))
                  }
                  className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                />
              </div>
            </div>

            {/* Zodiac */}
            <div>
              <label htmlFor="filter-zodiac" className="mb-1.5 block text-xs font-semibold">
                {tr('Знак зодиака', 'Zodiac sign')}
              </label>
              <select
                id="filter-zodiac"
                value={draft.zodiac}
                onChange={(e) => setDraft((d) => ({ ...d, zodiac: e.target.value }))}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                <option value="">{tr('Любой знак зодиака', 'Any zodiac sign')}</option>
                {ZODIAC_SIGNS.map((sign) => (
                  <option key={sign} value={sign}>
                    {getZodiacLabel(sign, lang)}
                  </option>
                ))}
              </select>
            </div>

            {/* Smoking & Drinking */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="filter-smoking" className="mb-1.5 block text-xs font-semibold">
                  {tr('Курение', 'Smoking')}
                </label>
                <select
                  id="filter-smoking"
                  value={draft.smoking}
                  onChange={(e) => setDraft((d) => ({ ...d, smoking: e.target.value }))}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  <option value="">{tr('Не важно', 'Any')}</option>
                  {SMOKING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {getHabitLabel(opt, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-drinking" className="mb-1.5 block text-xs font-semibold">
                  {tr('Алкоголь', 'Drinking')}
                </label>
                <select
                  id="filter-drinking"
                  value={draft.drinking}
                  onChange={(e) => setDraft((d) => ({ ...d, drinking: e.target.value }))}
                  className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  <option value="">{tr('Не важно', 'Any')}</option>
                  {DRINKING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {getHabitLabel(opt, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Footer CTA */}
        <div className="border-t-2 border-[#262144]/15 px-5 py-4 dark:border-[#3D3669] sm:px-6">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="pixel-btn h-12 w-full rounded-xl bg-[#FF3E6C] px-6 font-pixel text-sm font-bold text-white disabled:opacity-60"
          >
            {saving ? tr('Применяем...', 'Applying...') : tr('Применить фильтры', 'Apply Filters')}
          </button>
        </div>
      </div>
    </div>
  );
};
