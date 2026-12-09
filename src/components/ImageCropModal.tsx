import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FlipHorizontal2,
  Maximize2,
  Move,
  RotateCcw,
  RotateCw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AvatarShape, CoverAspectPreset, CoverFitMode } from '../types';
import {
  AVATAR_SHAPE_OPTIONS,
  AvatarShapeCutoutOverlay,
  AvatarShapePreviewIcon,
} from './PortfolioVisual';

export type ImageCropMode = 'profile' | 'cover' | 'work';

export interface ImageCropApplyMeta {
  avatarShape?: AvatarShape;
  coverFitMode?: CoverFitMode;
  coverAspectPreset?: CoverAspectPreset;
}

interface ImageCropModalProps {
  imageSrc: string;
  mode: ImageCropMode;
  businessName?: string;
  initialShape?: AvatarShape;
  initialCoverFitMode?: CoverFitMode;
  initialCoverPreset?: CoverAspectPreset;
  title?: string;
  onCancel: () => void;
  onApply: (croppedDataUrl: string, meta?: ImageCropApplyMeta) => void;
}

interface ModePresetConfig {
  label: string;
  aspect: number | null; // null = unconstrained / original ratio
  previewMaxW: number;
  previewMaxH: number;
  outputMaxW: number;
  outputMaxH: number;
  helper: string;
}

const COVER_PRESET_MAP: Record<
  CoverAspectPreset,
  { label: string; badge: string; aspect: number | null }
> = {
  facebook: { label: 'Facebook Cover', badge: '820×312', aspect: 820 / 312 },
  instagram: { label: 'Social / IG Banner', badge: '16:9', aspect: 16 / 9 },
  wide: { label: 'Wide Directory', badge: '16:5', aspect: 16 / 5 },
  free: { label: 'Original Ratio', badge: 'Free', aspect: null },
};

function getModeConfig(
  mode: ImageCropMode,
  coverPreset: CoverAspectPreset,
  workPreset: 'free' | '4:3' | '1:1' | '16:9'
): ModePresetConfig {
  if (mode === 'profile') {
    return {
      label: 'Profile Logo / Photo (1:1)',
      aspect: 1,
      previewMaxW: 300,
      previewMaxH: 300,
      outputMaxW: 480,
      outputMaxH: 480,
      helper: 'Drag to centre, flip or rotate if needed, and choose any frame shape below.',
    };
  }
  if (mode === 'cover') {
    const preset = COVER_PRESET_MAP[coverPreset] || COVER_PRESET_MAP.facebook;
    return {
      label: `Cover Banner (${preset.label})`,
      aspect: preset.aspect,
      previewMaxW: 540,
      previewMaxH: 250,
      outputMaxW: 1120,
      outputMaxH: preset.aspect ? Math.round(1120 / preset.aspect) : 640,
      helper:
        'Rotate, flip L↔R, zoom, drag, or turn on Auto-Borders so your entire banner fits cleanly.',
    };
  }

  const workAspect =
    workPreset === '4:3'
      ? 4 / 3
      : workPreset === '1:1'
      ? 1
      : workPreset === '16:9'
      ? 16 / 9
      : null;

  return {
    label: workAspect ? `Image Editor (${workPreset})` : 'Image Editor (Any Size / Original)',
    aspect: workAspect,
    previewMaxW: 480,
    previewMaxH: 340,
    outputMaxW: 960,
    outputMaxH: 960,
    helper: 'Rotate, flip left/right, zoom, drag to move, or click Auto-Adjust.',
  };
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  mode,
  businessName,
  initialShape = 'rounded',
  initialCoverFitMode = 'cover',
  initialCoverPreset = 'facebook',
  title,
  onCancel,
  onApply,
}) => {
  const [avatarShape, setAvatarShape] = useState<AvatarShape>(initialShape);
  const [coverPreset, setCoverPreset] = useState<CoverAspectPreset>(initialCoverPreset);
  const [coverFitMode, setCoverFitMode] = useState<CoverFitMode>(initialCoverFitMode);
  const [workRatio, setWorkRatio] = useState<'free' | '4:3' | '1:1' | '16:9'>('free');
  const [autoAdjusted, setAutoAdjusted] = useState(false);
  const [brightnessBoost, setBrightnessBoost] = useState(1);
  const [contrastBoost, setContrastBoost] = useState(1);
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(0);
  const [flipX, setFlipX] = useState(false);

  const cfg = useMemo(
    () => getModeConfig(mode, coverPreset, workRatio),
    [mode, coverPreset, workRatio]
  );

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [applying, setApplying] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(
    null
  );

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      setNaturalSize({
        w: img.naturalWidth || 800,
        h: img.naturalHeight || 600,
      });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setRotationDeg(0);
      setFlipX(false);
    };
    img.onerror = () => {
      if (!alive) return;
      setNaturalSize({ w: 800, h: 600 });
    };
    img.src = imageSrc;
    return () => {
      alive = false;
    };
  }, [imageSrc]);

  const effectiveNatural = useMemo(() => {
    if (!naturalSize) return null;
    if (rotationDeg === 90 || rotationDeg === 270) {
      return { w: naturalSize.h, h: naturalSize.w };
    }
    return naturalSize;
  }, [naturalSize, rotationDeg]);

  const effectiveAspect = useMemo(() => {
    if (cfg.aspect !== null) return cfg.aspect;
    if (effectiveNatural && effectiveNatural.w > 0 && effectiveNatural.h > 0) {
      return Math.max(0.45, Math.min(3.5, effectiveNatural.w / effectiveNatural.h));
    }
    return 4 / 3;
  }, [cfg.aspect, effectiveNatural]);

  const boxDimensions = useMemo(() => {
    let w = cfg.previewMaxW;
    let h = Math.round(w / effectiveAspect);
    if (h > cfg.previewMaxH) {
      h = cfg.previewMaxH;
      w = Math.round(h * effectiveAspect);
    }
    return { w: Math.max(180, w), h: Math.max(140, h) };
  }, [cfg.previewMaxW, cfg.previewMaxH, effectiveAspect]);

  const baseDisplayScale = useMemo(() => {
    if (!effectiveNatural) return 1;
    const scaleX = boxDimensions.w / effectiveNatural.w;
    const scaleY = boxDimensions.h / effectiveNatural.h;
    if (mode === 'cover' && coverFitMode === 'contain_border') {
      return Math.min(scaleX, scaleY);
    }
    return Math.max(scaleX, scaleY);
  }, [effectiveNatural, boxDimensions, mode, coverFitMode]);

  const totalScale = baseDisplayScale * zoom;

  const clampOffset = (nextX: number, nextY: number, scale = totalScale) => {
    if (!effectiveNatural) return { x: 0, y: 0 };
    const renderedW = effectiveNatural.w * scale;
    const renderedH = effectiveNatural.h * scale;
    const maxOffsetX = Math.max(0, (renderedW - boxDimensions.w) / 2);
    const maxOffsetY = Math.max(0, (renderedH - boxDimensions.h) / 2);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  };

  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, totalScale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, baseDisplayScale, boxDimensions.w, boxDimensions.h, rotationDeg]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.origX + dx, dragStartRef.current.origY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    setDragging(false);
    dragStartRef.current = null;
  };

  const rotateBy = (delta: -90 | 90) => {
    setRotationDeg((prev) => {
      const next = (((prev + delta) % 360) + 360) % 360;
      return next as 0 | 90 | 180 | 270;
    });
    setOffset({ x: 0, y: 0 });
  };

  const handleAutoAdjust = () => {
    setAutoAdjusted(true);
    setBrightnessBoost(1.06);
    setContrastBoost(1.08);
    setOffset({ x: 0, y: 0 });
    if (mode === 'cover') {
      if (effectiveNatural && effectiveNatural.w / Math.max(1, effectiveNatural.h) < 1.9) {
        // Vertical/square photo uploaded for a horizontal banner: auto-enable borders so nothing is clipped!
        setCoverFitMode('contain_border');
      }
      setZoom(1);
    } else if (mode === 'profile') {
      setZoom(1.06);
    } else {
      setWorkRatio('free');
      setZoom(1);
    }
  };

  const handleResetAll = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setAutoAdjusted(false);
    setBrightnessBoost(1);
    setContrastBoost(1);
    setRotationDeg(0);
    setFlipX(false);
    if (mode === 'cover') {
      setCoverFitMode('cover');
    }
  };

  const handleApply = async () => {
    if (!naturalSize || !effectiveNatural) {
      onApply(imageSrc, {
        avatarShape: mode === 'profile' ? avatarShape : undefined,
        coverFitMode: mode === 'cover' ? coverFitMode : undefined,
        coverAspectPreset: mode === 'cover' ? coverPreset : undefined,
      });
      return;
    }

    setApplying(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load error'));
        el.src = imageSrc;
      });

      // Step 1: Render rotated + flipped + tone-adjusted image into normalized intermediate canvas
      const effW = effectiveNatural.w;
      const effH = effectiveNatural.h;
      const transCanvas = document.createElement('canvas');
      transCanvas.width = effW;
      transCanvas.height = effH;
      const tCtx = transCanvas.getContext('2d');
      if (!tCtx) {
        onApply(imageSrc, {
          avatarShape: mode === 'profile' ? avatarShape : undefined,
          coverFitMode: mode === 'cover' ? coverFitMode : undefined,
          coverAspectPreset: mode === 'cover' ? coverPreset : undefined,
        });
        return;
      }

      tCtx.save();
      tCtx.translate(effW / 2, effH / 2);
      if (flipX) {
        tCtx.scale(-1, 1);
      }
      if (rotationDeg !== 0) {
        tCtx.rotate((rotationDeg * Math.PI) / 180);
      }
      tCtx.filter = `brightness(${brightnessBoost}) contrast(${contrastBoost})`;
      tCtx.drawImage(img, -naturalSize.w / 2, -naturalSize.h / 2, naturalSize.w, naturalSize.h);
      tCtx.restore();

      // Step 2: Crop or fit into final output canvas
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onApply(imageSrc, {
          avatarShape: mode === 'profile' ? avatarShape : undefined,
          coverFitMode: mode === 'cover' ? coverFitMode : undefined,
          coverAspectPreset: mode === 'cover' ? coverPreset : undefined,
        });
        return;
      }

      let outW = cfg.outputMaxW;
      let outH = Math.round(outW / effectiveAspect);
      if (outH > cfg.outputMaxH && cfg.aspect === null) {
        outH = cfg.outputMaxH;
        outW = Math.round(outH * effectiveAspect);
      }

      if (mode === 'cover' && coverFitMode === 'contain_border') {
        const ratio = effW / effH;
        outW = Math.min(1120, Math.max(720, effW));
        outH = Math.round(outW / ratio);
        canvas.width = outW;
        canvas.height = outH;
        ctx.drawImage(transCanvas, 0, 0, outW, outH);
      } else {
        canvas.width = Math.max(120, outW);
        canvas.height = Math.max(120, outH);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const renderedEffW = effW * totalScale;
        const renderedEffH = effH * totalScale;
        const leftInBox = boxDimensions.w / 2 - renderedEffW / 2 + offset.x;
        const topInBox = boxDimensions.h / 2 - renderedEffH / 2 + offset.y;

        const srcX = Math.max(0, (0 - leftInBox) / totalScale);
        const srcY = Math.max(0, (0 - topInBox) / totalScale);
        const srcW = Math.min(effW - srcX, boxDimensions.w / totalScale);
        const srcH = Math.min(effH - srcY, boxDimensions.h / totalScale);

        ctx.drawImage(
          transCanvas,
          srcX,
          srcY,
          Math.max(1, srcW),
          Math.max(1, srcH),
          0,
          0,
          canvas.width,
          canvas.height
        );
      }

      let quality = 0.84;
      let resultUrl = canvas.toDataURL('image/jpeg', quality);
      while (resultUrl.length > 180_000 && quality > 0.5) {
        quality -= 0.1;
        resultUrl = canvas.toDataURL('image/jpeg', quality);
      }

      onApply(resultUrl, {
        avatarShape: mode === 'profile' ? avatarShape : undefined,
        coverFitMode: mode === 'cover' ? coverFitMode : undefined,
        coverAspectPreset: mode === 'cover' ? coverPreset : undefined,
      });
    } catch {
      onApply(imageSrc, {
        avatarShape: mode === 'profile' ? avatarShape : undefined,
        coverFitMode: mode === 'cover' ? coverFitMode : undefined,
        coverAspectPreset: mode === 'cover' ? coverPreset : undefined,
      });
    } finally {
      setApplying(false);
    }
  };

  const renderedWidth = naturalSize ? naturalSize.w * totalScale : boxDimensions.w;
  const renderedHeight = naturalSize ? naturalSize.h * totalScale : boxDimensions.h;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-2xl border border-[#E5E3DC] max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="crop-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#181A1B]"
            >
              {title || (businessName ? `${businessName} · ${cfg.label}` : cfg.label)}
            </h3>
            <p className="text-xs sm:text-sm text-[#5E6266] mt-0.5">{cfg.helper}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close photo editor"
            className="p-2 rounded-lg text-[#5E6266] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Cover Preset & Auto-Border Controls */}
        {mode === 'cover' && (
          <div className="space-y-2.5 bg-[#FAF9F6] border border-[#ECEAE3] rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(COVER_PRESET_MAP) as CoverAspectPreset[]).map((key) => {
                const p = COVER_PRESET_MAP[key];
                const active = coverPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setCoverPreset(key);
                      setZoom(1);
                      setOffset({ x: 0, y: 0 });
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                        : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                    }`}
                  >
                    {p.label} ({p.badge})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#ECEAE3]">
              <button
                type="button"
                onClick={() => {
                  const next = coverFitMode === 'contain_border' ? 'cover' : 'contain_border';
                  setCoverFitMode(next);
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                  coverFitMode === 'contain_border'
                    ? 'bg-[#181A1B] text-white border-[#181A1B]'
                    : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                }`}
              >
                <Maximize2 size={13} />
                <span>
                  {coverFitMode === 'contain_border'
                    ? 'Auto-Borders ON (Whole image fits)'
                    : 'Turn On Auto-Borders (Fit whole image)'}
                </span>
              </button>
              <span className="text-[11px] text-[#5E6266]">
                Great for tall logos, flyers, or imported social banners.
              </span>
            </div>
          </div>
        )}

        {/* Work Mode Aspect Options (Unconstrained by default) */}
        {mode === 'work' && (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF9F6] border border-[#ECEAE3] rounded-xl p-2.5">
            <span className="text-xs font-semibold text-[#5E6266] px-1">Aspect ratio:</span>
            {(['free', '4:3', '1:1', '16:9'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => {
                  setWorkRatio(ratio);
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  workRatio === ratio
                    ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                    : 'bg-white text-[#181A1B] border-[#D4D0C5]'
                }`}
              >
                {ratio === 'free' ? 'Original / Free' : ratio}
              </button>
            ))}
          </div>
        )}

        {/* Interactive Preview Frame */}
        <div className="bg-[#FAF9F6] rounded-xl border border-[#ECEAE3] p-4 flex flex-col items-center justify-center gap-3">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              width: `${boxDimensions.w}px`,
              height: `${boxDimensions.h}px`,
              touchAction: 'none',
            }}
            className="relative overflow-hidden bg-[#181A1B] border-2 border-[#1B5E3F] shadow-inner select-none cursor-grab active:cursor-grabbing rounded-lg"
          >
            {/* Ambient blurred backdrop when cover Auto-Borders is active */}
            {mode === 'cover' && coverFitMode === 'contain_border' && (
              <img
                src={imageSrc}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                  transform: `scaleX(${flipX ? -1 : 1}) rotate(${rotationDeg}deg) scale(1.12)`,
                }}
                className="absolute inset-0 w-full h-full object-cover blur-xl opacity-55 pointer-events-none"
              />
            )}

            <img
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              style={{
                width: `${renderedWidth}px`,
                height: `${renderedHeight}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scaleX(${flipX ? -1 : 1}) rotate(${rotationDeg}deg)`,
                filter: `brightness(${brightnessBoost}) contrast(${contrastBoost})`,
              }}
              className="pointer-events-none select-none"
            />

            {/* Vector Profile Shape Preview Overlay */}
            {mode === 'profile' && <AvatarShapeCutoutOverlay shape={avatarShape} />}

            {/* Subtle rule-of-thirds grid */}
            {mode !== 'profile' && !(mode === 'cover' && coverFitMode === 'contain_border') && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
              >
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="border border-white/15" />
                ))}
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/65 text-white text-[11px] font-medium inline-flex items-center gap-1">
              <Move size={11} />
              <span>
                {mode === 'cover' && coverFitMode === 'contain_border'
                  ? 'Full image fitted'
                  : 'Drag to move'}
              </span>
            </div>
          </div>

          {/* Avatar Shape Picker in Profile Mode */}
          {mode === 'profile' && (
            <div className="w-full space-y-1.5 pt-1">
              <p className="text-xs font-semibold text-[#181A1B] text-center">
                Choose Profile Photo / Logo Shape
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {AVATAR_SHAPE_OPTIONS.map((opt) => {
                  const active = avatarShape === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvatarShape(opt.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-[#1B5E3F] text-white border-[#1B5E3F]'
                          : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#181A1B]'
                      }`}
                    >
                      <AvatarShapePreviewIcon shape={opt.id} active={active} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Flip, Rotate, Auto-Adjust & Reset Controls (Available for ALL Image Types) */}
          <div className="w-full max-w-lg flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFlipX((prev) => !prev)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                flipX
                  ? 'bg-[#181A1B] text-white border-[#181A1B]'
                  : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#1B5E3F]'
              }`}
            >
              <FlipHorizontal2 size={14} />
              <span>Flip L↔R</span>
            </button>

            <button
              type="button"
              onClick={() => rotateBy(-90)}
              className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Rotate -90°</span>
            </button>

            <button
              type="button"
              onClick={() => rotateBy(90)}
              className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCw size={13} />
              <span>Rotate +90°</span>
            </button>

            <button
              type="button"
              onClick={handleAutoAdjust}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                autoAdjusted
                  ? 'bg-[#EEF5F0] text-[#1B5E3F] border-[#1B5E3F]'
                  : 'bg-white text-[#181A1B] border-[#D4D0C5] hover:border-[#1B5E3F]'
              }`}
            >
              <Sparkles size={13} />
              <span>{autoAdjusted ? 'Auto-Adjusted' : 'Auto-Adjust'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="min-h-[36px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-xs font-medium text-[#5E6266] hover:text-[#181A1B] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          </div>

          {/* Zoom Controls */}
          {!(mode === 'cover' && coverFitMode === 'contain_border') && (
            <div className="w-full max-w-md flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="p-2 rounded-lg border border-[#D4D0C5] bg-white text-[#181A1B] cursor-pointer"
              >
                <ZoomOut size={16} />
              </button>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                aria-label="Zoom level"
                className="flex-1 accent-[#1B5E3F] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="p-2 rounded-lg border border-[#D4D0C5] bg-white text-[#181A1B] cursor-pointer"
              >
                <ZoomIn size={16} />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] bg-white text-sm font-medium text-[#181A1B] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={handleApply}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Check size={16} />
            <span>{applying ? 'Applying...' : 'Apply & Use Visual'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
