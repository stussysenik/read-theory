import type { DocumentPickerAsset } from 'expo-document-picker';

/** Web: the picker hands us a real File object, so read it directly. */
export async function readText(asset: DocumentPickerAsset): Promise<string> {
  if (asset.file) return asset.file.text();
  const response = await fetch(asset.uri);
  return response.text();
}

export async function readBytes(asset: DocumentPickerAsset): Promise<Uint8Array> {
  if (asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  const response = await fetch(asset.uri);
  return new Uint8Array(await response.arrayBuffer());
}
