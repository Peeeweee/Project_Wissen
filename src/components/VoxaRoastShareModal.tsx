import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Flame, Share2, X } from 'lucide-react';
import type { TutorAttitudeId } from '../types';

export interface RoastCardPayload {
  question: string;
  pickedAnswer: string;
  correctAnswer: string;
  roastQuote: string;
  topic: string;
  attitudeLabel: string;
  attitudeId?: TutorAttitudeId;
}

interface VoxaRoastShareModalProps {
  payload: RoastCardPayload | null;
  darkMode: boolean;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -3)}...`;
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const VoxaRoastShareModal: React.FC<VoxaRoastShareModalProps> = ({
  payload,
  darkMode,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [aspect, setAspect] = useState<'story' | 'square'>('story');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!payload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = aspect === 'story' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;

    // Vibrant attitude gradient background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (payload.attitudeId === 'savage') {
      grad.addColorStop(0, '#1E102B');
      grad.addColorStop(0.5, '#7F1D1D');
      grad.addColorStop(1, '#311042');
    } else if (payload.attitudeId === 'playful') {
      grad.addColorStop(0, '#1E1B4B');
      grad.addColorStop(0.5, '#7C2D12');
      grad.addColorStop(1, '#4C1D95');
    } else {
      grad.addColorStop(0, '#0F172A');
      grad.addColorStop(0.5, '#3730A3');
      grad.addColorStop(1, '#1E1B4B');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative glow orbs
    const orb = ctx.createRadialGradient(W * 0.8, H * 0.15, 20, W * 0.8, H * 0.15, 420);
    orb.addColorStop(0, 'rgba(244, 63, 94, 0.28)');
    orb.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, W, H);

    const padX = 72;
    const cardW = W - padX * 2;
    let y = aspect === 'story' ? 150 : 72;

    // Header badge
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    drawRoundedRect(ctx, padX, y, 420, 64, 32);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(`🔥 VOXA • ${payload.attitudeLabel.toUpperCase()}`, padX + 28, y + 42);
    y += aspect === 'story' ? 120 : 96;

    // Topic label
    ctx.fillStyle = '#A5B4FC';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(payload.topic.toUpperCase().slice(0, 48), padX, y);
    y += 52;

    // Question Box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
    const qLines = wrapCanvasText(ctx, payload.question, cardW - 64, aspect === 'story' ? 5 : 3);
    const qBoxH = qLines.length * 46 + 135;
    drawRoundedRect(ctx, padX, y, cardW, qBoxH, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 34px "Plus Jakarta Sans", Inter, sans-serif';
    qLines.forEach((line, i) => {
      ctx.fillText(line, padX + 32, y + 60 + i * 46);
    });

    // Wrong pick pill inside question box
    const pickY = y + 60 + qLines.length * 46 + 18;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    drawRoundedRect(ctx, padX + 32, pickY, cardW - 64, 54, 16);
    ctx.fill();
    ctx.fillStyle = '#FDA4AF';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(`✗ My pick: ${payload.pickedAnswer.slice(0, 48)}`, padX + 52, pickY + 36);

    y += qBoxH + (aspect === 'story' ? 56 : 36);

    // Main Voxa Roast Quote Card
    ctx.font = '800 44px "Plus Jakarta Sans", Inter, sans-serif';
    const roastLines = wrapCanvasText(
      ctx,
      `"${payload.roastQuote}"`,
      cardW - 80,
      aspect === 'story' ? 8 : 4
    );
    const roastBoxH = roastLines.length * 58 + 110;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, padX, y, cardW, roastBoxH, 36);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 42px "Plus Jakarta Sans", Inter, sans-serif';
    roastLines.forEach((line, i) => {
      ctx.fillText(line, padX + 40, y + 78 + i * 58);
    });

    y += roastBoxH + (aspect === 'story' ? 44 : 28);

    // Correct answer takeaway pill
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    drawRoundedRect(ctx, padX, y, cardW, 76, 22);
    ctx.fill();
    ctx.fillStyle = '#6EE7B7';
    ctx.font = '700 28px Inter, sans-serif';
    ctx.fillText(
      `✓ Real Answer: ${payload.correctAnswer.slice(0, 50)}`,
      padX + 28,
      y + 48
    );

    // Footer branding
    const footY = H - (aspect === 'story' ? 90 : 48);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText('✨ Made with Wissen — Free AI Voice Study Buddy', padX, footY);
  }, [payload, aspect]);

  if (!payload) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `voxa-roast-${aspect}.png`;
    a.click();
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && navigator.share) {
        const file = new File([blob], `voxa-roast-${aspect}.png`, {
          type: 'image/png',
        });
        await navigator.share({
          title: 'Voxa just roasted my exam answer 😭',
          text: `"${payload.roastQuote}" — Studied on Wissen`,
          files: [file],
        });
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownload();
  };

  const handleCopyQuote = async () => {
    try {
      await navigator.clipboard.writeText(
        `Voxa roasted my answer on "${payload.topic}":\n"${payload.roastQuote}"\n— Studied free on Wissen`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share Voxa Roast Card"
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-extrabold text-sm">
            <Flame className="w-4 h-4 text-rose-500" />
            Share Voxa Roast Card
          </div>
          <button
            onClick={onClose}
            aria-label="Close roast share modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Format Toggle */}
          <div className="flex gap-2">
            {(
              [
                { id: 'story', label: '9:16 TikTok / IG Story' },
                { id: 'square', label: '1:1 Feed / Messenger' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAspect(opt.id)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  aspect === opt.id
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-stone-50 border-stone-200 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Live Canvas Preview */}
          <div className="flex justify-center bg-slate-950/30 rounded-2xl p-3">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-lg ${
                aspect === 'story' ? 'h-80 w-auto' : 'w-64 h-64'
              }`}
            />
          </div>

          {/* Share / Download Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Save PNG
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <button
              type="button"
              onClick={() => void handleCopyQuote()}
              className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                darkMode
                  ? 'border-slate-700 bg-slate-800'
                  : 'border-slate-200 bg-stone-50'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
