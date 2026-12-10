import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, Trophy, Users, X } from 'lucide-react';
import type { GameLeaderboardEntry, MiniGameId, Profile } from '../types';
import {
  VIBE_BLITZ_QUESTIONS,
  evaluateVibeBlitzArchetype,
} from '../lib/domain';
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
  onApplyMoodStatus: (mood: string) => Promise<void>;
  onOpenWheel: () => void;
}

type GameTab = 'coop' | 'catcher' | 'memory' | 'blitz' | 'top';

interface FallingItem {
  id: number;
  x: number;
  y: number;
  speed: number;
  kind: 'heart' | 'star' | 'bomb' | 'coop_orb';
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
  label: string;
  color: string;
  flipped: boolean;
  matched: boolean;
}

const MEMORY_SYMBOLS = [
  { symbol: '♥', label: 'Сердце', color: '#FF3E6C' },
  { symbol: '★', label: 'Звезда', color: '#FFD147' },
  { symbol: '◆', label: 'Алмаз', color: '#38BDF8' },
  { symbol: '⚡', label: 'Искра', color: '#2CE8C6' },
  { symbol: '♛', label: 'Корона', color: '#A78BFA' },
  { symbol: '♪', label: 'Вайб', color: '#FF7A45' },
];

const GAME_LABELS: Record<MiniGameId, string> = {
  coop_duel: 'Дуэль Пар',
  heart_catcher: 'Ловец 2D',
  vibe_memory: 'Пары',
  vibe_blitz: 'Вайб-Блиц',
};

function createShuffledDeck(): MemoryCard[] {
  const doubled = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS];
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled.map((item, idx) => ({
    id: idx,
    symbol: item.symbol,
    label: item.label,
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
  onApplyMoodStatus,
  onOpenWheel,
}) => {
  const [activeTab, setActiveTab] = useState<GameTab>('coop');
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);
  const [topFilter, setTopFilter] = useState<'all' | MiniGameId>('all');

  // ── Game 0: Co-Op / Versus Duo Arena ("Дуэль Пар 2×2") ─────────────────
  const [selectedPartnerIdx, setSelectedPartnerIdx] = useState(0);
  const [coopState, setCoopState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [coopMyScore, setCoopMyScore] = useState(0);
  const [coopPartnerScore, setCoopPartnerScore] = useState(0);
  const [coopCombo, setCoopCombo] = useState(1);
  const [coopTime, setCoopTime] = useState(15);
  const [coopBubble, setCoopBubble] = useState('Готов(а) к дуэли!');
  const coopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const coopPaddleXRef = useRef(110);

  // ── Game 1: Heart Catcher (20s pixel arcade) ───────────────────────────
  const [catcherState, setCatcherState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [catcherScore, setCatcherScore] = useState(0);
  const [catcherTime, setCatcherTime] = useState(20);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef(150);
  const scoreRef = useRef(0);

  // ── Game 2: Pixel Memory (4x3 flip cards) ──────────────────────────────
  const [deck, setDeck] = useState<MemoryCard[]>(() => createShuffledDeck());
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [memoryWon, setMemoryWon] = useState(false);

  // ── Game 3: Vibe Blitz (5 personality questions -> Pixel Archetype) ───
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzTags, setBlitzTags] = useState<('night' | 'cozy' | 'drive' | 'art')[]>([]);
  const [blitzResult, setBlitzResult] = useState<ReturnType<typeof evaluateVibeBlitzArchetype> | null>(
    null
  );
  const [moodApplied, setMoodApplied] = useState(false);

  const activePartner = partners[selectedPartnerIdx] ?? partners[0] ?? null;

  useEffect(() => {
    if (!open) {
      setCatcherState('idle');
      setCoopState('idle');
      setRewardBanner(null);
    }
  }, [open]);

  // ── CO-OP DUO ARENA LOOP (You + Partner on shared 2D Pixel Stage!) ──────
  useEffect(() => {
    if (!open || activeTab !== 'coop' || coopState !== 'playing') return;
    const canvas = coopCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 230;
    const paddleW = 60;
    const paddleH = 12;
    const paddleY = H - 24;
    let aiX = 220;
    let items: FallingItem[] = [];
    let popups: FloatingPopup[] = [];
    let nextId = 1;
    let spawnAcc = 0;
    let myPts = 0;
    let aiPts = 0;
    let combo = 1;
    let lastTs = performance.now();
    let rafId = 0;
    const startTime = performance.now();
    const durationMs = 15000;
    const partnerFirstName = activePartner?.name ?? 'Алина';

    setCoopMyScore(0);
    setCoopPartnerScore(0);
    setCoopCombo(1);
    setCoopTime(15);
    setCoopBubble('Ловим комбо! 🔥');

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        coopPaddleXRef.current = Math.max(paddleW / 2 + 4, coopPaddleXRef.current - 28);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        coopPaddleXRef.current = Math.min(W - paddleW / 2 - 4, coopPaddleXRef.current + 28);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsed = now - startTime;
      setCoopTime(Math.max(0, Math.ceil((durationMs - elapsed) / 1000)));

      if (elapsed >= durationMs) {
        const totalTeamScore = myPts + aiPts;
        setCoopState('done');
        playPixelSfx('levelup');
        triggerHaptic('success');
        emitPixelBurst(
          'match',
          window.innerWidth * 0.5,
          window.innerHeight * 0.42,
          `Дуэт: ${totalTeamScore} очков!`
        );
        void onClaimReward('coop_duel', totalTeamScore, partnerFirstName).then((res) => {
          if (res) {
            setRewardBanner(
              res.isNewRecord ? `🏆 Новый рекорд! ${res.rewardLabel}` : res.rewardLabel
            );
          }
        });
        return;
      }

      spawnAcc += dt;
      if (spawnAcc >= 0.42) {
        spawnAcc = 0;
        const roll = Math.random();
        const kind: FallingItem['kind'] =
          roll < 0.14 ? 'bomb' : roll < 0.36 ? 'coop_orb' : roll < 0.62 ? 'star' : 'heart';
        items.push({
          id: nextId++,
          x: 20 + Math.random() * (W - 40),
          y: -12,
          speed: 90 + Math.random() * 68,
          kind,
        });
      }

      // Friendly partner AI tracks right-side or nearest bonus item
      const aiTarget = items
        .filter((it) => it.kind !== 'bomb' && it.y > 10 && it.y < paddleY)
        .sort((a, b) => Math.abs(a.x - aiX) - Math.abs(b.x - aiX))[0];
      if (aiTarget) {
        const diff = aiTarget.x - aiX;
        aiX += Math.max(-135 * dt, Math.min(135 * dt, diff * 4.5 * dt));
      }
      aiX = Math.max(paddleW / 2 + 4, Math.min(W - paddleW / 2 - 4, aiX));

      // Background
      ctx.fillStyle = '#131028';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(167,139,250,0.1)';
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
            combo = 1;
            myPts = Math.max(0, myPts - 10);
            playPixelSfx('skip');
            popups.push({ x: it.x, y: paddleY - 10, text: '-10', color: '#FF3E6C', life: 0.7 });
            setCoopBubble('Ой, бомба! 💥');
          } else {
            const base = it.kind === 'coop_orb' ? 25 : it.kind === 'star' ? 15 : 10;
            const gain = base * combo;
            myPts += gain;
            combo = Math.min(4, combo + (it.kind === 'coop_orb' ? 1 : 0));
            playPixelSfx(it.kind === 'coop_orb' ? 'coin' : 'pop');
            popups.push({
              x: it.x,
              y: paddleY - 12,
              text: `+${gain}`,
              color: it.kind === 'coop_orb' ? '#FFD147' : '#2CE8C6',
              life: 0.75,
            });
            if (it.kind === 'coop_orb') setCoopBubble(`Синхрон ×${combo}! ⚡`);
          }
          setCoopMyScore(myPts);
          setCoopCombo(combo);
          continue;
        }

        if (hitAi && it.kind !== 'bomb') {
          const gain = it.kind === 'coop_orb' ? 20 : 12;
          aiPts += gain;
          setCoopPartnerScore(aiPts);
          popups.push({ x: it.x, y: paddleY - 12, text: `+${gain}`, color: '#FF6B8A', life: 0.65 });
          if (Math.random() < 0.3) setCoopBubble(`${partnerFirstName}: лови! 💖`);
          continue;
        }

        if (it.y < H + 16) {
          kept.push(it);
          if (it.kind === 'heart') {
            ctx.fillStyle = '#FF3E6C';
            ctx.fillRect(Math.round(it.x - 6), Math.round(it.y - 5), 12, 10);
            ctx.fillStyle = '#FFF8EE';
            ctx.fillRect(Math.round(it.x - 4), Math.round(it.y - 3), 3, 3);
          } else if (it.kind === 'star') {
            ctx.fillStyle = '#FFD147';
            ctx.fillRect(Math.round(it.x - 5), Math.round(it.y - 5), 10, 10);
            ctx.fillRect(Math.round(it.x - 2), Math.round(it.y - 8), 4, 16);
          } else if (it.kind === 'coop_orb') {
            ctx.fillStyle = '#2CE8C6';
            ctx.fillRect(Math.round(it.x - 6), Math.round(it.y - 6), 12, 12);
            ctx.fillStyle = '#FFD147';
            ctx.fillRect(Math.round(it.x - 3), Math.round(it.y - 3), 6, 6);
          } else {
            ctx.fillStyle = '#64748B';
            ctx.fillRect(Math.round(it.x - 6), Math.round(it.y - 6), 12, 12);
            ctx.fillStyle = '#FF3E6C';
            ctx.fillRect(Math.round(it.x - 2), Math.round(it.y - 9), 4, 4);
          }
        }
      }
      items = kept;

      // Draw Partner Paddle (Rose Pink)
      ctx.fillStyle = '#FF3E6C';
      ctx.fillRect(Math.round(aiLeft), paddleY - 2, paddleW, paddleH);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(aiLeft + 4), paddleY, paddleW - 8, 2);

      // Draw Player Paddle (Neon Mint)
      ctx.fillStyle = '#2CE8C6';
      ctx.fillRect(Math.round(myLeft), paddleY, paddleW, paddleH);
      ctx.fillStyle = '#11101E';
      ctx.fillRect(Math.round(myLeft + 4), paddleY + 3, paddleW - 8, 3);

      // Draw floating pixel score popups
      const nextPopups: FloatingPopup[] = [];
      ctx.font = 'bold 11px monospace';
      for (const p of popups) {
        p.y -= 28 * dt;
        p.life -= dt;
        if (p.life > 0) {
          ctx.globalAlpha = Math.min(1, p.life * 1.6);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, Math.round(p.x - 10), Math.round(p.y));
          nextPopups.push(p);
        }
      }
      ctx.globalAlpha = 1;
      popups = nextPopups;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeTab, coopState, activePartner?.name, onClaimReward]);

  // ── GAME 1: HEART CATCHER LOOP ─────────────────────────────────────────
  useEffect(() => {
    if (!open || activeTab !== 'catcher' || catcherState !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 230;
    const paddleW = 68;
    const paddleH = 14;
    const paddleY = H - 26;
    let items: FallingItem[] = [];
    let popups: FloatingPopup[] = [];
    let nextId = 1;
    let spawnAcc = 0;
    let lastTs = performance.now();
    let rafId = 0;
    scoreRef.current = 0;
    setCatcherScore(0);
    setCatcherTime(20);

    const startTime = performance.now();
    const durationMs = 20000;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        paddleXRef.current = Math.max(paddleW / 2 + 4, paddleXRef.current - 26);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        paddleXRef.current = Math.min(W - paddleW / 2 - 4, paddleXRef.current + 26);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const drawPixelHeart = (cx: number, cy: number, color: string) => {
      ctx.fillStyle = color;
      const p = 3;
      const shape = [
        [1, 0], [2, 0], [4, 0], [5, 0],
        [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1],
        [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2],
        [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
        [2, 4], [3, 4], [4, 4],
        [3, 5],
      ];
      for (const [gx, gy] of shape) {
        ctx.fillRect(Math.round(cx - 10 + gx * p), Math.round(cy - 9 + gy * p), p, p);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const elapsed = now - startTime;
      setCatcherTime(Math.max(0, Math.ceil((durationMs - elapsed) / 1000)));

      if (elapsed >= durationMs) {
        setCatcherState('done');
        playPixelSfx('levelup');
        triggerHaptic('success');
        emitPixelBurst('wheel', window.innerWidth * 0.5, window.innerHeight * 0.45, `Счёт ${scoreRef.current}!`);
        void onClaimReward('heart_catcher', scoreRef.current).then((res) => {
          if (res) {
            setRewardBanner(
              res.isNewRecord ? `🏆 Новый рекорд! ${res.rewardLabel}` : res.rewardLabel
            );
          }
        });
        return;
      }

      spawnAcc += dt;
      if (spawnAcc >= 0.46) {
        spawnAcc = 0;
        const roll = Math.random();
        const kind: FallingItem['kind'] = roll < 0.16 ? 'bomb' : roll < 0.4 ? 'star' : 'heart';
        items.push({
          id: nextId++,
          x: 20 + Math.random() * (W - 40),
          y: -14,
          speed: 88 + Math.random() * 64,
          kind,
        });
      }

      ctx.fillStyle = '#141226';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(167,139,250,0.09)';
      for (let gx = 0; gx < W; gx += 16) {
        for (let gy = 0; gy < H; gy += 16) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      const paddleLeft = paddleXRef.current - paddleW / 2;
      const nextItems: FallingItem[] = [];
      for (const it of items) {
        it.y += it.speed * dt;
        const caught =
          it.y + 8 >= paddleY &&
          it.y - 8 <= paddleY + paddleH &&
          it.x >= paddleLeft - 6 &&
          it.x <= paddleLeft + paddleW + 6;
        if (caught) {
          if (it.kind === 'bomb') {
            scoreRef.current = Math.max(0, scoreRef.current - 15);
            playPixelSfx('skip');
            popups.push({ x: it.x, y: paddleY - 8, text: '-15', color: '#FF3E6C', life: 0.7 });
          } else {
            const pts = it.kind === 'star' ? 20 : 10;
            scoreRef.current += pts;
            playPixelSfx(it.kind === 'star' ? 'coin' : 'pop');
            popups.push({
              x: it.x,
              y: paddleY - 8,
              text: `+${pts}`,
              color: it.kind === 'star' ? '#FFD147' : '#2CE8C6',
              life: 0.7,
            });
          }
          setCatcherScore(scoreRef.current);
          continue;
        }
        if (it.y < H + 20) {
          nextItems.push(it);
          if (it.kind === 'heart') {
            drawPixelHeart(it.x, it.y, '#FF3E6C');
          } else if (it.kind === 'star') {
            ctx.fillStyle = '#FFD147';
            ctx.fillRect(Math.round(it.x - 6), Math.round(it.y - 6), 12, 12);
            ctx.fillRect(Math.round(it.x - 2), Math.round(it.y - 9), 4, 18);
          } else {
            ctx.fillStyle = '#64748B';
            ctx.fillRect(Math.round(it.x - 7), Math.round(it.y - 7), 14, 14);
            ctx.fillStyle = '#FF3E6C';
            ctx.fillRect(Math.round(it.x - 2), Math.round(it.y - 10), 4, 4);
          }
        }
      }
      items = nextItems;

      ctx.fillStyle = '#2CE8C6';
      ctx.fillRect(Math.round(paddleLeft), paddleY, paddleW, paddleH);
      ctx.fillStyle = '#11101E';
      ctx.fillRect(Math.round(paddleLeft + 4), paddleY + 3, paddleW - 8, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(Math.round(paddleLeft + 4), paddleY + 1, paddleW - 8, 2);

      const nextPopups: FloatingPopup[] = [];
      ctx.font = 'bold 11px monospace';
      for (const p of popups) {
        p.y -= 28 * dt;
        p.life -= dt;
        if (p.life > 0) {
          ctx.globalAlpha = Math.min(1, p.life * 1.6);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, Math.round(p.x - 10), Math.round(p.y));
          nextPopups.push(p);
        }
      }
      ctx.globalAlpha = 1;
      popups = nextPopups;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeTab, catcherState, onClaimReward]);

  const moveCanvasPointer = (
    canvas: HTMLCanvasElement | null,
    targetRef: React.MutableRefObject<number>,
    clientX: number,
    halfW: number
  ) => {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rel = ((clientX - rect.left) / rect.width) * 320;
    targetRef.current = Math.max(halfW, Math.min(320 - halfW, rel));
  };

  // Game 2: Memory click
  const handleMemoryCard = (id: number) => {
    if (memoryWon || selectedIds.length >= 2) return;
    const target = deck.find((c) => c.id === id);
    if (!target || target.flipped || target.matched) return;

    playPixelSfx('tap');
    const nextDeck = deck.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    const nextSelected = [...selectedIds, id];
    setDeck(nextDeck);
    setSelectedIds(nextSelected);

    if (nextSelected.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSelected;
      const c1 = nextDeck.find((c) => c.id === firstId)!;
      const c2 = nextDeck.find((c) => c.id === secondId)!;
      if (c1.symbol === c2.symbol) {
        playPixelSfx('coin');
        const matchedDeck = nextDeck.map((c) =>
          c.id === firstId || c.id === secondId ? { ...c, matched: true } : c
        );
        setDeck(matchedDeck);
        setSelectedIds([]);
        if (matchedDeck.every((c) => c.matched)) {
          setMemoryWon(true);
          playPixelSfx('match');
          triggerHaptic('success');
          const memScore = Math.max(60, 220 - nextMoves * 8);
          emitPixelBurst('levelup', window.innerWidth * 0.5, window.innerHeight * 0.45, `Пары: ${memScore}!`);
          void onClaimReward('vibe_memory', memScore).then((res) => {
            if (res) setRewardBanner(res.rewardLabel);
          });
        }
      } else {
        setTimeout(() => {
          setDeck((curr) =>
            curr.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c
            )
          );
          setSelectedIds([]);
        }, 620);
      }
    }
  };

  const resetMemory = () => {
    playPixelSfx('tap');
    setDeck(createShuffledDeck());
    setSelectedIds([]);
    setMoves(0);
    setMemoryWon(false);
    setRewardBanner(null);
  };

  // Game 3: Vibe Blitz
  const handleBlitzAnswer = (trait: 'night' | 'cozy' | 'drive' | 'art') => {
    playPixelSfx('pop');
    const nextTags = [...blitzTags, trait];
    setBlitzTags(nextTags);
    if (blitzIdx + 1 < VIBE_BLITZ_QUESTIONS.length) {
      setBlitzIdx((i) => i + 1);
    } else {
      const res = evaluateVibeBlitzArchetype(nextTags);
      setBlitzResult(res);
      playPixelSfx('match');
      triggerHaptic('success');
      emitPixelBurst('superlike', window.innerWidth * 0.5, window.innerHeight * 0.45, res.title);
      void onClaimReward('vibe_blitz', 100).then((r) => {
        if (r) setRewardBanner(r.rewardLabel);
      });
    }
  };

  const resetBlitz = () => {
    playPixelSfx('tap');
    setBlitzIdx(0);
    setBlitzTags([]);
    setBlitzResult(null);
    setMoodApplied(false);
    setRewardBanner(null);
  };

  if (!open) return null;

  const filteredTop =
    topFilter === 'all'
      ? gameLeaderboard
      : gameLeaderboard.filter((entry) => entry.topGame === topFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#090814]/82 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigames-modal-title"
      data-testid="minigames-modal"
    >
      <div className="pixel-card anim-pixel-pop flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#1B1930] dark:text-[#F6F5FF] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#262144]/15 px-5 py-4 dark:border-[#3D366D]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147] text-[#11101E]">
              <PixelGamepadIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 id="minigames-modal-title" className="font-display text-lg font-bold leading-tight">
                Пиксель-Аркада и Топ
              </h2>
              <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                Призов сегодня: <span className="font-mono-num font-bold text-[#2CE8C6]">{gamesRewardsLeft}/3</span> · Совместные дуэли & рейтинг
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                onClose();
                onOpenWheel();
              }}
              className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FFD147] px-3 text-xs font-bold text-[#11101E] whitespace-nowrap"
            >
              <PixelWheelIcon className="h-4 w-4" />
              <span>Колесо ({wheelSpinsLeft})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть мини-игры"
              className="pixel-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#262144]/10 px-5 py-3 scroll-fade-x pr-8 dark:border-[#3D366D]">
          {(
            [
              { id: 'coop', label: 'Дуэль Пар', icon: Users },
              { id: 'catcher', label: 'Ловец 2D', icon: null },
              { id: 'memory', label: 'Пары', icon: null },
              { id: 'blitz', label: 'Вайб-Блиц', icon: null },
              { id: 'top', label: 'Топ 🏆', icon: Trophy },
            ] as const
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
              className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === t.id
                  ? t.id === 'top'
                    ? 'bg-[#FFD147] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                    : 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                  : 'bg-[#FFF2DE] text-[#5A557A] hover:text-[#1D1A33] dark:bg-[#141226] dark:text-[#B4AFD6] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {rewardBanner && (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border-2 border-[#2CE8C6] bg-[#2CE8C6]/15 px-3.5 py-2.5 text-xs font-bold text-[#0E7A68] dark:text-[#2CE8C6]">
              <PixelStar className="h-4 w-4 shrink-0 text-[#FFD147]" />
              <span>{rewardBanner}</span>
            </div>
          )}

          {/* ── TAB 0: CO-OP / VERSUS DUEL ARENA ──────────────────────────── */}
          {activeTab === 'coop' && (
            <div className="space-y-3.5">
              {/* Partner picker */}
              {partners.length > 0 && coopState !== 'playing' && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                    Выбери напарника для совместной игры «Дуэль Пар»:
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scroll-fade-x pr-8">
                    {partners.slice(0, 8).map((p, idx) => (
                      <button
                        key={p.userId}
                        type="button"
                        onClick={() => {
                          playPixelSfx('tap');
                          setSelectedPartnerIdx(idx);
                        }}
                        className={`min-h-[34px] shrink-0 rounded-xl border-2 px-3 text-xs font-bold whitespace-nowrap ${
                          selectedPartnerIdx === idx
                            ? 'border-[#11101E] bg-[#2CE8C6] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                            : 'border-[#262144]/15 bg-white text-[#4E496E] dark:border-[#3D366D] dark:bg-[#141226] dark:text-[#C5C0E6]'
                        }`}
                      >
                        {p.name}, {p.age}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* HUD */}
              <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#262144]/15 bg-[#FFF2DE] px-3.5 py-2 text-xs font-bold dark:border-[#3D366D] dark:bg-[#141226]">
                <span className="text-[#0E9F87] dark:text-[#2CE8C6]">
                  Ты: <span className="font-mono-num text-sm">{coopMyScore}</span>
                </span>
                <span className="font-mono-num text-[#FFD147]">
                  ×{coopCombo} · {coopTime}с
                </span>
                <span className="text-[#FF3E6C]">
                  {activePartner?.name ?? 'Алина'}: <span className="font-mono-num text-sm">{coopPartnerScore}</span>
                </span>
              </div>

              {/* 2D Co-Op Canvas */}
              <div className="relative overflow-hidden rounded-2xl border-2 border-[#11101E] bg-[#131028]">
                <canvas
                  ref={coopCanvasRef}
                  width={320}
                  height={230}
                  onPointerMove={(e) => moveCanvasPointer(coopCanvasRef.current, coopPaddleXRef, e.clientX, 34)}
                  onPointerDown={(e) => moveCanvasPointer(coopCanvasRef.current, coopPaddleXRef, e.clientX, 34)}
                  className="block h-[230px] w-full touch-none pixelated"
                />
                {coopState === 'playing' && (
                  <div className="pointer-events-none absolute left-3 top-2.5 rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-bold text-[#FFD147]">
                    {coopBubble}
                  </div>
                )}
                {coopState !== 'playing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#11101E]/84 p-5 text-center text-white">
                    <PixelMascot mood={coopState === 'done' ? 'love' : 'party'} size={50} />
                    <h3 className="font-display mt-2 text-lg font-bold">
                      {coopState === 'done'
                        ? `Дуэт набрал ${coopMyScore + coopPartnerScore} очков!`
                        : `Совместная «Дуэль Пар» с ${activePartner?.name ?? 'Алиной'}`}
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-white/80">
                      Лови сердца и мятные орбы-синхрона (+25 × комбо) вместе с напарником! Набери 60+ командных очков — получи +4 ⭐ и попади в Топ Игроков!
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        data-testid="start-coop-btn"
                        onClick={() => {
                          playPixelSfx('coin');
                          setRewardBanner(null);
                          setCoopState('playing');
                        }}
                        className="pixel-btn h-11 rounded-xl bg-[#2CE8C6] px-5 font-pixel text-xs font-bold text-[#11101E]"
                      >
                        {coopState === 'done' ? 'Сыграть реванш' : 'Старт дуэли (15с)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playPixelSfx('tap');
                          setActiveTab('top');
                        }}
                        className="pixel-btn h-11 rounded-xl bg-[#FFD147] px-4 font-pixel text-xs font-bold text-[#11101E]"
                      >
                        Топ 🏆
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 1: HEART CATCHER ──────────────────────────────────────── */}
          {activeTab === 'catcher' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#FF3E6C]">
                  <PixelHeart className="h-4 w-4" />
                  Счёт: <span className="font-mono-num text-sm">{catcherScore}</span>
                </span>
                <span className="font-mono-num text-[#FFD147]">Осталось: {catcherTime}с</span>
              </div>

              <div className="relative overflow-hidden rounded-2xl border-2 border-[#11101E] bg-[#141226]">
                <canvas
                  ref={canvasRef}
                  width={320}
                  height={230}
                  onPointerMove={(e) => moveCanvasPointer(canvasRef.current, paddleXRef, e.clientX, 38)}
                  onPointerDown={(e) => moveCanvasPointer(canvasRef.current, paddleXRef, e.clientX, 38)}
                  className="block h-[230px] w-full touch-none pixelated"
                />
                {catcherState !== 'playing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#11101E]/82 p-5 text-center text-white">
                    <PixelMascot mood={catcherState === 'done' ? 'party' : 'happy'} size={52} />
                    <h3 className="font-display mt-2 text-lg font-bold">
                      {catcherState === 'done'
                        ? `Финиш! Поймано очков: ${catcherScore}`
                        : 'Ловец Сердец 2D'}
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-white/80">
                      Води пальцем, мышкой или стрелками ← →. Лови розовые сердца (+10) и золотые звёзды (+20), набери 40+ очков за приз и берегись бомб!
                    </p>
                    <button
                      type="button"
                      data-testid="start-catcher-btn"
                      onClick={() => {
                        playPixelSfx('coin');
                        setRewardBanner(null);
                        setCatcherState('playing');
                      }}
                      className="pixel-btn mt-4 h-11 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-xs font-bold text-white"
                    >
                      {catcherState === 'done' ? 'Сыграть ещё раз' : 'Начать игру (20с)'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 2: PIXEL MEMORY ───────────────────────────────────────── */}
          {activeTab === 'memory' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>
                  Ходы: <span className="font-mono-num text-[#FF3E6C]">{moves}</span>
                </span>
                <button
                  type="button"
                  onClick={resetMemory}
                  className="inline-flex items-center gap-1 text-[#2CE8C6] hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Заново
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {deck.map((card) => {
                  const revealed = card.flipped || card.matched;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleMemoryCard(card.id)}
                      className={`pixel-btn flex h-16 flex-col items-center justify-center rounded-2xl text-xl font-bold transition-all sm:h-20 ${
                        card.matched
                          ? 'bg-[#2CE8C6]/25 text-[#11101E] dark:text-white'
                          : revealed
                            ? 'bg-white text-[#11101E] dark:bg-[#272446] dark:text-white'
                            : 'bg-[#1D1A33] text-[#A78BFA]'
                      }`}
                    >
                      {revealed ? (
                        <>
                          <span style={{ color: card.color }} className="text-2xl leading-none">
                            {card.symbol}
                          </span>
                          <span className="mt-1 text-[9px] font-semibold opacity-75">
                            {card.label}
                          </span>
                        </>
                      ) : (
                        <span className="font-mono-num text-sm opacity-80">?</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {memoryWon && (
                <div className="rounded-2xl border-2 border-[#FFD147] bg-[#FFD147]/15 p-3.5 text-center text-xs font-bold">
                  Все 6 пиксель-пар собраны за {moves} ходов! Рекорд записан в Топ Игроков!
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: VIBE BLITZ ─────────────────────────────────────────── */}
          {activeTab === 'blitz' && (
            <div className="space-y-4">
              {!blitzResult ? (
                <div className="rounded-2xl border-2 border-[#262144]/15 bg-[#FFF2DE] p-5 dark:border-[#3D366D] dark:bg-[#141226]">
                  <div className="flex items-center justify-between text-xs font-bold text-[#A78BFA]">
                    <span>
                      Вопрос {blitzIdx + 1} / {VIBE_BLITZ_QUESTIONS.length}
                    </span>
                    <Sparkles className="h-4 w-4 text-[#FFD147]" />
                  </div>
                  <h3 className="font-display mt-2 text-lg font-bold">
                    {VIBE_BLITZ_QUESTIONS[blitzIdx].question}
                  </h3>
                  <div className="mt-4 grid grid-cols-1 gap-2.5">
                    {(
                      [
                        VIBE_BLITZ_QUESTIONS[blitzIdx].optionA,
                        VIBE_BLITZ_QUESTIONS[blitzIdx].optionB,
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleBlitzAnswer(opt.trait)}
                        className="pixel-btn min-h-[48px] rounded-xl bg-white px-4 py-3 text-left text-sm font-semibold text-[#1D1A33] hover:bg-[#FF3E6C] hover:text-white dark:bg-[#23203D] dark:text-white dark:hover:bg-[#FF3E6C]"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-[#FFD147] bg-[#FFF2DE] p-5 text-center dark:bg-[#141226]">
                  <PixelCrown className="mx-auto h-10 w-10 text-[#FFD147]" />
                  <div className="mt-2 text-xs font-bold uppercase tracking-wider text-[#A78BFA]">
                    Твой пиксельный вайб
                  </div>
                  <h3 className="font-display mt-1 text-xl font-bold">{blitzResult.title}</h3>
                  <p className="mt-2 text-sm text-[#5A557A] dark:text-[#C5C0E6]">
                    {blitzResult.desc}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      disabled={moodApplied}
                      onClick={async () => {
                        await onApplyMoodStatus(blitzResult.mood);
                        setMoodApplied(true);
                      }}
                      className="pixel-btn h-11 rounded-xl bg-[#2CE8C6] px-4 font-pixel text-xs font-bold text-[#11101E] disabled:opacity-65"
                    >
                      {moodApplied ? 'Статус установлен!' : 'Поставить в статус анкеты'}
                    </button>
                    <button
                      type="button"
                      onClick={resetBlitz}
                      className="pixel-btn h-11 rounded-xl bg-white px-4 text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white"
                    >
                      Пройти снова
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 4: LIVE ARCADE LEADERBOARD ("ТОП ИГРОКОВ") ────────────── */}
          {activeTab === 'top' && (
            <div data-testid="arcade-leaderboard" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PixelTrophyIcon className="h-5 w-5" />
                  <h3 className="font-display text-base font-bold">
                    Рейтинг чемпионов мини-игр
                  </h3>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-[#FFF2DE] p-1 dark:bg-[#141226]">
                  {(
                    [
                      { id: 'all', label: 'Все' },
                      { id: 'coop_duel', label: 'Дуэль' },
                      { id: 'heart_catcher', label: 'Ловец' },
                      { id: 'vibe_memory', label: 'Пары' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        setTopFilter(f.id);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        topFilter === f.id
                          ? 'bg-[#FFD147] text-[#11101E]'
                          : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {filteredTop.length === 0 ? (
                  <div className="rounded-2xl border-2 border-[#262144]/15 bg-[#FFF2DE] p-6 text-center text-xs font-semibold text-[#5A557A] dark:border-[#3D366D] dark:bg-[#141226] dark:text-[#B4AFD6]">
                    Сыграй в эту игру первым и возглавь рейтинг!
                  </div>
                ) : (
                  filteredTop.slice(0, 10).map((entry, idx) => {
                    const isMe = entry.userId === me.userId;
                    const medalColor =
                      idx === 0
                        ? '#FFD147'
                        : idx === 1
                          ? '#E2E8F0'
                          : idx === 2
                            ? '#FB923C'
                            : '#64748B';
                    return (
                      <div
                        key={`${entry.userId}-${entry.topGame}-${idx}`}
                        className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 ${
                          isMe
                            ? 'border-[#2CE8C6] bg-[#2CE8C6]/12'
                            : 'border-[#262144]/15 bg-[#FFFDF8] dark:border-[#3D366D] dark:bg-[#141226]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="font-mono-num flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] text-xs font-black text-[#11101E]"
                            style={{ backgroundColor: medalColor }}
                          >
                            #{idx + 1}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-bold truncate">
                              <span className="truncate">
                                {entry.name} {isMe ? '(Ты)' : ''}
                              </span>
                              <span className="text-[11px] font-medium text-[#5A557A] dark:text-[#B4AFD6]">
                                · {entry.city}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6] truncate">
                              {GAME_LABELS[entry.topGame]}
                              {entry.partnerName ? ` с ${entry.partnerName}` : ''} · побед: {entry.totalWins}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className="font-mono-num text-base font-black text-[#FF3E6C] dark:text-[#FFD147]">
                            {entry.bestScore}
                          </div>
                          <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                            очков
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  playPixelSfx('coin');
                  setActiveTab('coop');
                }}
                className="pixel-btn h-11 w-full rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
              >
                Побить рекорд в «Дуэли Пар»!
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
