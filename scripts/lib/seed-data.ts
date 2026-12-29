/** Demo fashion catalog used by `pnpm db:seed`. Prices are in paise (GST-inclusive). */

/** `productType` is the default for new products in the category and its subcategories. */
export const categoryTree = [
  { name: 'Men', slug: 'men', productType: 'apparel', children: ['T-Shirts', 'Shirts', 'Jeans'] },
  {
    name: 'Women',
    slug: 'women',
    productType: 'apparel',
    children: ['Kurtas', 'Tops', 'Dresses'],
  },
  { name: 'Kids', slug: 'kids', productType: 'apparel', children: ['T-Shirts'] },
  {
    name: 'Footwear',
    slug: 'footwear',
    productType: 'footwear',
    children: ['Sneakers', 'Formal Shoes', 'Sandals'],
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    productType: 'accessories',
    children: ['Bags', 'Belts'],
  },
];

export const sizeChartData = [
  {
    name: 'Men tops (inches)',
    productType: 'apparel',
    unit: 'in' as const,
    columns: ['Size', 'Chest', 'Length', 'Shoulder'],
    rows: [
      ['S', '38', '27', '17'],
      ['M', '40', '28', '18'],
      ['L', '42', '29', '18.5'],
      ['XL', '44', '30', '19'],
      ['XXL', '46', '31', '20'],
    ],
  },
  {
    name: 'Women tops (inches)',
    productType: 'apparel',
    unit: 'in' as const,
    columns: ['Size', 'Bust', 'Waist', 'Hip'],
    rows: [
      ['S', '34', '28', '37'],
      ['M', '36', '30', '39'],
      ['L', '38', '32', '41'],
      ['XL', '40', '34', '43'],
      ['XXL', '42', '36', '45'],
    ],
  },
  {
    name: 'Jeans (waist)',
    productType: 'apparel',
    unit: 'in' as const,
    columns: ['Size', 'Waist', 'Inseam'],
    rows: [
      ['S', '30', '31'],
      ['M', '32', '31'],
      ['L', '34', '32'],
      ['XL', '36', '32'],
      ['XXL', '38', '32'],
    ],
  },
  {
    name: 'Footwear',
    productType: 'footwear',
    unit: 'cm' as const,
    columns: ['UK', 'India', 'EU', 'Foot length'],
    rows: [
      ['UK 6', '6', '40', '24.6'],
      ['UK 7', '7', '41', '25.4'],
      ['UK 8', '8', '42', '26.2'],
      ['UK 9', '9', '43', '27.1'],
      ['UK 10', '10', '44', '27.9'],
    ],
  },
];

export type SeedProduct = {
  name: string;
  category: string; // child category slug
  type: 'apparel' | 'footwear' | 'accessories';
  gender: 'men' | 'women' | 'kids' | 'unisex';
  colors: string[]; // keys of config.catalog.colorSwatches
  price: number;
  mrp: number;
  hsn: string;
  sizeChart?: string;
  attributes: Record<string, string>;
};

const tops = 'Men tops (inches)';
const women = 'Women tops (inches)';
const jeans = 'Jeans (waist)';
const shoes = 'Footwear';

const apparel = (material: string, fit: string) => ({ material, fit, care: 'Machine wash cold' });
const footwear = (upperMaterial: string, closure: string) => ({
  upperMaterial,
  closure,
  care: 'Wipe with a dry cloth',
});
const accessory = (material: string) => ({ material, care: 'Spot clean only' });

// prettier-ignore
export const seedProducts: SeedProduct[] = [
  { name: 'Classic Crew Neck Tee', category: 'men-t-shirts', type: 'apparel', gender: 'men', colors: ['Navy', 'White', 'Black'], price: 49900, mrp: 99900, hsn: '6109', sizeChart: tops, attributes: apparel('100% cotton', 'Regular') },
  { name: 'Pique Polo T-Shirt', category: 'men-t-shirts', type: 'apparel', gender: 'men', colors: ['Olive', 'Navy'], price: 79900, mrp: 129900, hsn: '6105', sizeChart: tops, attributes: apparel('Cotton pique', 'Regular') },
  { name: 'Graphic Print Tee', category: 'men-t-shirts', type: 'apparel', gender: 'men', colors: ['Black', 'Grey'], price: 59900, mrp: 99900, hsn: '6109', sizeChart: tops, attributes: apparel('Cotton jersey', 'Relaxed') },
  { name: 'Fleece Hooded Sweatshirt', category: 'men-t-shirts', type: 'apparel', gender: 'men', colors: ['Grey', 'Black'], price: 139900, mrp: 229900, hsn: '6110', sizeChart: tops, attributes: apparel('Cotton-blend fleece', 'Relaxed') },
  { name: 'Oxford Cotton Shirt', category: 'men-shirts', type: 'apparel', gender: 'men', colors: ['Blue', 'White'], price: 119900, mrp: 199900, hsn: '6205', sizeChart: tops, attributes: apparel('Oxford cotton', 'Slim') },
  { name: 'Linen Casual Shirt', category: 'men-shirts', type: 'apparel', gender: 'men', colors: ['Beige', 'Olive'], price: 149900, mrp: 249900, hsn: '6205', sizeChart: tops, attributes: apparel('Pure linen', 'Regular') },
  { name: 'Checked Flannel Shirt', category: 'men-shirts', type: 'apparel', gender: 'men', colors: ['Maroon', 'Navy'], price: 99900, mrp: 179900, hsn: '6205', sizeChart: tops, attributes: apparel('Brushed cotton', 'Regular') },
  { name: 'Slim Fit Jeans', category: 'men-jeans', type: 'apparel', gender: 'men', colors: ['Blue', 'Black'], price: 159900, mrp: 269900, hsn: '6203', sizeChart: jeans, attributes: apparel('Stretch denim', 'Slim') },
  { name: 'Relaxed Straight Jeans', category: 'men-jeans', type: 'apparel', gender: 'men', colors: ['Blue', 'Grey'], price: 179900, mrp: 299900, hsn: '6203', sizeChart: jeans, attributes: apparel('Rigid denim', 'Relaxed') },
  { name: 'Cotton Straight Kurta', category: 'women-kurtas', type: 'apparel', gender: 'women', colors: ['Maroon', 'Navy'], price: 89900, mrp: 149900, hsn: '6204', sizeChart: women, attributes: apparel('Cotton', 'Straight') },
  { name: 'Printed A-Line Kurta', category: 'women-kurtas', type: 'apparel', gender: 'women', colors: ['Blue', 'Red'], price: 109900, mrp: 189900, hsn: '6204', sizeChart: women, attributes: apparel('Rayon', 'A-line') },
  { name: 'Festive Embroidered Kurta', category: 'women-kurtas', type: 'apparel', gender: 'women', colors: ['Red', 'Maroon'], price: 299900, mrp: 499900, hsn: '6204', sizeChart: women, attributes: apparel('Silk blend', 'Straight') },
  { name: 'Ribbed Knit Top', category: 'women-tops', type: 'apparel', gender: 'women', colors: ['White', 'Black', 'Beige'], price: 59900, mrp: 99900, hsn: '6106', sizeChart: women, attributes: apparel('Ribbed cotton', 'Fitted') },
  { name: 'Chiffon Blouse', category: 'women-tops', type: 'apparel', gender: 'women', colors: ['White', 'Red'], price: 89900, mrp: 159900, hsn: '6206', sizeChart: women, attributes: apparel('Chiffon', 'Regular') },
  { name: 'Floral Midi Dress', category: 'women-dresses', type: 'apparel', gender: 'women', colors: ['Blue', 'Red'], price: 169900, mrp: 299900, hsn: '6204', sizeChart: women, attributes: apparel('Viscose', 'Flared') },
  { name: 'Satin Evening Dress', category: 'women-dresses', type: 'apparel', gender: 'women', colors: ['Black', 'Maroon'], price: 349900, mrp: 549900, hsn: '6204', sizeChart: women, attributes: apparel('Satin', 'Fitted') },
  { name: 'Kids Dino Tee', category: 'kids-t-shirts', type: 'apparel', gender: 'kids', colors: ['Blue', 'Olive'], price: 34900, mrp: 59900, hsn: '6109', attributes: apparel('Organic cotton', 'Regular') },
  { name: 'Kids Striped Tee', category: 'kids-t-shirts', type: 'apparel', gender: 'kids', colors: ['Red', 'Navy'], price: 39900, mrp: 69900, hsn: '6109', attributes: apparel('Cotton', 'Regular') },
  { name: 'Kids Everyday Tee', category: 'kids-t-shirts', type: 'apparel', gender: 'kids', colors: ['White', 'Grey'], price: 44900, mrp: 79900, hsn: '6109', attributes: apparel('Cotton', 'Relaxed') },
  { name: 'Court Sneakers', category: 'footwear-sneakers', type: 'footwear', gender: 'unisex', colors: ['White', 'Black'], price: 199900, mrp: 349900, hsn: '6404', sizeChart: shoes, attributes: footwear('Vegan leather', 'Lace-up') },
  { name: 'Running Shoes', category: 'footwear-sneakers', type: 'footwear', gender: 'men', colors: ['Grey', 'Blue'], price: 249900, mrp: 399900, hsn: '6404', sizeChart: shoes, attributes: footwear('Knit mesh', 'Lace-up') },
  { name: 'Canvas Slip-Ons', category: 'footwear-sneakers', type: 'footwear', gender: 'unisex', colors: ['Navy', 'Beige'], price: 99900, mrp: 169900, hsn: '6404', sizeChart: shoes, attributes: footwear('Canvas', 'Slip-on') },
  { name: 'Leather Oxford Shoes', category: 'footwear-formal-shoes', type: 'footwear', gender: 'men', colors: ['Brown', 'Black'], price: 349900, mrp: 499900, hsn: '6403', sizeChart: shoes, attributes: footwear('Genuine leather', 'Lace-up') },
  { name: 'Derby Shoes', category: 'footwear-formal-shoes', type: 'footwear', gender: 'men', colors: ['Black'], price: 279900, mrp: 399900, hsn: '6403', sizeChart: shoes, attributes: footwear('Genuine leather', 'Lace-up') },
  { name: 'Leather Sandals', category: 'footwear-sandals', type: 'footwear', gender: 'men', colors: ['Brown'], price: 129900, mrp: 199900, hsn: '6403', sizeChart: shoes, attributes: footwear('Leather', 'Buckle') },
  { name: 'Comfort Flip-Flops', category: 'footwear-sandals', type: 'footwear', gender: 'unisex', colors: ['Black', 'Navy'], price: 39900, mrp: 69900, hsn: '6402', sizeChart: shoes, attributes: footwear('EVA', 'Slip-on') },
  { name: 'Canvas Tote Bag', category: 'accessories-bags', type: 'accessories', gender: 'unisex', colors: ['Beige', 'Black'], price: 69900, mrp: 119900, hsn: '4202', attributes: accessory('Heavy canvas') },
  { name: 'Laptop Backpack', category: 'accessories-bags', type: 'accessories', gender: 'unisex', colors: ['Grey', 'Navy'], price: 189900, mrp: 299900, hsn: '4202', attributes: accessory('Water-resistant polyester') },
  { name: 'Classic Leather Belt', category: 'accessories-belts', type: 'accessories', gender: 'men', colors: ['Brown', 'Black'], price: 69900, mrp: 129900, hsn: '4203', attributes: accessory('Genuine leather') },
  { name: 'Reversible Belt', category: 'accessories-belts', type: 'accessories', gender: 'men', colors: ['Black'], price: 89900, mrp: 149900, hsn: '4203', attributes: accessory('Genuine leather') },
];
