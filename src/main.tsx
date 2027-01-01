import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Mobile web anti-zoom, anti-callout, anti-overscroll lock (iOS Safari / WeChat / Chrome)
function installMobileViewportGuards(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const isEditable = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
  };

  const isInsideScrollable = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      target.closest('.bottom-drawer, .drawer-card, .build-scroll, .chronicle-list, .romance-theater')
    );
  };

  // Block iOS Safari pinch-to-zoom gestures completely
  const preventGesture = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });

  // Block multi-touch pinch zoom & accidental page drag outside scrollable drawers
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
        return;
      }
      if (!isInsideScrollable(e.target) && !isEditable(e.target)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Block iOS double-tap-to-zoom on game canvas & rapid button presses
  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      if (isEditable(e.target)) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320 && !isInsideScrollable(e.target)) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );

  // Block desktop/mobile double-click zoom and long-press context menu
  document.addEventListener('dblclick', (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
  document.addEventListener('contextmenu', (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });
}

installMobileViewportGuards();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
