/** Cache tags for storefront data; admin mutations expire them with updateTag(). */
export const tags = {
  /** Listings, navigation and search. */
  catalog: 'catalog',
  product: (id: string) => `product:${id}`,
  category: (id: string) => `category:${id}`,
  sizeChart: (id: string) => `size-chart:${id}`,
  banners: 'banners',
  /** The footer page list and sitemap. */
  pages: 'pages',
  page: (slug: string) => `page:${slug}`,
};
