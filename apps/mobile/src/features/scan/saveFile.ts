import { Share } from 'react-native';

/** Native: hands the text to the system share sheet (save to Files, email, etc.). */
export async function saveText(name: string, text: string, _mime?: string): Promise<void> {
  await Share.share({ title: name, message: text });
}
