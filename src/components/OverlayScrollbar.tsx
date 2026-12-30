import React, { useEffect, useRef, useState } from 'react';

/**
 * Floating iOS/Instagram-style overlay scroll indicator.
 * Takes zero layout width, fades in only while scrolling/swiping,
 * and fades back out once scrolling stops.
 */
export const OverlayScrollbar: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [thumbTop, setThumbTop] = useState(0);
  const [thumbHeight, setThumbHeight] = useState(40);
  const [dragging, setDragging] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ y: number; scrollTop: number } | null>(null);

  useEffect(() => {
    const updateThumb = (show = true) => {
      const doc = document.documentElement;
      const scrollHeight = doc.scrollHeight;
      const clientHeight = window.innerHeight;
      const maxScroll = Math.max(0, scrollHeight - clientHeight);
      if (maxScroll <= 12) {
        setVisible(false);
        return;
      }

      const trackPad = 12;
      const trackBottomPad = 72; // stay comfortably above the fixed bottom bar
      const trackHeight = Math.max(60, clientHeight - trackPad - trackBottomPad);
      const ratio = clientHeight / scrollHeight;
      const height = Math.max(36, Math.min(trackHeight * 0.45, Math.round(trackHeight * ratio)));
      const scrollTop = window.scrollY || doc.scrollTop || 0;
      const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
      const top = trackPad + progress * (trackHeight - height);

      setThumbHeight(height);
      setThumbTop(top);

      if (show) {
        setVisible(true);
        if (hideTimerRef.current) {
          window.clearTimeout(hideTimerRef.current);
        }
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
        }, 900);
      }
    };

    const onScroll = () => updateThumb(true);
    const onResize = () => updateThumb(false);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!dragging) return;

    const handleMove = (clientY: number) => {
      const start = dragStartRef.current;
      if (!start) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const trackHeight = Math.max(60, window.innerHeight - 12 - 72 - thumbHeight);
      const deltaY = clientY - start.y;
      const deltaScroll = (deltaY / trackHeight) * maxScroll;
      window.scrollTo({ top: Math.max(0, Math.min(maxScroll, start.scrollTop + deltaScroll)) });
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) handleMove(e.touches[0].clientY);
    };
    const onEnd = () => {
      setDragging(false);
      dragStartRef.current = null;
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setVisible(false), 900);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onEnd);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [dragging, thumbHeight]);

  const startDrag = (clientY: number) => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    setVisible(true);
    setDragging(true);
    dragStartRef.current = { y: clientY, scrollTop: window.scrollY || 0 };
  };

  return (
    <div
      aria-hidden="true"
      onMouseDown={(e) => {
        e.preventDefault();
        startDrag(e.clientY);
      }}
      onTouchStart={(e) => {
        if (e.touches[0]) startDrag(e.touches[0].clientY);
      }}
      style={{
        transform: `translate3d(0, ${thumbTop}px, 0)`,
        height: `${thumbHeight}px`,
      }}
      className={`fixed top-0 right-1 z-50 w-1.5 rounded-full bg-[#181A1B]/35 backdrop-blur-xs transition-opacity duration-200 hover:w-2 hover:bg-[#1B5E3F]/65 ${
        visible || dragging
          ? 'opacity-100 pointer-events-auto cursor-grab active:cursor-grabbing'
          : 'opacity-0 pointer-events-none'
      }`}
    />
  );
};
