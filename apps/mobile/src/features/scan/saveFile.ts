import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

/** Share an actual file, allowing backup transfer from browser to phone and back. */
export async function saveText(name: string, text: string, mime = 'text/csv'): Promise<void> {
  if (!await isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, name.replace(/[^a-zA-Z0-9._-]/g, '_'));
  file.write(text);
  await shareAsync(file.uri, { mimeType: mime, UTI: mime === 'application/json' ? 'public.json' : 'public.comma-separated-values-text', dialogTitle: 'Save PlantDex file' });
}
