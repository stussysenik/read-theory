import { File } from 'expo-file-system';
import type { DocumentPickerAsset } from 'expo-document-picker';

/** Native: expo-file-system's File class reads the cached copy directly. */
export async function readText(asset: DocumentPickerAsset): Promise<string> {
  const file = new File(asset.uri);
  return file.text();
}

export async function readBytes(asset: DocumentPickerAsset): Promise<Uint8Array> {
  const file = new File(asset.uri);
  return file.bytes();
}
