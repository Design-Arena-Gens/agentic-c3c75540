"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CANVAS_SIZE = { width: 1080, height: 1080 };
const TOTAL_DURATION = 10000;
const FRAME_RATE = 60;

const easing = {
  easeOutCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  easeInOutQuart: (t: number) => (t < 0.5 ? 8 * Math.pow(t, 4) : 1 - Math.pow(-2 * t + 2, 4) / 2),
  easeOutQuint: (t: number) => 1 - Math.pow(1 - t, 5)
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function formatFeatures(raw: string): string[] {
  return raw
    .split(/\r?\n|,/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .slice(0, 4);
}

function drawGradientBackground(ctx: CanvasRenderingContext2D, accentHue: number) {
  const gradient = ctx.createLinearGradient(0, 0, CANVAS_SIZE.width, CANVAS_SIZE.height);
  const hueA = accentHue % 360;
  const hueB = (accentHue + 60) % 360;
  gradient.addColorStop(0, `hsl(${hueA}, 75%, 15%)`);
  gradient.addColorStop(1, `hsl(${hueB}, 70%, 10%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CANVAS_SIZE.width, CANVAS_SIZE.height);

  const spot = ctx.createRadialGradient(
    CANVAS_SIZE.width * 0.25,
    CANVAS_SIZE.height * 0.3,
    120,
    CANVAS_SIZE.width * 0.25,
    CANVAS_SIZE.height * 0.3,
    540
  );
  spot.addColorStop(0, `hsla(${(accentHue + 20) % 360}, 80%, 60%, 0.4)`);
  spot.addColorStop(1, 'rgba(14, 23, 42, 0)');

  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, CANVAS_SIZE.width, CANVAS_SIZE.height);
}

interface SceneContext {
  productName: string;
  tagline: string;
  features: string[];
  accentHue: number;
}

type RecorderErrorEvent = Event & { error?: DOMException };

function drawNotebookSilhouette(ctx: CanvasRenderingContext2D, progress: number, accentHue: number) {
  const width = lerp(260, 480, easing.easeOutCubic(progress));
  const height = lerp(340, 660, easing.easeOutCubic(progress));
  const x = CANVAS_SIZE.width / 2 - width / 2;
  const y = CANVAS_SIZE.height / 2 - height / 2 + 40;

  ctx.save();
  ctx.translate(CANVAS_SIZE.width / 2, CANVAS_SIZE.height / 2);
  ctx.rotate((-8 + progress * 10) * (Math.PI / 180));
  ctx.translate(-CANVAS_SIZE.width / 2, -CANVAS_SIZE.height / 2);

  const notebookGradient = ctx.createLinearGradient(x, y, x + width, y + height);
  notebookGradient.addColorStop(0, `hsl(${accentHue}, 65%, 60%)`);
  notebookGradient.addColorStop(1, `hsl(${(accentHue + 80) % 360}, 60%, 50%)`);

  ctx.fillStyle = notebookGradient;
  const radius = 32;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `hsla(${accentHue}, 90%, 90%, ${0.35 + progress * 0.5})`;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = `hsla(${accentHue}, 100%, 94%, 0.8)`;
  ctx.fillRect(x + width * 0.1, y + height * 0.12, width * 0.8, 18);
  ctx.restore();
}

function drawHeadline(ctx: CanvasRenderingContext2D, text: string, progress: number) {
  ctx.save();
  ctx.translate(CANVAS_SIZE.width / 2, CANVAS_SIZE.height * 0.18);
  const bounce = easing.easeOutQuint(clamp(progress, 0, 1));
  const alpha = clamp(progress * 1.1, 0, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${lerp(42, 72, bounce)}px "Poppins", "Inter", sans-serif`;
  ctx.fillText(text.toUpperCase(), 0, lerp(40, 0, bounce));
  ctx.restore();
}

function drawTagline(ctx: CanvasRenderingContext2D, text: string, progress: number) {
  ctx.save();
  ctx.translate(CANVAS_SIZE.width / 2, CANVAS_SIZE.height * 0.32);
  ctx.globalAlpha = clamp(progress * 1.4, 0, 1);
  ctx.fillStyle = 'rgba(191, 219, 254, 0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 34px "Inter", sans-serif';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawFeatureCard(
  ctx: CanvasRenderingContext2D,
  params: {
    feature: string;
    index: number;
    progress: number;
    accentHue: number;
  }
) {
  const { feature, index, progress, accentHue } = params;
  const columns = 2;
  const rows = 2;
  const cardWidth = 360;
  const cardHeight = 150;
  const marginX = (CANVAS_SIZE.width - columns * cardWidth) / (columns + 1);
  const marginY = 40;
  const col = index % columns;
  const row = Math.floor(index / columns);
  const startX = marginX + col * (cardWidth + marginX);
  const startY = CANVAS_SIZE.height * 0.6 + row * (cardHeight + marginY);

  const localProgress = clamp((progress - index * 0.15) * 1.4, 0, 1);
  const translateY = lerp(60, 0, easing.easeOutCubic(localProgress));
  const alpha = clamp(localProgress, 0, 1);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(startX + cardWidth / 2, startY + cardHeight / 2 - translateY);
  ctx.rotate(((index % 2 === 0 ? -4 : 4) * (1 - localProgress)) * (Math.PI / 180));
  ctx.translate(-(startX + cardWidth / 2), -(startY + cardHeight / 2) + translateY);

  const cardGradient = ctx.createLinearGradient(startX, startY, startX + cardWidth, startY + cardHeight);
  cardGradient.addColorStop(0, `hsla(${(accentHue + index * 20) % 360}, 70%, 25%, 0.95)`);
  cardGradient.addColorStop(1, `hsla(${(accentHue + index * 20 + 60) % 360}, 80%, 18%, 0.85)`);
  ctx.fillStyle = cardGradient;
  ctx.beginPath();
  const radius = 22;
  ctx.moveTo(startX + radius, startY);
  ctx.lineTo(startX + cardWidth - radius, startY);
  ctx.quadraticCurveTo(startX + cardWidth, startY, startX + cardWidth, startY + radius);
  ctx.lineTo(startX + cardWidth, startY + cardHeight - radius);
  ctx.quadraticCurveTo(startX + cardWidth, startY + cardHeight, startX + cardWidth - radius, startY + cardHeight);
  ctx.lineTo(startX + radius, startY + cardHeight);
  ctx.quadraticCurveTo(startX, startY + cardHeight, startX, startY + cardHeight - radius);
  ctx.lineTo(startX, startY + radius);
  ctx.quadraticCurveTo(startX, startY, startX + radius, startY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = `hsla(${(accentHue + 120) % 360}, 90%, 80%, 0.2)`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.font = '600 38px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${index + 1}`.padStart(2, '0'), startX + 32, startY + cardHeight / 2 - 22);

  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.font = '500 30px "Inter", sans-serif';
  const textX = startX + 32;
  const textY = startY + cardHeight / 2 + 36;
  wrapText(ctx, feature, textX, textY, cardWidth - 64, 34);

  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  words.forEach((word) => {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth) {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  lines.slice(0, 3).forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
}

function drawCallToAction(
  ctx: CanvasRenderingContext2D,
  progress: number,
  options: { accentHue: number; productName: string }
) {
  const { accentHue, productName } = options;
  ctx.save();
  const local = clamp(progress, 0, 1);
  const alpha = easing.easeInOutQuart(local);
  ctx.globalAlpha = alpha;
  const pillWidth = 420;
  const pillHeight = 86;
  const x = CANVAS_SIZE.width / 2 - pillWidth / 2;
  const y = CANVAS_SIZE.height * 0.86;

  const pillGradient = ctx.createLinearGradient(x, y, x + pillWidth, y + pillHeight);
  pillGradient.addColorStop(0, `hsl(${(accentHue + 40) % 360}, 92%, 65%)`);
  pillGradient.addColorStop(1, `hsl(${accentHue}, 95%, 52%)`);

  ctx.fillStyle = pillGradient;
  const radius = pillHeight / 2;
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + pillWidth - radius, y);
  ctx.arc(x + pillWidth - radius, y + radius, radius, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + radius, y + pillHeight);
  ctx.arc(x + radius, y + radius, radius, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.font = '700 30px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Précommandez ${productName}`, CANVAS_SIZE.width / 2, y + pillHeight / 2);
  ctx.restore();
}

function renderFrame(ctx: CanvasRenderingContext2D, elapsedMs: number, context: SceneContext, loop = true) {
  const time = loop ? elapsedMs % TOTAL_DURATION : Math.min(elapsedMs, TOTAL_DURATION);
  const progress = time / TOTAL_DURATION;
  drawGradientBackground(ctx, context.accentHue);

  const introProgress = clamp(time / 2800, 0, 1);
  drawHeadline(ctx, context.productName, introProgress);
  drawTagline(ctx, context.tagline, clamp((time - 400) / 2600, 0, 1));
  drawNotebookSilhouette(ctx, clamp((time - 200) / 2200, 0, 1), context.accentHue);

  const featuresProgress = clamp((time - 2600) / 3600, 0, 1);
  context.features.forEach((feature, index) => {
    drawFeatureCard(ctx, {
      feature,
      index,
      progress: featuresProgress,
      accentHue: context.accentHue
    });
  });

  const outroProgress = clamp((time - 6800) / 2200, 0, 1);
  drawCallToAction(ctx, outroProgress, {
    accentHue: context.accentHue,
    productName: context.productName
  });

  if (!loop && elapsedMs >= TOTAL_DURATION) {
    return false;
  }
  return true;
}

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')
    .slice(0, 40) || 'video-ugs';
}

export function VideoStudio() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [productName, setProductName] = useState('Nebula Notebook Pro');
  const [tagline, setTagline] = useState('Le compagnon créatif pour repousser vos idées');
  const [rawFeatures, setRawFeatures] = useState(
    ['Écran QLED 16" 120Hz', 'Autonomie 22h sur batterie double', 'Stylet magnétique à 4096 niveaux', 'Châssis recyclé et rétroéclairé'].join('\n')
  );
  const [accentHue, setAccentHue] = useState(215);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const features = useMemo(() => formatFeatures(rawFeatures), [rawFeatures]);

  const sceneContext = useMemo<SceneContext>(
    () => ({ productName, tagline, features, accentHue }),
    [productName, tagline, features, accentHue]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let animationFrame = 0;
    let start = performance.now();
    const loop = (time: number) => {
      if (!canvasRef.current) return;
      const elapsed = time - start;
      renderFrame(context, elapsed, sceneContext, true);
      animationFrame = requestAnimationFrame(loop);
    };
    animationFrame = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(animationFrame);
  }, [sceneContext]);

  const handleVideoGeneration = useCallback(async () => {
    if (isGenerating) return;
    const canvas = canvasRef.current;
    if (!canvas) {
      setStatus('Canvas introuvable.');
      return;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      setStatus('Impossible d\'initialiser le contexte 2D.');
      return;
    }

    setIsGenerating(true);
    setStatus('Animation en cours d\'enregistrement…');

    const stream = canvas.captureStream(FRAME_RATE);
    let options = { mimeType: 'video/webm;codecs=vp9' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm;codecs=vp8' };
    }

    let recordedMimeType = options.mimeType;
    const recorder = new MediaRecorder(stream, options);
    const chunks: BlobPart[] = [];

    const resetStartFrame = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderFrame(ctx, 0, sceneContext, false);
    };

    resetStartFrame();

    const renderPromise = new Promise<void>((resolve) => {
      let start: number | null = null;
      let rafId = 0;

      const draw = (time: number) => {
        if (start === null) {
          start = time;
        }
        const elapsed = time - start;
        const shouldContinue = renderFrame(context, elapsed, sceneContext, false);
        if (shouldContinue) {
          rafId = requestAnimationFrame(draw);
        } else if (recorder.state === 'recording') {
          recorder.stop();
        }
      };

      recorder.addEventListener('start', () => {
        rafId = requestAnimationFrame(draw);
      });

      recorder.addEventListener('dataavailable', (event: BlobEvent) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
          if (event.data.type) {
            recordedMimeType = event.data.type;
          }
        }
      });

      recorder.addEventListener(
        'stop',
        () => {
          cancelAnimationFrame(rafId);
          resolve();
        },
        { once: true }
      );
    });

    const downloadPromise = new Promise<void>((resolve, reject) => {
      recorder.addEventListener(
        'error',
        (event: RecorderErrorEvent) => {
          const fallbackError = event.error ?? new DOMException('MediaRecorder error inconnue');
          setStatus(`Erreur d\'enregistrement: ${fallbackError.message}`);
          reject(fallbackError);
        },
        { once: true }
      );

      recorder.addEventListener(
        'stop',
        () => {
          const blob = new Blob(chunks, { type: recordedMimeType || 'video/webm' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${slugify(productName)}-ugs-video.webm`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setStatus('Vidéo téléchargée avec succès ✔️');
          setTimeout(() => {
            URL.revokeObjectURL(url);
          }, 5000);
          resolve();
        },
        { once: true }
      );
    });

    recorder.start();
    try {
      await Promise.all([renderPromise, downloadPromise]);
    } catch (error) {
      console.error(error);
      setStatus('Une erreur est survenue pendant le rendu.');
    } finally {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      setIsGenerating(false);
    }
  }, [isGenerating, productName, sceneContext]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 text-slate-100">
      <header className="flex flex-col gap-4">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs font-semibold uppercase tracking-[0.32em] text-slate-200/80">
          UGS Video Studio
        </span>
        <h1 className="text-4xl font-bold leading-tight text-slate-50 md:text-5xl">
          Créez instantanément une vidéo UGS premium pour votre notebook
        </h1>
        <p className="max-w-3xl text-lg text-slate-200/80">
          Personnalisez le texte, le rythme et la palette, puis générez une capsule vidéo WebM prête pour vos fiches produit ou réseaux sociaux.
        </p>
      </header>

      <main className="grid gap-10 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="flex flex-col gap-5 rounded-3xl border border-white/5 bg-slate-900/50 p-6 shadow-2xl shadow-slate-950/50 backdrop-blur">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-300">Nom du produit</label>
            <input
              value={productName}
              onChange={(event) => setProductName(event.target.value.slice(0, 50))}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-base text-white outline-none transition focus:border-brand-400 focus:bg-white/10"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-300">Signature</label>
            <input
              value={tagline}
              onChange={(event) => setTagline(event.target.value.slice(0, 90))}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-base text-white outline-none transition focus:border-brand-400 focus:bg-white/10"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-300">
              Points forts (1 par ligne, max 4)
            </label>
            <textarea
              value={rawFeatures}
              onChange={(event) => setRawFeatures(event.target.value)}
              className="min-h-[160px] w-full rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-base text-white outline-none transition focus:border-brand-400 focus:bg-white/10"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold uppercase tracking-wide text-slate-300">Palette chromatique</label>
            <input
              type="range"
              min={0}
              max={359}
              value={accentHue}
              onChange={(event) => setAccentHue(parseInt(event.target.value, 10))}
              className="accent-brand-400"
            />
            <div className="flex items-center justify-between text-xs text-slate-300/70">
              <span>Froide</span>
              <span>Hue: {accentHue}°</span>
              <span>Chaleureuse</span>
            </div>
          </div>

          <button
            onClick={handleVideoGeneration}
            disabled={isGenerating}
            className="mt-2 inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-brand-500 to-brand-300 px-5 py-3 text-base font-semibold text-slate-950 shadow-lg shadow-brand-900/30 transition hover:scale-[1.01] hover:shadow-brand-800/50 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isGenerating ? 'Rendu en cours…' : 'Générer la vidéo UGS'}
          </button>

          {status && (
            <p className="text-sm text-brand-200/80">{status}</p>
          )}
        </section>

        <section className="flex flex-col gap-6">
          <div className="relative overflow-hidden rounded-[40px] border border-white/10 bg-slate-950/80 shadow-2xl shadow-slate-950/60">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE.width}
              height={CANVAS_SIZE.height}
              className="aspect-square w-full"
            />
            <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 text-xs text-white/70">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 font-semibold uppercase tracking-wide">
                Aperçu en boucle — 10s
              </span>
            </div>
          </div>

          <div className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 text-sm text-slate-200/85 backdrop-blur">
            <h2 className="text-lg font-semibold text-white">Conseils d\'optimisation</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>Ajustez les points forts pour raconter une histoire en trois actes.</li>
              <li>Utilisez une palette cohérente avec votre charte produit pour un rendu premium.</li>
              <li>Le fichier WebM exporté est prêt pour vos fiches produit, marketplaces et réseaux.</li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
