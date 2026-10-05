/** Web: pick a text file and read it. The file never leaves the device. */
export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.onchange = async () => { const f = input.files?.[0]; resolve(f && f.size < 2_000_000 ? await f.text() : null); };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
