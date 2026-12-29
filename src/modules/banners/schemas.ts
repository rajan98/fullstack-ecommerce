import { z } from 'zod';
import { checkDayOrder, dayFieldSchema } from '@/lib/schedule';
import { uuidSchema } from '@/lib/validation';

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);

/** A page on this site ("/sale") or a full https link. */
const linkSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^$|^\/(?![/\\])|^https:\/\//, 'Start with / or https://');

const bannerFields = z.object({
  title: text(100).min(1, 'Enter a title'),
  subtitle: text(200),
  imageKey: z.string().regex(/^banners\/[0-9a-f-]+\/[0-9a-f-]+\.webp$/, 'Add an image'),
  ctaLabel: text(40),
  ctaHref: linkSchema,
  isActive: z.boolean(),
  startsOn: dayFieldSchema,
  endsOn: dayFieldSchema,
});

function checkBanner(banner: z.output<typeof bannerFields>, ctx: z.RefinementCtx) {
  checkDayOrder(banner, ctx);
  if (Boolean(banner.ctaLabel) !== Boolean(banner.ctaHref)) {
    ctx.addIssue({
      code: 'custom',
      path: [banner.ctaLabel ? 'ctaHref' : 'ctaLabel'],
      message: 'Fill in both the button text and link, or neither',
    });
  }
}

export const bannerSchema = bannerFields.superRefine(checkBanner);
export const bannerUpdateSchema = bannerFields.extend({ id: uuidSchema }).superRefine(checkBanner);

export type BannerFormValues = z.input<typeof bannerSchema>;
export type BannerData = z.output<typeof bannerSchema>;

export const bannerIdSchema = z.object({ id: uuidSchema });
export const bannerOrderSchema = z.object({ ids: z.array(uuidSchema).min(1).max(100) });
export const bannerUploadSchema = z
  .instanceof(FormData)
  .transform((data) => data.get('file'))
  .pipe(z.instanceof(File, { error: 'Choose an image' }));
