import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';
import { MAX_BACKUP_BYTES } from '../../lib/backup';

/** Copy the chosen backup into app cache so both iOS and Android can read it. */
export async function pickTextFile(): Promise<string | null> {
  const result = await getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  if ((asset.size ?? file.size) > MAX_BACKUP_BYTES) throw new Error('Choose a PlantDex backup smaller than 2 MB.');
  return file.text();
}
