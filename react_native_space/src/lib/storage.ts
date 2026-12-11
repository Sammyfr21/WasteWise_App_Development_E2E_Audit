import { supabase } from './supabase';

/** Upload an image selected by Expo ImagePicker and fail loudly on any error. */
export async function uploadImageFromUri(bucket: string, path: string, uri: string): Promise<string> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Could not read the selected image (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new Error('The selected image is empty. Please choose another image.');
  }

  const uriExtension = uri.split('?')[0]?.split('.').pop()?.toLowerCase();
  const contentType = blob.type || (uriExtension === 'png' ? 'image/png' : 'image/jpeg');
  if (!['image/jpeg', 'image/png'].includes(contentType)) {
    throw new Error('Please select a JPEG or PNG image.');
  }

  const { error } = await supabase.storage.from(bucket).upload(path, blob, {
    contentType,
    upsert: false,
  });
  if (error) throw error;
  return path;
}
