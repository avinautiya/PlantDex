import { Platform } from 'react-native';

/**
 * Web-only page polish for every browser, phones included:
 * - the page is exactly as tall as what you can see (dvh follows Chrome/Safari's address bar), with nothing scrolling behind the game
 * - content keeps clear of notches and the home bar (safe-area insets)
 * - no double-tap zoom, no pull-to-refresh, no text selection or blue tap flash while playing (inputs still select)
 * - crisp pixel art and a visible keyboard focus ring
 */
export function injectWebStyle() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('plantdex-web-style')) return;
  const el = document.createElement('style');
  el.id = 'plantdex-web-style';
  el.textContent = `
    html, body { height: 100%; height: 100dvh; margin: 0; }
    #root { height: 100%; height: 100dvh; box-sizing: border-box; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
    body { background: #1F3A2B; overflow: hidden; overscroll-behavior: none; touch-action: manipulation; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; }
    body, #root * { -webkit-user-select: none; user-select: none; }
    input, textarea { -webkit-user-select: text; user-select: text; }
    img, canvas { image-rendering: pixelated; }
    ::selection { background: #F5B83D; color: #2E2A3B; }
    :focus-visible { outline: 3px solid #F5B83D; outline-offset: 2px; }
  `;
  document.head.appendChild(el);
}
