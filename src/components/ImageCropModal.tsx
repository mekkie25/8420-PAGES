import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Maximize2,
  Move,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AvatarShape, CoverAspectPreset, CoverFitMode } from '../types';
import { AVATAR_SHAPE_OPTIONS, getAvatarShapeStyle } from './PortfolioVisual';

export type ImageCropMode = 'profile' | 'cover' | 'work';

export interface ImageCropApplyMeta {
  avatarShape?: AvatarShape;
  coverFitMode?: CoverFitMode;
  coverAspectPreset?: CoverAspectPreset;
}

interface ImageCropModalProps {
  imageSrc: string;
  mode: ImageCropMode;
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
  directory: { label: 'Wide Directory', badge: '16:5', aspect: 16 / 5 },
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
      helper: 'Drag to centre your logo or face and choose any frame shape below.',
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
        'Pick Facebook, Social 16:9, or Original ratio. Turn on Auto-Borders to fit the whole image without cutting anything off.',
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
    label: workAspect ? `Work Artwork (${workPreset})` : 'Work Artwork (Any Size / Original)',
    aspect: workAspect,
    previewMaxW: 480,
    previewMaxH: 340,
    outputMaxW: 960,
    outputMaxH: 960,
    helper: 'Any image ratio is accepted! Crop freely, keep the original size, or click Auto-Adjust.',
  };
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  mode,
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

  const effectiveAspect = useMemo(() => {
    if (cfg.aspect !== null) return cfg.aspect;
    if (naturalSize && naturalSize.w > 0 && naturalSize.h > 0) {
      return Math.max(0.45, Math.min(3.5, naturalSize.w / naturalSize.h));
    }
    return 4 / 3;
  }, [cfg.aspect, naturalSize]);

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
    if (!naturalSize) return 1;
    const scaleX = boxDimensions.w / naturalSize.w;
    const scaleY = boxDimensions.h / naturalSize.h;
    if (mode === 'cover' && coverFitMode === 'contain_border') {
      return Math.min(scaleX, scaleY);
    }
    return Math.max(scaleX, scaleY);
  }, [naturalSize, boxDimensions, mode, coverFitMode]);

  const totalScale = baseDisplayScale * zoom;

  const clampOffset = (nextX: number, nextY: number, scale = totalScale) => {
    if (!naturalSize) return { x: 0, y: 0 };
    const renderedW = naturalSize.w * scale;
    const renderedH = naturalSize.h * scale;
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
  }, [zoom, baseDisplayScale, boxDimensions.w, boxDimensions.h]);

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

  const handleAutoAdjust = () => {
    setAutoAdjusted(true);
    setBrightnessBoost(1.06);
    setContrastBoost(1.08);
    setOffset({ x: 0, y: 0 });
    if (mode === 'cover') {
      if (naturalSize && naturalSize.w / Math.max(1, naturalSize.h) < 1.9) {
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
    if (mode === 'cover') {
      setCoverFitMode('cover');
    }
  };

  const handleApply = async () => {
    if (!naturalSize) {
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

      // Compute final canvas size
      let outW = cfg.outputMaxW;
      let outH = Math.round(outW / effectiveAspect);
      if (outH > cfg.outputMaxH && cfg.aspect === null) {
        outH = cfg.outputMaxH;
        outW = Math.round(outH * effectiveAspect);
      }

      // If cover auto-border mode or free work mode with zoom === 1 and no crop distortion needed:
      if (mode === 'cover' && coverFitMode === 'contain_border') {
        const ratio = naturalSize.w / naturalSize.h;
        outW = Math.min(1120, Math.max(720, naturalSize.w));
        outH = Math.round(outW / ratio);
        canvas.width = outW;
        canvas.height = outH;
        ctx.filter = `brightness(${brightnessBoost}) contrast(${contrastBoost})`;
        ctx.drawImage(img, 0, 0, outW, outH);
      } else {
        canvas.width = Math.max(120, outW);
        canvas.height = Math.max(120, outH);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const renderedW = naturalSize.w * totalScale;
        const renderedH = naturalSize.h * totalScale;
        const leftInBox = boxDimensions.w / 2 - renderedW / 2 + offset.x;
        const topInBox = boxDimensions.h / 2 - renderedH / 2 + offset.y;

        const srcX = Math.max(0, (0 - leftInBox) / totalScale);
        const srcY = Math.max(0, (0 - topInBox) / totalScale);
        const srcW = Math.min(naturalSize.w - srcX, boxDimensions.w / totalScale);
        const srcH = Math.min(naturalSize.h - srcY, boxDimensions.h / totalScale);

        ctx.filter = `brightness(${brightnessBoost}) contrast(${contrastBoost})`;
        ctx.drawImage(
          img,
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
  const frameShapeStyle =
    mode === 'profile' ? getAvatarShapeStyle(avatarShape) : undefined;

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
              {title || cfg.label}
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
                className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-55 pointer-events-none"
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
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                filter: `brightness(${brightnessBoost}) contrast(${contrastBoost})`,
              }}
              className="pointer-events-none select-none"
            />

            {/* Profile Shape Preview Overlay */}
            {mode === 'profile' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className="w-[88%] h-[88%] border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]"
                  style={frameShapeStyle}
                />
              </div>
            )}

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
                      <span
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 inline-block ${
                          active ? 'bg-white' : 'bg-[#1B5E3F]'
                        }`}
                        style={getAvatarShapeStyle(opt.id)}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Zoom & Auto-Adjust Controls */}
          <div className="w-full max-w-md flex flex-wrap items-center gap-3 pt-1">
            {!(mode === 'cover' && coverFitMode === 'contain_border') && (
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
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
