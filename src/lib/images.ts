/** Validate and convert image uploads to WebP. Usage: const image = await processImageUpload(file) */
import 'server-only';
import sharp from 'sharp';
import { ValidationError } from '@/core/errors';
import { MAX_IMAGE_BYTES } from './validation';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const ALLOWED_FORMATS = ['jpeg', 'png', 'webp', 'heif']; // sharp reports AVIF as heif
const MAX_DIMENSION = 2000;

/** Check type, size and content, then re-encode (strips EXIF) to WebP, max 2000px. */
export async function processImageUpload(file: File) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new ValidationError('Upload a JPEG, PNG, WebP or AVIF image');
  }
  if (file.size > MAX_IMAGE_BYTES) throw new ValidationError('Images must be 5 MB or smaller');

  const input = Buffer.from(await file.arrayBuffer());
  try {
    // The MIME type comes from the browser, so also check the actual bytes.
    const { format } = await sharp(input).metadata();
    if (!format || !ALLOWED_FORMATS.includes(format)) throw new Error('unsupported format');

    const { data, info } = await sharp(input)
      .rotate() // apply EXIF orientation before metadata is dropped
      .resize({
        width: MAX_DIMENSION,
        height: MAX_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });

    return {
      body: data,
      contentType: 'image/webp',
      extension: 'webp',
      width: info.width,
      height: info.height,
    };
  } catch {
    throw new ValidationError('The file is not a valid image');
  }
}
