/** Storage keys for uploaded files; random names so URLs can be cached forever. */

const key = (folder: string, id: string, extension: string) =>
  `${folder}/${id}/${crypto.randomUUID()}.${extension}`;

/** Product photo. */
export const productImageKey = (productId: string, extension = 'webp') =>
  key('products', productId, extension);

/** Category tile. */
export const categoryImageKey = (categoryId: string, extension = 'webp') =>
  key('categories', categoryId, extension);

/** Home page banner. */
export const bannerImageKey = (bannerId: string, extension = 'webp') =>
  key('banners', bannerId, extension);

/** Size chart illustration. */
export const sizeChartImageKey = (chartId: string, extension = 'webp') =>
  key('size-charts', chartId, extension);

/** Customer photo for a return (store privately). */
export const returnImageKey = (returnId: string, extension = 'webp') =>
  key('returns', returnId, extension);
