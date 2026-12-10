import React, { useEffect, useRef } from 'react';

export type PixelBurstKind =
  | 'like'
  | 'superlike'
  | 'skip'
  | 'match'
  | 'gift'
  | 'wheel'
  | 'levelup';

export interface PixelBurstEvent {
  kind: PixelBurstKind;
  x?: number;
  y?: number;
  label?: string;
}

type BurstListener = (evt: PixelBurstEvent) => void;
const listeners = new Set<BurstListener>();

export function emitPixelBurst(
  kind: PixelBurstKind,
  x?: number,
  y?: number,
  label?: string
): void {
  const evt: PixelBurstEvent = { kind, x, y, label };
  listeners.forEach((fn) => fn(evt));
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape: 'square' | 'heart' | 'star' | 'puff';
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingLabel {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function drawPixelHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  const u = Math.max(2, Math.round(s / 5));
  const ox = Math.round(cx - u * 2.5);
  const oy = Math.round(cy - u * 2.5);
  ctx.fillStyle = color;
  // Classic 5x5 chunky pixel heart
  ctx.fillRect(ox + u * 1, oy + u * 0, u, u);
  ctx.fillRect(ox + u * 3, oy + u * 0, u, u);
  ctx.fillRect(ox + u * 0, oy + u * 1, u * 5, u);
  ctx.fillRect(ox + u * 0, oy + u * 2, u * 5, u);
  ctx.fillRect(ox + u * 1, oy + u * 3, u * 3, u);
  ctx.fillRect(ox + u * 2, oy + u * 4, u, u);
}

function drawPixelStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  const u = Math.max(2, Math.round(s / 5));
  const ox = Math.round(cx - u * 2.5);
  const oy = Math.round(cy - u * 2.5);
  ctx.fillStyle = color;
  ctx.fillRect(ox + u * 2, oy + u * 0, u, u * 5);
  ctx.fillRect(ox + u * 0, oy + u * 2, u * 5, u);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(ox + u * 2, oy + u * 2, u, u);
}

export const PixelFxCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: Particle[] = [];
    const labels: FloatingLabel[] = [];
    let rafId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (evt: PixelBurstEvent) => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      const cx = evt.x ?? window.innerWidth * 0.5;
      const cy = evt.y ?? window.innerHeight * 0.45;

      const paletteByKind: Record<PixelBurstKind, string[]> = {
        like: ['#FF3E6C', '#FF7AA2', '#FFD147', '#FFFFFF'],
        superlike: ['#38BDF8', '#2CE8C6', '#FFD147', '#A78BFA', '#FF3E6C'],
        skip: ['#94A3B8', '#CBD5E1', '#64748B', '#A78BFA'],
        match: ['#FF3E6C', '#FFD147', '#2CE8C6', '#A78BFA', '#38BDF8', '#FFFFFF'],
        gift: ['#FFD147', '#FF3E6C', '#2CE8C6', '#A78BFA'],
        wheel: ['#FFD147', '#2CE8C6', '#FF3E6C', '#38BDF8'],
        levelup: ['#FFD147', '#FFA62B', '#FFFFFF', '#2CE8C6'],
      };

      const colors = paletteByKind[evt.kind];
      const count =
        evt.kind === 'match'
          ? 56
          : evt.kind === 'superlike' || evt.kind === 'wheel'
            ? 38
            : evt.kind === 'skip'
              ? 18
              : 28;

      for (let i = 0; i < count; i++) {
        const angle =
          evt.kind === 'skip'
            ? Math.PI + (Math.random() - 0.5) * 1.1
            : (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed =
          evt.kind === 'match'
            ? 3.2 + Math.random() * 7.8
            : evt.kind === 'skip'
              ? 2.2 + Math.random() * 4.5
              : 2.6 + Math.random() * 6.2;

        const shape: Particle['shape'] =
          evt.kind === 'skip'
            ? 'puff'
            : evt.kind === 'like' && i % 3 === 0
              ? 'heart'
              : (evt.kind === 'superlike' || evt.kind === 'wheel' || evt.kind === 'levelup') &&
                  i % 3 === 0
                ? 'star'
                : evt.kind === 'match'
                  ? i % 3 === 0
                    ? 'heart'
                    : i % 3 === 1
                      ? 'star'
                      : 'square'
                  : 'square';

        particles.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (evt.kind === 'skip' ? 0.8 : 2.6),
          size: shape === 'square' ? 6 + Math.floor(Math.random() * 6) : 12 + Math.floor(Math.random() * 8),
          color: colors[i % colors.length],
          shape,
          life: 0,
          maxLife: 36 + Math.floor(Math.random() * 24),
          gravity: evt.kind === 'skip' ? 0.04 : 0.22,
        });
      }

      const defaultLabels: Partial<Record<PixelBurstKind, { text: string; color: string }>> = {
        like: { text: '+1 ВАЙБ ♥', color: '#FF3E6C' },
        superlike: { text: 'СУПЕРЛАЙК ★', color: '#38BDF8' },
        match: { text: 'МЭТЧ!! ✨', color: '#FFD147' },
        wheel: { text: 'ПРИЗ!', color: '#2CE8C6' },
      };

      const labelText = evt.label || defaultLabels[evt.kind]?.text;
      if (labelText) {
        labels.push({
          x: cx,
          y: cy - 18,
          vy: -2.1,
          text: labelText,
          color: defaultLabels[evt.kind]?.color ?? '#FFD147',
          life: 0,
          maxLife: 48,
        });
      }

      if (!rafId) {
        canvas.style.visibility = 'visible';
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life++;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.982;

        const progress = p.life / p.maxLife;
        const alpha = progress > 0.68 ? Math.max(0, 1 - (progress - 0.68) / 0.32) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        const qx = Math.round(p.x / 2) * 2;
        const qy = Math.round(p.y / 2) * 2;

        if (p.shape === 'heart') {
          drawPixelHeart(ctx, qx, qy, p.size, p.color);
        } else if (p.shape === 'star') {
          drawPixelStar(ctx, qx, qy, p.size, p.color);
        } else if (p.shape === 'puff') {
          const ps = Math.max(4, Math.round(p.size * (1 - progress * 0.4)));
          ctx.fillStyle = p.color;
          ctx.fillRect(qx - ps / 2, qy - ps / 2, ps, ps);
        } else {
          ctx.fillStyle = '#11101E';
          ctx.fillRect(qx + 2, qy + 2, p.size, p.size);
          ctx.fillStyle = p.color;
          ctx.fillRect(qx, qy, p.size, p.size);
        }
        ctx.restore();
      }

      for (let i = labels.length - 1; i >= 0; i--) {
        const l = labels[i];
        l.life++;
        if (l.life >= l.maxLife) {
          labels.splice(i, 1);
          continue;
        }
        l.y += l.vy;
        l.vy *= 0.955;
        const popScale = l.life < 6 ? 0.8 + (l.life / 6) * 0.3 : 1;
        const alpha = l.life > l.maxLife * 0.65 ? Math.max(0, 1 - (l.life - l.maxLife * 0.65) / (l.maxLife * 0.35)) : 1;

        // Subtle pixel shockwave ring on the first 12 frames of a burst label
        if (l.life <= 14) {
          const radius = 14 + l.life * 6;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 0.45 * (1 - l.life / 14));
          ctx.strokeStyle = l.color;
          ctx.lineWidth = 3;
          ctx.strokeRect(
            Math.round(l.x - radius),
            Math.round(l.y + 18 - radius),
            Math.round(radius * 2),
            Math.round(radius * 2)
          );
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(Math.round(l.x), Math.round(l.y));
        ctx.scale(popScale, popScale);
        ctx.font = '800 20px "Tektur", "Rubik", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#11101E';
        ctx.strokeText(l.text, 0, 0);
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, 0, 0);
        ctx.restore();
      }

      if (particles.length > 0 || labels.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        canvas.style.visibility = 'hidden';
      }
    };

    listeners.add(spawnBurst);
    return () => {
      listeners.delete(spawnBurst);
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="pixel-fx-canvas"
      aria-hidden="true"
      style={{ visibility: 'hidden' }}
      className="pixelated pointer-events-none fixed inset-0 z-[60]"
    />
  );
};
