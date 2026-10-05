import type { Photo } from './photo';

export const canPickPhoto = true;
/** Photos taken (or saved) within this window count as fresh evidence. */
const FRESH_MS = 24 * 3_600_000;

/** Opens the camera on phones, or a file picker on desktop. The image stays on the device (object URL). */
export function pickPhoto(): Promise<Photo | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.onchange = () => { const f = input.files?.[0]; resolve(f ? { uri: URL.createObjectURL(f), fresh: Date.now() - f.lastModified < FRESH_MS } : null); };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
