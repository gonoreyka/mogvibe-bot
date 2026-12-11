import React, { useEffect, useRef, useState } from 'react';
import { Heart, RotateCcw, Sparkles, Trophy, Users, X, Zap } from 'lucide-react';
import type { GameLeaderboardEntry, MiniGameId, Profile } from '../types';
import { GAME_REVIVE_STARS_COST, VIBE_BLITZ_QUESTIONS, evaluateVibeBlitzArchetype } from '../lib/domain';
import { getCityLabel, getGameLabel, useI18n } from '../lib/i18n';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelCrown,
  PixelGamepadIcon,
  PixelHeart,
  PixelMascot,
  PixelStar,
  PixelTrophyIcon,
  PixelWheelIcon,
} from './PixelArt';

interface MiniGamesModalProps {
  open: boolean;
  me: Profile;
  partners: Profile[];
  gameLeaderboard: GameLeaderboardEntry[];
  gamesRewardsLeft: number;
  wheelSpinsLeft: number;
  onClose: () => void;
  onClaimReward: (
    gameId: MiniGameId,
    score: number,
    partnerName?: string
  ) => Promise<{ awarded: boolean; rewardLabel: string; isNewRecord?: boolean } | null>;
  onReviveGame: () => Promise<boolean>;
  onApplyMoodStatus: (mood: string) => Promise<void>;
  onOpenWheel: () => void;
}

type GameTab = 'coop' | 'catcher' | 'memory' | 'blitz' | 'top';

interface FallingItem {
  id: number;
  x: number;
  y: number;
  speed: number;
  kind: 'heart' | 'star' | 'bomb' | 'coop_orb' | 'life';
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface MemoryCard {
  id: number;
  symbol: string;
  color: string;
  flipped: boolean;
  matched: boolean;
}

const MEMORY_SYMBOLS = [
  { symbol: '♥', color: '#FF3E6C' },
  { symbol: '★', color: '#FFD147' },
  { symbol: '◆', color: '#38BDF8' },
  { symbol: '⚡', color: '#2CE8C6' },
  { symbol: '♛', color: '#A78BFA' },
  { symbol: '♪', color: '#FF7A45' },
];

function createShuffledDeck(): MemoryCard[] {
  const doubled = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((item, idx) => ({
    id: idx,
    symbol: item.symbol,
    color: item.color,
    flipped: false,
    matched: false,
  }));
}

export const MiniGamesModal: React.FC<MiniGamesModalProps> = ({
  open,
  me,
  partners,
  gameLeaderboard,
  gamesRewardsLeft,
  wheelSpinsLeft,
  onClose,
  onClaimReward,
  onReviveGame,
  onApplyMoodStatus,
  onOpenWheel,
}) => {
  const { lang, tr } = useI18n();
  const [activeTab, setActiveTab] = useState<GameTab>('coop');
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  const [topFilter, setTopFilter] = useState<'all' | MiniGameId>('all');
  const [reviving, setReviving] = useState(false);

  // ── Game 0: Endless Co-Op Duo Survival (3 ❤ lives, NO timer!) ──────────
  const [selectedPartnerIdx, setSelectedPartnerIdx] = useState(0);
  const [coopState, setCoopState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [coopMyScore, setCoopMyScore] = useState(0);
  const [coopPartnerScore, setCoopPartnerScore] = useState(0);
  const [coopLives, setCoopLives] = useState(3);
  const [coopWave, setCoopWave] = useState(1);
  const [coopCombo, setCoopCombo] = useState(1);
  const [coopBubble, setCoopBubble] = useState('');
  const coopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const coopPaddleXRef = useRef(110);
  const coopSavedPtsRef = useRef({ my: 0, ai: 0 });
  const [coopRunKey, setCoopRunKey] = useState(0);

  // ── Game 1: Endless Solo Heart Catcher (3 ❤ lives, NO timer!) ──────────
  const [catcherState, setCatcherState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [catcherScore, setCatcherScore] = useState(0);
  const [catcherLives, setCatcherLives] = useState(3);
  const [catcherWave, setCatcherWave] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef(160);
  const catcherSavedScoreRef = useRef(0);
  const [catcherRunKey, setCatcherRunKey] = useState(0);

  // ── Game 2: Endless Memory Stages (5 ❤ lives, infinite stages!) ────────
  const [deck, setDeck] = useState<MemoryCard[]>(() => createShuffledDeck());
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [memoryLives, setMemoryLives] = useState(5);
  const [memoryStage, setMemoryStage] = useState(1);
  const [memoryScore, setMemoryScore] = useState(0);
  const [memoryLost, setMemoryLost] = useState(false);

  // ── Game 3: Vibe Blitz Archetype Quiz ──────────────────────────────────
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzTags, setBlitzTags] = useState<('night' | 'cozy' | 'drive' | 'art')[]>([]);
  const [blitzResult, setBlitzResult] = useState<ReturnType<typeof evaluateVibeBlitzArchetype> | null>(null);
  const [moodApplied, setMoodApplied] = useState(false);

  const activePartner = partners[selectedPartnerIdx] ?? partners[0] ?? null;

  useEffect(() => {
    if (!open) {
      setCatcherState('idle');
      setCoopState('idle');
      setRewardBanner(null);
    }
  }, [open]);

  // ── ENDLESS CO-OP DUO SURVIVAL LOOP (Plays until 0 lives!) ─────────────
  useEffect(() => {
    if (!open || activeTab !== 'coop' || coopState !== 'playing') return;
    const canvas = coopCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 228;
    const paddleW = 62;
    const paddleH = 12;
    const paddleY = H - 22;
    let aiX = 225;
    let items: FallingItem[] = [];
    let popups: FloatingPopup[] = [];
    let nextId = 1;
    let spawnAcc = 0;
    let myPts = coopSavedPtsRef.current.my;
    let aiPts = coopSavedPtsRef.current.ai;
    let lives = 3;
    let combo = 1;
    let hitFlash = 0;
    let lastTs = performance.now();
    let rafId = 0;
    const partnerFirstName = activePartner?.name ?? 'Alina';

    setCoopMyScore(myPts);
    setCoopPartnerScore(aiPts);
    setCoopLives(3);
    setCoopCombo(1);
    setCoopWave(1 + Math.floor((myPts + aiPts) / 100));
    setCoopBubble(tr('Выживаем до победного! 🔥', 'Survive as long as we can! 🔥'));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        coopPaddleXRef.current = Math.max(paddleW / 2 + 4, coopPaddleXRef.current - 30);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        coopPaddleXRef.current = Math.min(W - paddleW / 2 - 4, coopPaddleXRef.current + 30);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const endGame = () => {
      const totalTeamScore = myPts + aiPts;
      coopSavedPtsRef.current = { my: myPts, ai: aiPts };
      setCoopState('done');
      playPixelSfx('skip');
      triggerHaptic('medium');
      void onClaimReward('coop_duel', totalTeamScore, partnerFirstName).then((res) => {
        if (res) {
          setRewardBanner(
            res.isNewRecord ? `🏆 ${tr('Новый рекорд!', 'New Record!')} ${res.rewardLabel}` : res.rewardLabel
          );
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      hitFlash = Math.max(0, hitFlash - dt);

      const totalScore = myPts + aiPts;
      const wave = 1 + Math.floor(totalScore / 100);
      setCoopWave(wave);

      // Progressive difficulty curve (faster waves as score grows!)
      const spawnInterval = Math.max(0.28, 0.62 - wave * 0.035);
      const speedBoost = 1 + Math.min(1.15, wave * 0.11);

      spawnAcc += dt;
      if (spawnAcc >= spawnInterval) {
        spawnAcc = 0;
        const roll = Math.random();
        let kind: FallingItem['kind'];
        if (lives < 3 && roll < 0.06) kind = 'life';
        else if (roll < 0.22) kind = 'bomb';
        else if (roll < 0.44) kind = 'coop_orb';
        else if (roll < 0.68) kind = 'star';
        else kind = 'heart';

        items.push({
          id: nextId++,
          x: 22 + Math.random() * (W - 44),
          y: -12,
          speed: (78 + Math.random() * 48) * speedBoost,
          kind,
        });
      }

      // Partner AI assists on right side / nearest non-bomb
      const aiTarget = items
        .filter((it) => it.kind !== 'bomb' && it.y > 10 && it.y < paddleY)
        .sort((a, b) => Math.abs(a.x - aiX) - Math.abs(b.x - aiX))[0];
      if (aiTarget) {
        const diff = aiTarget.x - aiX;
        aiX += Math.max(-145 * dt, Math.min(145 * dt, diff * 4.8 * dt));
      }
      aiX = Math.max(paddleW / 2 + 4, Math.min(W - paddleW / 2 - 4, aiX));

      // Render arena
      ctx.fillStyle = hitFlash > 0 ? '#381226' : '#131028';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(167,139,250,0.12)';
      for (let gx = 0; gx < W; gx += 16) {
        for (let gy = 0; gy < H; gy += 16) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      const myLeft = coopPaddleXRef.current - paddleW / 2;
      const aiLeft = aiX - paddleW / 2;
      const kept: FallingItem[] = [];

      for (const it of items) {
        it.y += it.speed * dt;
        const hitMe =
          it.y + 8 >= paddleY &&
          it.y - 8 <= paddleY + paddleH &&
          it.x >= myLeft - 6 &&
          it.x <= myLeft + paddleW + 6;
        const hitAi =
          !hitMe &&
          it.y + 8 >= paddleY - 2 &&
          it.y - 8 <= paddleY + paddleH &&
          it.x >= aiLeft - 4 &&
          it.x <= aiLeft + paddleW + 4;

        if (hitMe) {
          if (it.kind === 'bomb') {
            lives = Math.max(0, lives - 1);
            combo = 1;
            hitFlash = 0.25;
            setCoopLives(lives);
            setCoopCombo(1);
            playPixelSfx('skip');
            popups.push({ x: it.x, y: paddleY - 12, text: '-1 ❤', color: '#FF3E6C', life: 0.7 });
            setCoopBubble(tr('Осторожно, бомба! 💥', 'Watch out for bombs! 💥'));
            if (lives <= 0) {
              endGame();
              return;
            }
          } else if (it.kind === 'life') {
            lives = Math.min(3, lives + 1);
            setCoopLives(lives);
            playPixelSfx('levelup');
            popups.push({ x: it.x, y: paddleY - 12, text: '+1 ❤', color: '#2CE8C6', life: 0.8 });
          } else {
            const gain = (it.kind === 'coop_orb' ? 20 : it.kind === 'star' ? 15 : 10) * combo;
            myPts += gain;
            combo = Math.min(4, combo + (it.kind === 'coop_orb' ? 1 : 0));
            setCoopMyScore(myPts);
            setCoopCombo(combo);
            playPixelSfx(it.kind === 'coop_orb' ? 'coin' : 'pop');
            popups.push({
              x: it.x,
              y: paddleY - 12,
              text: `+${gain}`,
              color: it.kind === 'coop_orb' ? '#2CE8C6' : '#FFD147',
              life: 0.6,
            });
          }
          continue;
        }

        if (hitAi) {
          if (it.kind !== 'bomb') {
            const gain = it.kind === 'coop_orb' ? 15 : 10;
            aiPts += gain;
            setCoopPartnerScore(aiPts);
            popups.push({ x: it.x, y: paddleY - 12, text: `+${gain}`, color: '#A78BFA', life: 0.55 });
          }
          continue;
        }

        // Missed a heart/orb on floor -> lose 1 life!
        if (it.y > H + 8) {
          if (it.kind === 'heart' || it.kind === 'coop_orb') {
            lives = Math.max(0, lives - 1);
            combo = 1;
            hitFlash = 0.2;
            setCoopLives(lives);
            setCoopCombo(1);
            playPixelSfx('skip');
            popups.push({ x: Math.min(W - 24, Math.max(24, it.x)), y: H - 20, text: '-1 ❤', color: '#FF3E6C', life: 0.7 });
            if (lives <= 0) {
              endGame();
              return;
            }
          }
          continue;
        }

        kept.push(it);

        // Draw falling sprite
        const px = Math.round(it.x);
        const py = Math.round(it.y);
        if (it.kind === 'heart') {
          ctx.fillStyle = '#FF3E6C';
          ctx.fillRect(px - 6, py - 4, 5, 5);
          ctx.fillRect(px + 1, py - 4, 5, 5);
          ctx.fillRect(px - 5, py + 1, 10, 4);
          ctx.fillRect(px - 2, py + 5, 4, 3);
        } else if (it.kind === 'life') {
          ctx.fillStyle = '#2CE8C6';
          ctx.fillRect(px - 6, py - 6, 12, 12);
          ctx.fillStyle = '#11101E';
          ctx.fillRect(px - 1, py - 4, 2, 8);
          ctx.fillRect(px - 4, py - 1, 8, 2);
        } else if (it.kind === 'star') {
          ctx.fillStyle = '#FFD147';
          ctx.fillRect(px - 2, py - 7, 4, 14);
          ctx.fillRect(px - 7, py - 2, 14, 4);
        } else if (it.kind === 'coop_orb') {
          ctx.fillStyle = '#2CE8C6';
          ctx.fillRect(px - 5, py - 5, 10, 10);
          ctx.fillStyle = '#FFF8EE';
          ctx.fillRect(px - 2, py - 2, 4, 4);
        } else {
          ctx.fillStyle = '#64748B';
          ctx.fillRect(px - 6, py - 5, 12, 11);
          ctx.fillStyle = '#FF3E6C';
          ctx.fillRect(px - 1, py - 8, 3, 3);
        }
      }
      items = kept;

      // Draw partner paddle (Violet) & player paddle (Mint)
      ctx.fillStyle = '#A78BFA';
      ctx.fillRect(Math.round(aiLeft), paddleY, paddleW, paddleH);
      ctx.fillStyle = '#FFF8EE';
      ctx.fillRect(Math.round(aiLeft + 4), paddleY + 2, paddleW - 8, 2);

      ctx.fillStyle = '#2CE8C6';
      ctx.fillRect(Math.round(myLeft), paddleY, paddleW, paddleH);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(myLeft + 4), paddleY + 2, paddleW - 8, 3);

      // Floating popups
      popups = popups.filter((p) => p.life > 0);
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      for (const p of popups) {
        p.y -= 28 * dt;
        p.life -= dt;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeTab, coopState, coopRunKey, activePartner, onClaimReward, tr]);

  // ── ENDLESS SOLO HEART CATCHER LOOP (Plays until 0 lives!) ─────────────
  useEffect(() => {
    if (!open || activeTab !== 'catcher' || catcherState !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 228;
    const paddleW = 68;
    const paddleH = 12;
    const paddleY = H - 22;
    let items: FallingItem[] = [];
    let popups: FloatingPopup[] = [];
    let nextId = 1;
    let spawnAcc = 0;
    let score = catcherSavedScoreRef.current;
    let lives = 3;
    let hitFlash = 0;
    let lastTs = performance.now();
    let rafId = 0;

    setCatcherScore(score);
    setCatcherLives(3);
    setCatcherWave(1 + Math.floor(score / 80));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        paddleXRef.current = Math.max(paddleW / 2 + 4, paddleXRef.current - 30);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        paddleXRef.current = Math.min(W - paddleW / 2 - 4, paddleXRef.current + 30);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const endGame = () => {
      catcherSavedScoreRef.current = score;
      setCatcherState('done');
      playPixelSfx('skip');
      triggerHaptic('medium');
      void onClaimReward('heart_catcher', score).then((res) => {
        if (res) {
          setRewardBanner(
            res.isNewRecord ? `🏆 ${tr('Новый рекорд!', 'New Record!')} ${res.rewardLabel}` : res.rewardLabel
          );
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      hitFlash = Math.max(0, hitFlash - dt);

      const wave = 1 + Math.floor(score / 80);
      setCatcherWave(wave);

      const spawnInterval = Math.max(0.32, 0.72 - wave * 0.04);
      const speedBoost = 1 + Math.min(1.2, wave * 0.12);

      spawnAcc += dt;
      if (spawnAcc >= spawnInterval) {
        spawnAcc = 0;
        const roll = Math.random();
        let kind: FallingItem['kind'];
        if (lives < 3 && roll < 0.06) kind = 'life';
        else if (roll < 0.24) kind = 'bomb';
        else if (roll < 0.48) kind = 'star';
        else kind = 'heart';

        items.push({
          id: nextId++,
          x: 20 + Math.random() * (W - 40),
          y: -12,
          speed: (82 + Math.random() * 44) * speedBoost,
          kind,
        });
      }

      ctx.fillStyle = hitFlash > 0 ? '#381226' : '#141226';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let gx = 0; gx < W; gx += 16) {
        for (let gy = 0; gy < H; gy += 16) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      const pLeft = paddleXRef.current - paddleW / 2;
      const kept: FallingItem[] = [];

      for (const it of items) {
        it.y += it.speed * dt;
        const hit =
          it.y + 8 >= paddleY &&
          it.y - 8 <= paddleY + paddleH &&
          it.x >= pLeft - 6 &&
          it.x <= pLeft + paddleW + 6;

        if (hit) {
          if (it.kind === 'bomb') {
            lives = Math.max(0, lives - 1);
            hitFlash = 0.25;
            setCatcherLives(lives);
            playPixelSfx('skip');
            popups.push({ x: it.x, y: paddleY - 12, text: '-1 ❤', color: '#FF3E6C', life: 0.7 });
            if (lives <= 0) {
              endGame();
              return;
            }
          } else if (it.kind === 'life') {
            lives = Math.min(3, lives + 1);
            setCatcherLives(lives);
            playPixelSfx('levelup');
            popups.push({ x: it.x, y: paddleY - 12, text: '+1 ❤', color: '#2CE8C6', life: 0.8 });
          } else {
            const gain = it.kind === 'star' ? 20 : 10;
            score += gain;
            setCatcherScore(score);
            playPixelSfx(it.kind === 'star' ? 'coin' : 'pop');
            popups.push({
              x: it.x,
              y: paddleY - 12,
              text: `+${gain}`,
              color: it.kind === 'star' ? '#FFD147' : '#FF3E6C',
              life: 0.6,
            });
          }
          continue;
        }

        if (it.y > H + 8) {
          if (it.kind === 'heart') {
            lives = Math.max(0, lives - 1);
            hitFlash = 0.2;
            setCatcherLives(lives);
            playPixelSfx('skip');
            popups.push({ x: Math.min(W - 24, Math.max(24, it.x)), y: H - 20, text: '-1 ❤', color: '#FF3E6C', life: 0.7 });
            if (lives <= 0) {
              endGame();
              return;
            }
          }
          continue;
        }

        kept.push(it);
        const px = Math.round(it.x);
        const py = Math.round(it.y);
        if (it.kind === 'heart') {
          ctx.fillStyle = '#FF3E6C';
          ctx.fillRect(px - 6, py - 4, 5, 5);
          ctx.fillRect(px + 1, py - 4, 5, 5);
          ctx.fillRect(px - 5, py + 1, 10, 4);
          ctx.fillRect(px - 2, py + 5, 4, 3);
        } else if (it.kind === 'life') {
          ctx.fillStyle = '#2CE8C6';
          ctx.fillRect(px - 6, py - 6, 12, 12);
          ctx.fillStyle = '#11101E';
          ctx.fillRect(px - 1, py - 4, 2, 8);
          ctx.fillRect(px - 4, py - 1, 8, 2);
        } else if (it.kind === 'star') {
          ctx.fillStyle = '#FFD147';
          ctx.fillRect(px - 2, py - 7, 4, 14);
          ctx.fillRect(px - 7, py - 2, 14, 4);
        } else {
          ctx.fillStyle = '#64748B';
          ctx.fillRect(px - 6, py - 5, 12, 11);
          ctx.fillStyle = '#FF3E6C';
          ctx.fillRect(px - 1, py - 8, 3, 3);
        }
      }
      items = kept;

      ctx.fillStyle = '#FF3E6C';
      ctx.fillRect(Math.round(pLeft), paddleY, paddleW, paddleH);
      ctx.fillStyle = '#FFF8EE';
      ctx.fillRect(Math.round(pLeft + 4), paddleY + 2, paddleW - 8, 3);

      popups = popups.filter((p) => p.life > 0);
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      for (const p of popups) {
        p.y -= 28 * dt;
        p.life -= dt;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeTab, catcherState, catcherRunKey, onClaimReward, tr]);

  const handleRevive = async (mode: 'coop' | 'catcher' | 'memory') => {
    if (reviving) return;
    setReviving(true);
    try {
      const ok = await onReviveGame();
      if (ok) {
        playPixelSfx('levelup');
        triggerHaptic('success');
        emitPixelBurst('levelup', window.innerWidth * 0.5, window.innerHeight * 0.4, '+3 ❤ REVIVE!');
        setRewardBanner(null);
        if (mode === 'coop') {
          setCoopState('playing');
          setCoopRunKey((k) => k + 1);
        } else if (mode === 'catcher') {
          setCatcherState('playing');
          setCatcherRunKey((k) => k + 1);
        } else {
          setMemoryLives(5);
          setMemoryLost(false);
          setSelectedIds([]);
        }
      }
    } finally {
      setReviving(false);
    }
  };

  // ── Endless Memory Card Tap ────────────────────────────────────────────
  const handleCardFlip = (cardId: number) => {
    if (memoryLost || selectedIds.length >= 2) return;
    const card = deck.find((c) => c.id === cardId);
    if (!card || card.flipped || card.matched) return;

    playPixelSfx('tap');
    const nextDeck = deck.map((c) => (c.id === cardId ? { ...c, flipped: true } : c));
    const nextSelected = [...selectedIds, cardId];
    setDeck(nextDeck);
    setSelectedIds(nextSelected);

    if (nextSelected.length === 2) {
      const [firstId, secondId] = nextSelected;
      const first = nextDeck.find((c) => c.id === firstId)!;
      const second = nextDeck.find((c) => c.id === secondId)!;

      if (first.symbol === second.symbol) {
        window.setTimeout(() => {
          playPixelSfx('coin');
          const matchedDeck = nextDeck.map((c) =>
            c.id === firstId || c.id === secondId ? { ...c, matched: true } : c
          );
          const nextScore = memoryScore + 25 * memoryStage;
          setDeck(matchedDeck);
          setSelectedIds([]);
          setMemoryScore(nextScore);

          if (matchedDeck.every((c) => c.matched)) {
            // Endless next stage!
            playPixelSfx('levelup');
            emitPixelBurst('match', window.innerWidth * 0.5, window.innerHeight * 0.4, `Stage ${memoryStage + 1}!`);
            window.setTimeout(() => {
              setMemoryStage((s) => s + 1);
              setMemoryLives((l) => Math.min(5, l + 2));
              setDeck(createShuffledDeck());
            }, 550);
          }
        }, 240);
      } else {
        window.setTimeout(() => {
          const nextLives = Math.max(0, memoryLives - 1);
          setMemoryLives(nextLives);
          setDeck((prev) =>
            prev.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c
            )
          );
          setSelectedIds([]);
          if (nextLives <= 0) {
            setMemoryLost(true);
            playPixelSfx('skip');
            void onClaimReward('vibe_memory', memoryScore).then((res) => {
              if (res) setRewardBanner(res.rewardLabel);
            });
          }
        }, 520);
      }
    }
  };

  if (!open) return null;

  const filteredLeaderboard =
    topFilter === 'all'
      ? gameLeaderboard
      : gameLeaderboard.filter((e) => e.topGame === topFilter);

  const renderLives = (count: number, max = 3) => (
    <div className="flex items-center gap-1" aria-label={`${count} / ${max} lives`}>
      {Array.from({ length: max }).map((_, idx) => (
        <Heart
          key={idx}
          className={`h-4 w-4 transition-transform ${
            idx < count
              ? 'fill-[#FF3E6C] text-[#FF3E6C] scale-100'
              : 'fill-transparent text-[#5A557A]/40 scale-90'
          }`}
        />
      ))}
    </div>
  );

  const moveCanvasPaddle = (
    clientX: number,
    canvasEl: HTMLCanvasElement | null,
    ref: React.MutableRefObject<number>
  ) => {
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * 320;
    ref.current = Math.max(36, Math.min(284, relX));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#090814]/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigames-title"
      data-testid="minigames-modal"
    >
      <div className="pixel-card anim-pixel-pop flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#16132B] dark:text-[#F6F5FF] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#262144]/15 px-4 py-3.5 dark:border-[#3D3669] sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147] text-[#11101E]">
              <PixelGamepadIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="minigames-title" className="truncate font-display text-lg font-bold leading-tight">
                {tr('Аркада на выживание и Топ', 'Endless Arcade & Top')}
              </h2>
              <p className="truncate text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  `Без таймера — играй пока не проиграешь! · Призов сегодня: ${gamesRewardsLeft}/3`,
                  `No timers — survive until 0 lives! · Daily prizes: ${gamesRewardsLeft}/3`
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                onClose();
                onOpenWheel();
              }}
              className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2CE8C6] px-2.5 font-pixel text-[11px] font-bold text-[#11101E] sm:px-3"
            >
              <PixelWheelIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{tr('Колесо', 'Wheel')}</span>
              <span>({wheelSpinsLeft})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Закрыть игры', 'Close games')}
              className="pixel-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 5 Tabs with smooth fade */}
        <div className="border-b border-[#262144]/10 px-4 py-2.5 dark:border-[#3D3669]/60">
          <div className="scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-8">
            {(
              [
                { id: 'coop', label: tr('Дуэль Пар', 'Duo Survival') },
                { id: 'catcher', label: tr('Ловец 2D', 'Catcher 2D') },
                { id: 'memory', label: tr('Пары ∞', 'Pairs ∞') },
                { id: 'blitz', label: tr('Вайб-Блиц', 'Vibe Blitz') },
                { id: 'top', label: tr('Топ 🏆', 'Top 🏆') },
              ] as { id: GameTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`minigame-tab-${t.id}`}
                onClick={() => {
                  playPixelSfx('tap');
                  setActiveTab(t.id);
                  setRewardBanner(null);
                }}
                className={`min-h-[38px] shrink-0 rounded-xl border-2 px-3 font-pixel text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === t.id
                    ? 'border-[#11101E] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                    : 'border-[#262144]/15 bg-white text-[#5A557A] dark:border-[#3D3669] dark:bg-[#1F1B3A] dark:text-[#C5C0E6]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {rewardBanner && (
            <div className="anim-pixel-pop flex items-center justify-between gap-2 rounded-2xl border-2 border-[#2CE8C6] bg-[#2CE8C6]/15 px-3.5 py-2.5 text-xs font-bold text-[#0F6E5D] dark:text-[#2CE8C6]">
              <span>{rewardBanner}</span>
              <Sparkles className="h-4 w-4 shrink-0" />
            </div>
          )}

          {/* TAB 1: ENDLESS CO-OP DUO SURVIVAL */}
          {activeTab === 'coop' && (
            <div className="space-y-3.5">
              {/* Partner picker */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                  <Users className="h-4 w-4 text-[#A78BFA]" />
                  <span>{tr('Напарник:', 'Partner:')}</span>
                </div>
                <div className="scroll-fade-x flex flex-1 items-center gap-1.5 overflow-x-auto pr-6">
                  {partners.slice(0, 6).map((p, idx) => (
                    <button
                      key={p.userId}
                      type="button"
                      disabled={coopState === 'playing'}
                      onClick={() => setSelectedPartnerIdx(idx)}
                      className={`h-8 shrink-0 rounded-lg border px-2.5 text-[11px] font-bold whitespace-nowrap ${
                        selectedPartnerIdx === idx
                          ? 'border-[#A78BFA] bg-[#A78BFA]/20 text-[#A78BFA]'
                          : 'border-[#262144]/15 text-[#5A557A] dark:border-[#3D3669] dark:text-[#B4AFD6]'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Endless Survival HUD (Lives + Wave + Score — NO TIMER!) */}
              <div
                data-testid="coop-endless-hud"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#262144]/15 bg-white px-3.5 py-2.5 dark:border-[#3D3669] dark:bg-[#1B1930]"
              >
                <div className="flex items-center gap-2.5">
                  {renderLives(coopLives, 3)}
                  <span className="font-mono-num rounded-md bg-[#A78BFA]/20 px-2 py-0.5 text-[11px] font-bold text-[#A78BFA]">
                    Lv.{coopWave}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono-num text-xs font-bold">
                  <span className="text-[#2CE8C6]">
                    {tr('Ты', 'You')}: {coopMyScore}
                  </span>
                  <span className="text-[#A78BFA]">
                    {activePartner?.name ?? 'AI'}: {coopPartnerScore}
                  </span>
                  <span className="text-[#FFD147]">×{coopCombo}</span>
                </div>
              </div>

              {/* Canvas */}
              <div className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border-2 border-[#3D3669] bg-[#131028]">
                <canvas
                  ref={coopCanvasRef}
                  width={320}
                  height={228}
                  data-testid="coop-canvas"
                  onMouseMove={(e) => moveCanvasPaddle(e.clientX, coopCanvasRef.current, coopPaddleXRef)}
                  onTouchMove={(e) => {
                    if (e.touches[0]) moveCanvasPaddle(e.touches[0].clientX, coopCanvasRef.current, coopPaddleXRef);
                  }}
                  className="block h-[228px] w-full touch-none select-none"
                />

                {coopState === 'idle' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#110F22]/85 p-5 text-center text-white">
                    <PixelMascot mood="party" size={48} />
                    <h3 className="mt-2 font-display text-lg font-bold">
                      {tr('Дуэль Пар · Выживание ∞', 'Duo Survival ∞')}
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-white/80">
                      {tr(
                        'Лови сердца и бирюзовые сферы вместе с напарником! У вас 3 ❤ — игра длится, пока не проиграешь.',
                        'Catch hearts & orbs with your duo partner! 3 ❤ lives — endless waves until game over.'
                      )}
                    </p>
                    <button
                      type="button"
                      data-testid="start-coop-btn"
                      onClick={() => {
                        playPixelSfx('coin');
                        coopSavedPtsRef.current = { my: 0, ai: 0 };
                        setRewardBanner(null);
                        setCoopState('playing');
                        setCoopRunKey((k) => k + 1);
                      }}
                      className="pixel-btn mt-4 h-11 rounded-xl bg-[#2CE8C6] px-6 font-pixel text-xs font-bold text-[#11101E]"
                    >
                      {tr('Начать выживание!', 'Start Survival!')}
                    </button>
                  </div>
                )}

                {coopState === 'done' && (
                  <div
                    data-testid="coop-gameover-overlay"
                    className="absolute inset-0 flex flex-col items-center justify-center bg-[#110F22]/92 p-4 text-center text-white"
                  >
                    <div className="font-pixel text-xs font-bold text-[#FF3E6C]">
                      {tr('ЖИЗНИ ЗАКОНЧИЛИСЬ!', 'GAME OVER!')}
                    </div>
                    <div className="font-mono-num mt-1 text-2xl font-black text-[#FFD147]">
                      {coopMyScore + coopPartnerScore} {tr('очков', 'pts')}
                    </div>
                    <div className="mt-3 flex w-full max-w-[260px] flex-col gap-2">
                      <button
                        type="button"
                        data-testid="coop-revive-btn"
                        disabled={reviving}
                        onClick={() => void handleRevive('coop')}
                        className="pixel-btn inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF3E6C] to-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                      >
                        <Zap className="h-4 w-4" />
                        <span>
                          {tr(
                            `Вторая жизнь (+3 ❤) · ${GAME_REVIVE_STARS_COST} 💎`,
                            `Second Chance (+3 ❤) · ${GAME_REVIVE_STARS_COST} 💎`
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          coopSavedPtsRef.current = { my: 0, ai: 0 };
                          setRewardBanner(null);
                          setCoopState('playing');
                          setCoopRunKey((k) => k + 1);
                        }}
                        className="pixel-btn inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 font-pixel text-xs font-bold text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{tr('Сначала', 'Restart')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {coopBubble && coopState === 'playing' && (
                <div className="text-center text-xs font-semibold text-[#A78BFA]">{coopBubble}</div>
              )}
            </div>
          )}

          {/* TAB 2: ENDLESS SOLO HEART CATCHER */}
          {activeTab === 'catcher' && (
            <div className="space-y-3.5">
              <div
                data-testid="catcher-endless-hud"
                className="flex items-center justify-between rounded-2xl border-2 border-[#262144]/15 bg-white px-4 py-2.5 dark:border-[#3D3669] dark:bg-[#1B1930]"
              >
                <div className="flex items-center gap-2.5">
                  {renderLives(catcherLives, 3)}
                  <span className="font-mono-num rounded-md bg-[#FF3E6C]/15 px-2 py-0.5 text-[11px] font-bold text-[#FF3E6C]">
                    Lv.{catcherWave}
                  </span>
                </div>
                <div className="font-mono-num text-sm font-bold text-[#FFD147]">
                  {tr('Счёт', 'Score')}: {catcherScore}
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border-2 border-[#3D3669] bg-[#141226]">
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={228}
                  data-testid="catcher-canvas"
                  onMouseMove={(e) => moveCanvasPaddle(e.clientX, canvasRef.current, paddleXRef)}
                  onTouchMove={(e) => {
                    if (e.touches[0]) moveCanvasPaddle(e.touches[0].clientX, canvasRef.current, paddleXRef);
                  }}
                  className="block h-[228px] w-full touch-none select-none"
                />

                {catcherState === 'idle' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#110F22]/85 p-5 text-center text-white">
                    <PixelHeart className="h-10 w-10 text-[#FF3E6C]" />
                    <h3 className="mt-2 font-display text-lg font-bold">
                      {tr('Ловец 2D · Бесконечный режим', 'Heart Catcher · Endless')}
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-white/80">
                      {tr(
                        'Не роняй сердца и уклоняйся от бомб! Без таймера — ставь абсолютный рекорд.',
                        'Catch hearts, dodge bombs! No timer — climb as high as you can.'
                      )}
                    </p>
                    <button
                      type="button"
                      data-testid="start-catcher-btn"
                      onClick={() => {
                        playPixelSfx('coin');
                        catcherSavedScoreRef.current = 0;
                        setRewardBanner(null);
                        setCatcherState('playing');
                        setCatcherRunKey((k) => k + 1);
                      }}
                      className="pixel-btn mt-4 h-11 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-xs font-bold text-white"
                    >
                      {tr('Поехали!', 'Play Endless!')}
                    </button>
                  </div>
                )}

                {catcherState === 'done' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#110F22]/92 p-4 text-center text-white">
                    <div className="font-pixel text-xs font-bold text-[#FF3E6C]">
                      {tr('ИГРА ОКОНЧЕНА', 'GAME OVER')}
                    </div>
                    <div className="font-mono-num mt-1 text-2xl font-black text-[#FFD147]">
                      {catcherScore} {tr('очков', 'pts')}
                    </div>
                    <div className="mt-3 flex w-full max-w-[260px] flex-col gap-2">
                      <button
                        type="button"
                        disabled={reviving}
                        onClick={() => void handleRevive('catcher')}
                        className="pixel-btn inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF3E6C] to-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                      >
                        <Zap className="h-4 w-4" />
                        <span>
                          {tr(
                            `Продолжить (+3 ❤) · ${GAME_REVIVE_STARS_COST} 💎`,
                            `Revive (+3 ❤) · ${GAME_REVIVE_STARS_COST} 💎`
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          catcherSavedScoreRef.current = 0;
                          setRewardBanner(null);
                          setCatcherState('playing');
                          setCatcherRunKey((k) => k + 1);
                        }}
                        className="pixel-btn inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 font-pixel text-xs font-bold text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{tr('Заново', 'Restart')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ENDLESS MEMORY STAGES */}
          {activeTab === 'memory' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between rounded-2xl border-2 border-[#262144]/15 bg-white px-4 py-2.5 dark:border-[#3D3669] dark:bg-[#1B1930]">
                <div className="flex items-center gap-2">
                  {renderLives(memoryLives, 5)}
                  <span className="font-mono-num text-xs font-bold text-[#A78BFA]">
                    {tr(`Этап ${memoryStage}`, `Stage ${memoryStage}`)}
                  </span>
                </div>
                <div className="font-mono-num text-sm font-bold text-[#FFD147]">
                  {memoryScore} {tr('очк.', 'pts')}
                </div>
              </div>

              {memoryLost ? (
                <div className="rounded-2xl border-2 border-[#FF3E6C]/40 bg-[#1B1930] p-6 text-center text-white">
                  <div className="font-pixel text-sm font-bold text-[#FF3E6C]">
                    {tr(`Вы продержались до этапа ${memoryStage}!`, `Reached Stage ${memoryStage}!`)}
                  </div>
                  <div className="font-mono-num mt-1 text-3xl font-black text-[#FFD147]">
                    {memoryScore} {tr('очков', 'pts')}
                  </div>
                  <div className="mx-auto mt-4 flex max-w-xs flex-col gap-2">
                    <button
                      type="button"
                      disabled={reviving}
                      onClick={() => void handleRevive('memory')}
                      className="pixel-btn h-11 rounded-xl bg-gradient-to-r from-[#FF3E6C] to-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                    >
                      {tr(
                        `Вторая жизнь (+5 ❤) · ${GAME_REVIVE_STARS_COST} 💎`,
                        `Revive (+5 ❤) · ${GAME_REVIVE_STARS_COST} 💎`
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeck(createShuffledDeck());
                        setMemoryLives(5);
                        setMemoryStage(1);
                        setMemoryScore(0);
                        setMemoryLost(false);
                        setSelectedIds([]);
                      }}
                      className="pixel-btn h-10 rounded-xl bg-white/15 font-pixel text-xs font-bold text-white"
                    >
                      {tr('Начать заново', 'Restart')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2.5">
                  {deck.map((card) => {
                    const shown = card.flipped || card.matched;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleCardFlip(card.id)}
                        className={`flex h-16 items-center justify-center rounded-2xl border-2 text-2xl font-bold transition-transform active:scale-95 sm:h-20 ${
                          card.matched
                            ? 'border-[#2CE8C6] bg-[#2CE8C6]/15'
                            : shown
                              ? 'border-[#FFD147] bg-[#141226]'
                              : 'border-[#262144]/20 bg-white hover:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#1B1930]'
                        }`}
                        style={{ color: shown ? card.color : undefined }}
                      >
                        {shown ? card.symbol : '?'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: VIBE BLITZ */}
          {activeTab === 'blitz' && (
            <div className="space-y-4">
              {blitzResult ? (
                <div className="rounded-2xl border-2 border-[#A78BFA]/45 bg-[#1B1930] p-5 text-center text-white">
                  <PixelCrown className="mx-auto h-8 w-8 text-[#FFD147]" />
                  <h3 className="mt-2 font-display text-xl font-bold">{blitzResult.title}</h3>
                  <p className="mt-1 text-xs text-white/80">{blitzResult.desc}</p>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                    <button
                      type="button"
                      disabled={moodApplied}
                      onClick={async () => {
                        await onApplyMoodStatus(blitzResult.mood);
                        setMoodApplied(true);
                        playPixelSfx('coin');
                      }}
                      className="pixel-btn h-10 rounded-xl bg-[#2CE8C6] px-4 font-pixel text-xs font-bold text-[#11101E]"
                    >
                      {moodApplied
                        ? tr('Статус применён ✓', 'Applied to profile ✓')
                        : tr('Поставить статус в профиль', 'Set as profile status')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBlitzIdx(0);
                        setBlitzTags([]);
                        setBlitzResult(null);
                        setMoodApplied(false);
                      }}
                      className="pixel-btn h-10 rounded-xl bg-white/15 px-4 font-pixel text-xs font-bold text-white"
                    >
                      {tr('Пройти ещё раз', 'Play Again')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border-2 border-[#262144]/15 bg-white p-4 dark:border-[#3D3669] dark:bg-[#1B1930]">
                  <div className="flex items-center justify-between text-xs font-bold text-[#A78BFA]">
                    <span>
                      {tr(`Вопрос ${blitzIdx + 1}/${VIBE_BLITZ_QUESTIONS.length}`, `Question ${blitzIdx + 1}/${VIBE_BLITZ_QUESTIONS.length}`)}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold">
                    {VIBE_BLITZ_QUESTIONS[blitzIdx]?.question}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {VIBE_BLITZ_QUESTIONS[blitzIdx] &&
                      [VIBE_BLITZ_QUESTIONS[blitzIdx].optionA, VIBE_BLITZ_QUESTIONS[blitzIdx].optionB].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => {
                            playPixelSfx('tap');
                            const nextTags = [...blitzTags, opt.trait];
                            if (blitzIdx + 1 >= VIBE_BLITZ_QUESTIONS.length) {
                              const archetype = evaluateVibeBlitzArchetype(nextTags);
                              setBlitzResult(archetype);
                              void onClaimReward('vibe_blitz', 120).then((res) => {
                                if (res) setRewardBanner(res.rewardLabel);
                              });
                            } else {
                              setBlitzTags(nextTags);
                              setBlitzIdx((i) => i + 1);
                            }
                          }}
                          className="pixel-btn min-h-[44px] rounded-xl bg-[#FFF6E8] px-3.5 py-2.5 text-left text-xs font-bold text-[#1D1A33] hover:border-[#FF3E6C] dark:bg-[#141226] dark:text-white"
                        >
                          {opt.label}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CHAMPIONS LEADERBOARD */}
          {activeTab === 'top' && (
            <div data-testid="arcade-leaderboard" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-pixel text-xs font-bold text-[#FFD147]">
                  <Trophy className="h-4 w-4" />
                  <span>{tr('Чемпионы выживания', 'Survival Champions')}</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['all', 'coop_duel', 'heart_catcher', 'vibe_memory'] as const).map((fid) => (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setTopFilter(fid)}
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                        topFilter === fid
                          ? 'bg-[#FFD147] text-[#11101E]'
                          : 'bg-black/5 text-[#5A557A] dark:bg-white/10 dark:text-[#B4AFD6]'
                      }`}
                    >
                      {fid === 'all' ? tr('Все', 'All') : getGameLabel(fid, lang)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#262144]/10 overflow-hidden rounded-2xl border-2 border-[#262144]/15 bg-white dark:divide-[#3D3669]/60 dark:border-[#3D3669] dark:bg-[#1B1930]">
                {filteredLeaderboard.slice(0, 10).map((entry, idx) => {
                  const isMe = entry.userId === me.userId;
                  return (
                    <div
                      key={`${entry.userId}-${entry.topGame}-${idx}`}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                        isMe ? 'bg-[#2CE8C6]/12' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            idx === 0
                              ? 'bg-[#FFD147] text-[#11101E]'
                              : idx === 1
                                ? 'bg-[#CBD5E1] text-[#11101E]'
                                : idx === 2
                                  ? 'bg-[#F59E0B] text-[#11101E]'
                                  : 'bg-black/5 text-[#5A557A] dark:bg-white/10 dark:text-[#B4AFD6]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-pixel text-xs font-bold">
                            {entry.name}
                            {isMe ? tr(' (Ты)', ' (You)') : ''}
                          </div>
                          <div className="truncate text-[10.5px] text-[#5A557A] dark:text-[#B4AFD6]">
                            {getGameLabel(entry.topGame, lang)} · {getCityLabel(entry.city, lang)}
                            {entry.partnerName ? ` · +${entry.partnerName}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono-num text-sm font-black text-[#FFD147]">
                          {entry.bestScore}
                        </div>
                        <div className="text-[10px] text-[#5A557A] dark:text-[#B4AFD6]">
                          {entry.totalWins} {tr('побед', 'runs')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
