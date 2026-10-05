/**
 * Photo attach. Native capture needs expo-image-picker (a native module, so it lands with the next dev-client build).
 * Until then native can still log without a photo.
 */
export const canPickPhoto = false;
export async function pickPhoto(): Promise<string | null> { return null; }
