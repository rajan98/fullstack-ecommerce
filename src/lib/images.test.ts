import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { processImageUpload } from './images';
import { MAX_IMAGE_BYTES } from './validation';

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#336699' } })
    .png()
    .toBuffer();

const file = (bytes: Buffer | Uint8Array, type: string) =>
  new File([new Uint8Array(bytes)], 'upload', { type });

describe('processImageUpload', () => {
  it('re-encodes to WebP and limits the size to 2000px', async () => {
    const result = await processImageUpload(file(await png(3000, 1000), 'image/png'));
    expect(result).toMatchObject({ contentType: 'image/webp', width: 2000, height: 667 });
    expect((await sharp(result.body).metadata()).format).toBe('webp');
  });

  it.each([
    ['a disallowed type', file(Buffer.from('<svg/>'), 'image/svg+xml'), 'JPEG, PNG'],
    ['bytes that are not an image', file(Buffer.from('not a png'), 'image/png'), 'not a valid'],
    ['an oversized file', file(new Uint8Array(MAX_IMAGE_BYTES + 1), 'image/png'), '5 MB'],
  ])('rejects %s', async (_, input, message) => {
    await expect(processImageUpload(input)).rejects.toThrow(message);
  });
});
