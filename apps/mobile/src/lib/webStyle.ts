import { Platform } from 'react-native';

/** Web-only page polish: full-height root, no page scroll behind the game, crisp pixels, visible keyboard focus. */
export function injectWebStyle() {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || document.getElementById('plantdex-web-style')) return;
  const el = document.createElement('style');
  el.id = 'plantdex-web-style';
  el.textContent = `
    html, body, #root { height: 100%; }
    body { background: #1F3A2B; overflow: hidden; overscroll-behavior: none; }
    img, canvas { image-rendering: pixelated; }
    ::selection { background: #F5B83D; color: #2E2A3B; }
    :focus-visible { outline: 3px solid #F5B83D; outline-offset: 2px; }
  `;
  document.head.appendChild(el);
}
