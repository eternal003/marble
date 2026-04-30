"use client";
import { useEffect, useRef, useCallback } from "react";

interface Props {
  names: string[];
  items: string[];
  bridges: boolean[][];
  mapping: number[];
  onAnimationDone: (mapping: number[]) => void;
}

const COLORS = ["#6366f1", "#a855f7", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#ef4444", "#14b8a6"];

export default function LadderCanvas({ names, items, bridges, mapping, onAnimationDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const n = names.length;
    const rows = bridges.length;
    const colW = Math.max(90, Math.min(130, 550 / n));
    const padX = 70;
    const padTop = 55;
    const padBot = 55;
    const rowH = 22;
    const totalW = padX * 2 + (n - 1) * colW;
    const totalH = padTop + rows * rowH + padBot;
    const dpr = window.devicePixelRatio || 2;

    canvas.width = totalW * dpr;
    canvas.height = totalH * dpr;
    canvas.style.width = `${totalW}px`;
    canvas.style.height = `${totalH}px`;
    ctx.scale(dpr, dpr);

    const getX = (col: number) => padX + col * colW;
    const getY = (row: number) => padTop + row * rowH;

    // --- Precompute each person's full path as a list of {x,y} points ---
    const paths: { x: number; y: number }[][] = [];
    for (let start = 0; start < n; start++) {
      const pts: { x: number; y: number }[] = [];
      let pos = start;
      pts.push({ x: getX(pos), y: padTop });
      for (let r = 0; r < rows; r++) {
        const y = getY(r);
        if (pos < n - 1 && bridges[r][pos]) {
          pts.push({ x: getX(pos), y });
          pts.push({ x: getX(pos + 1), y });
          pos++;
        } else if (pos > 0 && bridges[r][pos - 1]) {
          pts.push({ x: getX(pos), y });
          pts.push({ x: getX(pos - 1), y });
          pos--;
        }
      }
      pts.push({ x: getX(pos), y: getY(rows) });
      paths.push(pts);
    }

    // Compute total length of each path for uniform speed
    const pathLengths = paths.map(pts => {
      let len = 0;
      for (let i = 1; i < pts.length; i++) {
        len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      }
      return len;
    });
    const maxLen = Math.max(...pathLengths);

    // --- Animation state ---
    const PHASE_LADDER = 0;  // draw the ladder structure
    const PHASE_PATHS = 1;   // animate all paths simultaneously
    const PHASE_DONE = 2;

    const ladderDuration = 800; // ms to draw the ladder
    const pathDuration = 2000;  // ms to trace paths
    const pauseAfter = 600;     // ms pause before calling done

    let phase = PHASE_LADDER;
    let startTime = 0;

    const renderFrame = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;

      ctx.clearRect(0, 0, totalW, totalH);

      // ---- Draw names on top ----
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.font = "bold 14px Inter, system-ui, sans-serif";
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fillText(names[i], getX(i), padTop - 14);
      }

      // ---- Draw item labels at bottom ----
      ctx.textBaseline = "top";
      ctx.font = "bold 13px Inter, system-ui, sans-serif";
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = "#6b7280";
        ctx.fillText(items[i], getX(i), getY(rows) + 14);
      }

      if (phase === PHASE_LADDER) {
        const progress = Math.min(elapsed / ladderDuration, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3); // easeOutCubic
        const visibleRows = Math.floor(easedProgress * rows);

        // Vertical lines
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          ctx.strokeStyle = "#d1d5db";
          ctx.lineWidth = 2.5;
          ctx.lineCap = "round";
          ctx.moveTo(getX(i), padTop);
          ctx.lineTo(getX(i), getY(Math.min(visibleRows, rows)));
          ctx.stroke();
        }

        // Horizontal bridges
        for (let r = 0; r < visibleRows; r++) {
          for (let c = 0; c < n - 1; c++) {
            if (bridges[r][c]) {
              ctx.beginPath();
              ctx.strokeStyle = "#c7d2fe";
              ctx.lineWidth = 2.5;
              ctx.lineCap = "round";
              ctx.moveTo(getX(c), getY(r));
              ctx.lineTo(getX(c + 1), getY(r));
              ctx.stroke();
            }
          }
        }

        // Small dots at intersections
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          ctx.fillStyle = "#d1d5db";
          ctx.arc(getX(i), padTop, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        if (progress >= 1) {
          phase = PHASE_PATHS;
          startTime = timestamp;
        }
        animFrameRef.current = requestAnimationFrame(renderFrame);
      } else if (phase === PHASE_PATHS) {
        const progress = Math.min((elapsed) / pathDuration, 1);
        const easedProgress = progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2; // easeInOutQuad

        // Full ladder (static)
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          ctx.strokeStyle = "#e5e7eb";
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.moveTo(getX(i), padTop);
          ctx.lineTo(getX(i), getY(rows));
          ctx.stroke();
        }
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < n - 1; c++) {
            if (bridges[r][c]) {
              ctx.beginPath();
              ctx.strokeStyle = "#e5e7eb";
              ctx.lineWidth = 2;
              ctx.lineCap = "round";
              ctx.moveTo(getX(c), getY(r));
              ctx.lineTo(getX(c + 1), getY(r));
              ctx.stroke();
            }
          }
        }

        // Draw each path up to current progress
        for (let p = 0; p < n; p++) {
          const pts = paths[p];
          const totalLen = pathLengths[p];
          const drawLen = easedProgress * totalLen;
          const color = COLORS[p % COLORS.length];

          // Glow effect
          ctx.save();
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.5;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";

          let accumulated = 0;
          ctx.moveTo(pts[0].x, pts[0].y);
          let headX = pts[0].x;
          let headY = pts[0].y;

          for (let i = 1; i < pts.length; i++) {
            const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
            if (accumulated + segLen <= drawLen) {
              ctx.lineTo(pts[i].x, pts[i].y);
              accumulated += segLen;
              headX = pts[i].x;
              headY = pts[i].y;
            } else {
              const remaining = drawLen - accumulated;
              const ratio = remaining / segLen;
              headX = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * ratio;
              headY = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * ratio;
              ctx.lineTo(headX, headY);
              break;
            }
          }
          ctx.stroke();
          ctx.restore();

          // Moving dot (head)
          ctx.beginPath();
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 12;
          ctx.arc(headX, headY, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Start dot
          ctx.beginPath();
          ctx.fillStyle = color;
          ctx.arc(pts[0].x, pts[0].y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (progress >= 1) {
          phase = PHASE_DONE;
          startTime = timestamp;
        }
        animFrameRef.current = requestAnimationFrame(renderFrame);
      } else {
        // PHASE_DONE — draw final state with arrival markers
        // Full ladder (muted)
        for (let i = 0; i < n; i++) {
          ctx.beginPath();
          ctx.strokeStyle = "#e5e7eb";
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.moveTo(getX(i), padTop);
          ctx.lineTo(getX(i), getY(rows));
          ctx.stroke();
        }
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < n - 1; c++) {
            if (bridges[r][c]) {
              ctx.beginPath();
              ctx.strokeStyle = "#e5e7eb";
              ctx.lineWidth = 2;
              ctx.lineCap = "round";
              ctx.moveTo(getX(c), getY(r));
              ctx.lineTo(getX(c + 1), getY(r));
              ctx.stroke();
            }
          }
        }

        // Full colored paths
        for (let p = 0; p < n; p++) {
          const pts = paths[p];
          const color = COLORS[p % COLORS.length];
          ctx.save();
          ctx.shadowColor = color;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.strokeStyle = color;
          ctx.lineWidth = 3.5;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
          ctx.restore();

          // End dot with pulse
          const lastPt = pts[pts.length - 1];
          const pulseTime = (elapsed) % 1200;
          const pulseScale = 1 + 0.3 * Math.sin((pulseTime / 1200) * Math.PI * 2);

          ctx.beginPath();
          ctx.fillStyle = color + "30";
          ctx.arc(lastPt.x, lastPt.y, 10 * pulseScale, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.fillStyle = color;
          ctx.arc(lastPt.x, lastPt.y, 6, 0, Math.PI * 2);
          ctx.fill();

          // Start dot
          ctx.beginPath();
          ctx.fillStyle = color;
          ctx.arc(pts[0].x, pts[0].y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Wait a bit then signal done
        if (elapsed > pauseAfter) {
          onAnimationDone(mapping);
          return; // stop animation loop
        }
        animFrameRef.current = requestAnimationFrame(renderFrame);
      }
    };

    animFrameRef.current = requestAnimationFrame(renderFrame);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [names, items, bridges, mapping, onAnimationDone]);

  useEffect(() => {
    const cleanup = draw();
    return () => {
      if (cleanup) cleanup();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [draw]);

  return <canvas ref={canvasRef} className="mx-auto block" />;
}
