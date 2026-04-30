"use client";
import { useEffect, useRef, useCallback, useState } from "react";

interface Props {
  names: string[];
  items: string[];
  onResult: (results: { name: string; item: string; rank: number }[]) => void;
}

const COLORS = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#ef4444", "#a855f7", "#14b8a6", "#f97316", "#06b6d4"];

interface Ball { x: number; y: number; vx: number; vy: number; r: number; color: string; name: string; finished: boolean; rank: number; }
interface Peg { x: number; y: number; r: number; }
interface Plat { baseX: number; y: number; w: number; h: number; amp: number; spd: number; ph: number; }
interface Spin { cx: number; cy: number; arms: number; len: number; pegR: number; spd: number; }
interface Wall { x1: number; y1: number; x2: number; y2: number; }

export default function MarbleCanvas({ names, items, onResult }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const doneRef = useRef(false);
  const [liveResults, setLiveResults] = useState<{ name: string, item: string, rank: number, color: string }[]>([]);

  const run = useCallback(() => {
    setLiveResults([]);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    doneRef.current = false;

    const n = names.length;
    const W = 460; // Fixed internal width for consistent physics
    const extraStartY = Math.max(0, Math.floor(n / 5) * 40); // 40px height per 5 balls
    const H = 850 + extraStartY;
    const dpr = window.devicePixelRatio || 2;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = "auto";
    canvas.style.aspectRatio = `${W} / ${H}`;
    ctx.scale(dpr, dpr);

    const G = 0.03, FR = 0.997, REST = 0.4, BR = 9, PR = 5;
    const FUNNEL_TOP = 25 + extraStartY, FUNNEL_BOT = 85 + extraStartY, FUNNEL_NARROW = 40;
    const BOT_FUNNEL_TOP_Y = 450 + extraStartY, BOT_FUNNEL_BOT_Y = 665 + extraStartY, BOT_NARROW = 20;
    const NECK_TOP = BOT_FUNNEL_BOT_Y, NECK_BOT = H - 50;
    const NECK_HW = BR + 15; // half-width of the neck tube (widened)
    const FINISH_Y = NECK_BOT;
    const pegStart = FUNNEL_BOT + 45, pegEnd = BOT_FUNNEL_TOP_Y - 30;

    // Neck walls (vertical tube from bottom funnel to finish)
    const neckWalls: Wall[] = [
      { x1: W / 2 - NECK_HW, y1: NECK_TOP, x2: W / 2 - NECK_HW, y2: NECK_BOT },
      { x1: W / 2 + NECK_HW, y1: NECK_TOP, x2: W / 2 + NECK_HW, y2: NECK_BOT },
    ];

    // Top funnel walls
    const funnelWalls: Wall[] = [
      { x1: -5, y1: FUNNEL_TOP, x2: W / 2 - FUNNEL_NARROW, y2: FUNNEL_BOT },
      { x1: W + 5, y1: FUNNEL_TOP, x2: W / 2 + FUNNEL_NARROW, y2: FUNNEL_BOT },
    ];
    // Bottom funnel walls
    const botFunnelWalls: Wall[] = [
      { x1: -5, y1: BOT_FUNNEL_TOP_Y, x2: W / 2 - NECK_HW, y2: BOT_FUNNEL_BOT_Y },
      { x1: W + 5, y1: BOT_FUNNEL_TOP_Y, x2: W / 2 + NECK_HW, y2: BOT_FUNNEL_BOT_Y },
    ];

    // Top propeller
    const propeller: Spin = { cx: W / 2, cy: FUNNEL_BOT + 15, arms: 3, len: FUNNEL_NARROW - 5, pegR: 5, spd: 0.03 };
    // Bottom propeller (inside the neck tube)
    // cy: 세로 위치 (NECK_TOP=665 ~ NECK_BOT=900 사이)
    // len: 팔 길이 (NECK_HW=14 보다 작아야 벽 안에 있음)
    // arms: 팔 개수, spd: 회전 속도
    const botPropeller: Spin = { cx: W / 2.3, cy: NECK_TOP + 30, arms: 2, len: 45, pegR: 2, spd: -0.01 };

    // Balls start above funnel, spread out
    const balls: Ball[] = names.map((name, i) => ({
      x: 15 + BR + Math.random() * (W - 30 - BR * 2), // Random X across the top opening
      y: 8 + Math.random() * (12 + extraStartY),      // Spread vertically in the extended start area
      vx: (Math.random() - 0.5) * 1.5,                // Random initial velocity
      vy: Math.random() * 0.2,
      r: BR, color: COLORS[i % COLORS.length], name, finished: false, rank: 0,
    }));

    // Pegs
    const pegs: Peg[] = [];
    const rows = 8, cols = Math.min(n + 2, 8); // Cap columns to avoid squeezing too much horizontally
    const spY = (pegEnd - pegStart) / (rows - 1);
    const spX = (W - 50) / cols;
    for (let r = 0; r < rows; r++) {
      const odd = r % 2 === 1;
      const c = odd ? cols - 1 : cols;
      const ox = odd ? spX / 2 : 0;
      for (let j = 0; j < c; j++) pegs.push({ x: 25 + ox + j * spX + spX / 2, y: pegStart + r * spY, r: PR });
    }

    // Moving platforms
    const plats: Plat[] = [
      { baseX: W * 0.3, y: pegStart + spY * 1.5, w: W * 0.2, h: 6, amp: W * 0.14, spd: 0.015, ph: 0 },
      { baseX: W * 0.6, y: pegStart + spY * 3.5, w: W * 0.24, h: 6, amp: W * 0.12, spd: 0.02, ph: 1 },
      { baseX: W * 0.4, y: pegStart + spY * 5.5, w: W * 0.22, h: 6, amp: W * 0.16, spd: 0.018, ph: 2.5 },
    ];

    // Spinners
    const spins: Spin[] = [
      { cx: W * 0.5, cy: pegStart + spY * 1.5, arms: 3, len: 45, pegR: 6, spd: 0.02 },
      { cx: W * 0.25, cy: pegStart + spY * 2.5, arms: 3, len: 40, pegR: 6, spd: -0.025 },
      { cx: W * 0.75, cy: pegStart + spY * 4.5, arms: 3, len: 45, pegR: 6, spd: 0.022 },
      { cx: W * 0.35, cy: pegStart + spY * 6.5, arms: 3, len: 50, pegR: 6, spd: -0.018 },
    ];

    let finishCount = 0, lastFinishCount = 0, time = 0;

    const platX = (p: Plat, t: number) => p.baseX + p.amp * Math.sin(p.spd * t + p.ph);

    const spinPegs = (s: Spin, t: number) => {
      const out: { x: number; y: number; vx: number; vy: number }[] = [];
      for (let a = 0; a < s.arms; a++) {
        const ang = s.spd * t + (a * Math.PI * 2) / s.arms;
        out.push({
          x: s.cx + s.len * Math.cos(ang), y: s.cy + s.len * Math.sin(ang),
          vx: -s.spd * s.len * Math.sin(ang), vy: s.spd * s.len * Math.cos(ang),
        });
      }
      return out;
    };

    const circleCollide = (ball: Ball, ox: number, oy: number, or2: number, ovx = 0, ovy = 0) => {
      const dx = ball.x - ox, dy = ball.y - oy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minD = ball.r + or2;
      if (dist < minD && dist > 0.01) {
        const nx = dx / dist, ny = dy / dist;
        ball.x += nx * (minD - dist); ball.y += ny * (minD - dist);
        const rvx = ball.vx - ovx, rvy = ball.vy - ovy;
        const dot = rvx * nx + rvy * ny;
        ball.vx -= (1 + REST) * dot * nx; ball.vy -= (1 + REST) * dot * ny;
        ball.vx += (Math.random() - 0.5) * 0.3;
      }
    };

    // Line-segment collision for funnel walls
    const wallCollide = (ball: Ball, w: Wall) => {
      const ex = w.x2 - w.x1, ey = w.y2 - w.y1;
      const len2 = ex * ex + ey * ey;
      if (len2 < 0.01) return;
      let t = ((ball.x - w.x1) * ex + (ball.y - w.y1) * ey) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = w.x1 + t * ex, cy = w.y1 + t * ey;
      const dx = ball.x - cx, dy = ball.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < ball.r && dist > 0.01) {
        const nx = dx / dist, ny = dy / dist;
        ball.x += nx * (ball.r - dist); ball.y += ny * (ball.r - dist);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= (1 + REST) * dot * nx; ball.vy -= (1 + REST) * dot * ny;
      }
    };

    // Spinner arm collision (line segment from hub to tip, with velocity)
    const spinArmCollide = (ball: Ball, s: Spin, t: number) => {
      const pegs = spinPegs(s, t);
      // Hub collision
      circleCollide(ball, s.cx, s.cy, 8);
      for (const sp of pegs) {
        // Arm line collision (hub to tip)
        const ex = sp.x - s.cx, ey = sp.y - s.cy;
        const len2 = ex * ex + ey * ey;
        if (len2 < 0.01) continue;
        let t2 = ((ball.x - s.cx) * ex + (ball.y - s.cy) * ey) / len2;
        t2 = Math.max(0, Math.min(1, t2));
        const cx = s.cx + t2 * ex, cy = s.cy + t2 * ey;
        const dx = ball.x - cx, dy = ball.y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const armR = 3; // arm thickness radius
        if (dist < ball.r + armR && dist > 0.01) {
          const nx = dx / dist, ny = dy / dist;
          ball.x += nx * (ball.r + armR - dist);
          ball.y += ny * (ball.r + armR - dist);
          // Velocity of the contact point on the arm
          const avx = sp.vx * t2;
          const avy = sp.vy * t2;
          const rvx = ball.vx - avx, rvy = ball.vy - avy;
          const dot = rvx * nx + rvy * ny;
          ball.vx -= (1 + REST) * dot * nx;
          ball.vy -= (1 + REST) * dot * ny;
        }
      }
    };

    const step = () => {
      time++;
      for (const b of balls) {
        if (b.finished) continue;
        b.vy += G; b.vx *= FR; b.vy *= FR;
        b.x += b.vx; b.y += b.vy;

        // Top funnel wall collision
        for (const w of funnelWalls) wallCollide(b, w);
        // Bottom funnel wall collision
        for (const w of botFunnelWalls) wallCollide(b, w);
        // Neck wall collision
        for (const w of neckWalls) wallCollide(b, w);

        // Top propeller collision (hub + arms + tips)
        spinArmCollide(b, propeller, time);
        // Bottom propeller collision (hub + arms + tips)
        spinArmCollide(b, botPropeller, time);

        // Peg collision
        for (const p of pegs) circleCollide(b, p.x, p.y, p.r);

        // Spinner collision (hub + arms + tips)
        for (const s of spins) spinArmCollide(b, s, time);

        // Platform collision
        for (const p of plats) {
          const px = platX(p, time), prevPx = platX(p, time - 1);
          const pvx = px - prevPx;
          const rx = px - p.w / 2, ry = p.y - p.h / 2;
          const cx = Math.max(rx, Math.min(rx + p.w, b.x));
          const cy = Math.max(ry, Math.min(ry + p.h, b.y));
          const dx = b.x - cx, dy = b.y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < b.r && dist > 0.01) {
            const nx = dx / dist, ny = dy / dist;
            b.x += nx * (b.r - dist); b.y += ny * (b.r - dist);
            const rdot = (b.vx - pvx) * nx + b.vy * ny;
            b.vx -= (1 + REST) * rdot * nx; b.vy -= (1 + REST) * rdot * ny;
          }
        }

        // Walls
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * REST; }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * REST; }
        // Floor (stop at finish)
        if (b.y + b.r > FINISH_Y) { b.y = FINISH_Y - b.r; b.vy = -Math.abs(b.vy) * REST * 0.3; b.vx *= 0.5; }

        // Finish
        if (!b.finished && b.y + b.r >= FINISH_Y) {
          finishCount++;
          b.finished = true;
          b.rank = finishCount;
        }
      }

      // Ball-to-ball collision
      for (let i = 0; i < balls.length; i++) {
        const b1 = balls[i];
        if (b1.finished) continue;
        for (let j = i + 1; j < balls.length; j++) {
          const b2 = balls[j];
          if (b2.finished) continue;
          const dx = b1.x - b2.x;
          const dy = b1.y - b2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const minDist = b1.r + b2.r;
          if (dist < minDist && dist > 0.01) {
            // Resolve overlap
            const overlap = minDist - dist;
            const nx = dx / dist, ny = dy / dist;
            b1.x += nx * overlap / 2;
            b1.y += ny * overlap / 2;
            b2.x -= nx * overlap / 2;
            b2.y -= ny * overlap / 2;
            // Resolve velocity
            const dvx = b1.vx - b2.vx;
            const dvy = b1.vy - b2.vy;
            const dot = dvx * nx + dvy * ny;
            if (dot < 0) {
              const impulse = -(1 + REST) * dot / 2;
              b1.vx += impulse * nx;
              b1.vy += impulse * ny;
              b2.vx -= impulse * nx;
              b2.vy -= impulse * ny;
            }
          }
        }
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, W, H);
      // BG
      ctx.fillStyle = "#f8f9fa";
      ctx.fillRect(0, 0, W, H);

      // --- Draw funnel helper ---
      const drawFunnel = (walls: Wall[], topY: number, botY: number, narrow: number, spin: Spin) => {
        // Walls
        ctx.save();
        ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.shadowColor = "#a78bfa"; ctx.shadowBlur = 6;
        for (const w of walls) { ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); }
        ctx.restore();
        ctx.restore();
        // Propeller
        const pp = spinPegs(spin, time);
        ctx.save();
        ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 4; ctx.lineCap = "round";
        ctx.shadowColor = "#c084fc"; ctx.shadowBlur = 8;
        for (const sp of pp) { ctx.beginPath(); ctx.moveTo(spin.cx, spin.cy); ctx.lineTo(sp.x, sp.y); ctx.stroke(); }
        ctx.restore();
        ctx.beginPath(); ctx.fillStyle = "#7c3aed"; ctx.arc(spin.cx, spin.cy, 8, 0, Math.PI * 2); ctx.fill();
      };

      // Top funnel + propeller
      drawFunnel(funnelWalls, FUNNEL_TOP, FUNNEL_BOT, FUNNEL_NARROW, propeller);
      // Bottom funnel + propeller
      drawFunnel(botFunnelWalls, BOT_FUNNEL_TOP_Y, BOT_FUNNEL_BOT_Y, BOT_NARROW, botPropeller);

      // Neck tube
      ctx.save();
      ctx.strokeStyle = "#c4b5fd"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
      for (const w of neckWalls) { ctx.beginPath(); ctx.moveTo(w.x1, w.y1); ctx.lineTo(w.x2, w.y2); ctx.stroke(); }
      ctx.restore();

      // Finish line
      ctx.save();
      ctx.setLineDash([8, 6]); ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2 - NECK_HW - 15, FINISH_Y); ctx.lineTo(W / 2 + NECK_HW + 15, FINISH_Y); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#a5b4fc"; ctx.font = "bold 11px Inter,sans-serif"; ctx.textAlign = "center";
      ctx.fillText("FINISH", W / 2, FINISH_Y + 14);

      // Pegs
      for (const p of pegs) {
        ctx.beginPath(); ctx.fillStyle = "#ddd6fe"; ctx.strokeStyle = "#c4b5fd"; ctx.lineWidth = 1;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Platforms
      for (const p of plats) {
        const px = platX(p, time);
        const rx = px - p.w / 2, ry = p.y - p.h / 2;
        ctx.save();
        const pg = ctx.createLinearGradient(rx, ry, rx, ry + p.h);
        pg.addColorStop(0, "#fdba74"); pg.addColorStop(1, "#fb923c");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.roundRect(rx, ry, p.w, p.h, 3);
        ctx.fill();
        ctx.shadowColor = "#fb923c"; ctx.shadowBlur = 8;
        ctx.fill();
        ctx.restore();
        // Direction arrow
        const dir = p.amp * p.spd * Math.cos(p.spd * time + p.ph);
        ctx.fillStyle = "#fff8"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(dir > 0 ? "▶" : "◀", px, p.y + 3.5);
      }

      // Spinners
      for (const s of spins) {
        const sps = spinPegs(s, time);
        // Arms
        ctx.strokeStyle = "#99f6e4"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (const sp of sps) {
          ctx.beginPath(); ctx.moveTo(s.cx, s.cy); ctx.lineTo(sp.x, sp.y); ctx.stroke();
        }
        // Hub
        ctx.beginPath(); ctx.fillStyle = "#14b8a6"; ctx.arc(s.cx, s.cy, 7, 0, Math.PI * 2); ctx.fill();
      }

      // Balls
      for (const b of balls) {
        if (b.finished) continue;

        // Shadow
        ctx.beginPath(); ctx.fillStyle = "rgba(0,0,0,0.08)";
        ctx.ellipse(b.x + 2, b.y + 3, b.r, b.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        // Body
        const gr = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r);
        gr.addColorStop(0, lighten(b.color, 50)); gr.addColorStop(1, b.color);
        ctx.beginPath(); ctx.fillStyle = gr; ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        // Highlight
        ctx.beginPath(); ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.arc(b.x - 2, b.y - 2.5, b.r * 0.35, 0, Math.PI * 2); ctx.fill();
        // Label
        ctx.fillStyle = b.color; ctx.font = "bold 10px Inter,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
        ctx.fillText(b.name, b.x, b.y - b.r - 3);
        // Rank badge
        if (b.finished) {
          ctx.save();
          ctx.fillStyle = b.color; ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(b.x + b.r + 2, b.y - b.r, 8, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.font = "bold 9px Inter,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(b.rank), b.x + b.r + 2, b.y - b.r);
          ctx.restore();
        }
      }
    };

    const loop = () => {
      step();
      render();

      if (finishCount > lastFinishCount) {
        lastFinishCount = finishCount;
        const currentSorted = [...balls].filter(b => b.finished).sort((a, b) => a.rank - b.rank);
        setLiveResults(currentSorted.map(b => ({ name: b.name, item: items[b.rank - 1], rank: b.rank, color: b.color })));
      }

      if (finishCount >= n && !doneRef.current) {
        doneRef.current = true;
        const sorted = [...balls].sort((a, b) => a.rank - b.rank);
        const results = sorted.map((b, i) => ({ name: b.name, item: items[i], rank: b.rank }));
        setTimeout(() => onResult(results), 1000);
      }
      animRef.current = requestAnimationFrame(loop);
    };
    animRef.current = requestAnimationFrame(loop);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [names, items, onResult]);

  useEffect(() => {
    const cleanup = run();
    return () => { cleanup?.(); if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [run]);

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="w-full overflow-x-auto pb-2 -mx-2 px-2 md:mx-0 md:px-0">
        <div className="w-fit mx-auto min-w-full md:min-w-0 flex justify-center">
          <canvas ref={canvasRef} className="block rounded-2xl bg-white shadow-sm border border-gray-100" />
        </div>
      </div>

      {liveResults.length > 0 && (
        <div className="bg-white/80 backdrop-blur-md rounded-2xl p-6 shadow-sm border border-gray-100 animate-fade-in-up">
          <h3 className="text-xl font-bold mb-5 text-center text-gray-800">🏁 실시간 도착 현황</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {liveResults.map((r, i) => (
              <div key={i} className="flex items-center p-3 rounded-xl shadow-sm border border-gray-100 bg-white animate-bounce-in" style={{ animationDelay: '0.05s' }}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white mr-3 shrink-0"
                  style={{ backgroundColor: r.color }}>
                  {r.rank}
                </div>
                <div className="flex-1 truncate">
                  <div className="font-bold text-gray-800 truncate">{r.name}</div>
                  <div className="text-xs text-gray-500 truncate">{r.item}</div>
                </div>
                {r.rank === 1 && <span className="text-2xl ml-2 drop-shadow-sm">🥇</span>}
                {r.rank === 2 && <span className="text-2xl ml-2 drop-shadow-sm">🥈</span>}
                {r.rank === 3 && <span className="text-2xl ml-2 drop-shadow-sm">🥉</span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function lighten(hex: string, amt: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, (num >> 16) + amt), g = Math.min(255, ((num >> 8) & 0xff) + amt), b = Math.min(255, (num & 0xff) + amt);
  return `rgb(${r},${g},${b})`;
}
