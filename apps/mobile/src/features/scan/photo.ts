import * as ImagePicker from 'expo-image-picker';

/** A photo plus whether it was taken just now (fresh photos are stronger evidence than old ones). */
export type Photo = { uri: string; fresh: boolean };
export const canPickPhoto = true;

/** Camera only, never the photo library, so every native photo is taken on the spot. Stays on the device. */
export async function pickPhoto(): Promise<Photo | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6, exif: false });
  if (r.canceled || !r.assets?.[0]?.uri) return null;
  return { uri: r.assets[0].uri, fresh: true };
}
