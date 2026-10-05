export const canPickPhoto = true;
/** Opens the camera on phones, or a file picker on desktop. The image stays on the device (object URL). */
export function pickPhoto(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.setAttribute('capture', 'environment');
    input.onchange = () => { const f = input.files?.[0]; resolve(f ? URL.createObjectURL(f) : null); };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
