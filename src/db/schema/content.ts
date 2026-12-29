/** Home banners and CMS pages (specs §7.2). */
import { boolean, index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { id, timestamps } from '../columns';

export const banners = pgTable(
  'banners',
  {
    id: id(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    imageKey: text('image_key').notNull(),
    ctaLabel: text('cta_label').notNull().default(''),
    ctaHref: text('cta_href').notNull().default(''),
    position: integer('position').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    /** Exclusive: the start of the day after the last day shown. */
    endsAt: timestamp('ends_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('banners_position_idx').on(t.position)],
).enableRLS();

export const pages = pgTable('pages', {
  id: id(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  /** Markdown. */
  body: text('body').notNull(),
  isPublished: boolean('is_published').notNull().default(false),
  showInFooter: boolean('show_in_footer').notNull().default(false),
  seoTitle: text('seo_title').notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
  ...timestamps,
}).enableRLS();
