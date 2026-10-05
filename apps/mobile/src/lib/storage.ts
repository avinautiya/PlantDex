import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Small key-value store for offline saves. Uses localStorage on web and AsyncStorage on native.
 * AsyncStorage is a native module: until the dev client is rebuilt with it, calls fail and we fall back to memory
 * (the game still plays, it just will not survive a restart).
 */
const memory = new Map<string, string>();

export async function loadText(key: string): Promise<string | null> {
  try { return await AsyncStorage.getItem(key); } catch { return memory.get(key) ?? null; }
}
export async function saveText(key: string, value: string): Promise<void> {
  memory.set(key, value);
  try { await AsyncStorage.setItem(key, value); } catch { /* memory only */ }
}
