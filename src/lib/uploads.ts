/** Store admin image uploads (product, category, size chart and banner images). */
import 'server-only';
import { getStorage } from '@/adapters/storage';
import { processImageUpload } from './images';

/** Check, convert and store an image publicly; `keyFor` names the file. */
export async function storePublicImage(file: File, keyFor: (extension: string) => string) {
  const image = await processImageUpload(file);
  const key = keyFor(image.extension);
  await getStorage().upload({
    key,
    body: image.body,
    contentType: image.contentType,
    visibility: 'public',
    cacheControl: '31536000',
  });
  return { key, url: getStorage().getPublicUrl(key) };
}
