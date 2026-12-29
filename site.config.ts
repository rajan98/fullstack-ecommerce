/**
 * ★ Single source of truth for branding and store settings (specs §3).
 * Money values are integers in paise (4900 = ₹49.00). Never put secrets here — use .env (specs §4).
 */
import { defineConfig } from '@/config/schema';

export default defineConfig({
  site: {
    name: 'ShopNest',
    tagline: 'Style that fits. Delivered across India.',
    description: 'Clothing and footwear for men, women and kids, delivered across India.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    logo: { light: '/brand/logo.svg', dark: '/brand/logo-dark.svg', width: 32, height: 32 },
    favicon: '/brand/favicon.ico',
    ogImage: '/brand/og-image.png',
  },
  contact: {
    email: 'support@shopnest.example',
    phone: '+91 98765 43210',
    whatsapp: '', // empty = hidden
    address: '12 MG Road, Bengaluru, Karnataka 560001',
    supportHours: 'Mon–Sat, 10:00–19:00 IST',
  },
  // Shown in footer and invoices; required by the Consumer Protection (E-Commerce) Rules, 2020.
  legal: {
    businessName: 'ShopNest Retail Private Limited',
    registeredAddress: '12 MG Road, Bengaluru, Karnataka 560001',
    grievanceOfficer: {
      name: 'Grievance Officer',
      email: 'grievance@shopnest.example',
      phone: '+91 98765 43210',
    },
    defaultCountryOfOrigin: 'India',
  },
  social: { instagram: '', facebook: '', x: '', youtube: '' }, // empty = hidden
  theme: {
    colors: { primary: '#111827', primaryForeground: '#FFFFFF', accent: '#E11D48' },
    radius: '0.375rem',
    font: 'inter', // inter | poppins | manrope | dm-sans
    darkMode: false,
  },
  localization: {
    country: 'IN',
    currency: 'INR',
    locale: 'en-IN',
    timezone: 'Asia/Kolkata',
  },
  catalog: {
    productTypes: {
      apparel: {
        label: 'Clothing',
        taxClass: 'apparel',
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'],
        attributes: ['material', 'fit', 'pattern', 'sleeve', 'neck', 'occasion', 'care'],
      },
      footwear: {
        label: 'Footwear',
        taxClass: 'footwear',
        sizes: ['UK 5', 'UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
        attributes: ['upperMaterial', 'soleMaterial', 'closure', 'heelHeight', 'occasion', 'care'],
      },
      accessories: {
        label: 'Accessories',
        taxClass: 'accessories',
        sizes: ['Free Size'],
        attributes: ['material', 'care'],
      },
    },
    genders: ['men', 'women', 'kids', 'unisex'],
    colorSwatches: {
      Black: '#111111',
      White: '#FFFFFF',
      Navy: '#1F2A44',
      Blue: '#1E63B5',
      Red: '#C62828',
      Maroon: '#6D1A2A',
      Olive: '#556B2F',
      Beige: '#D9C7A7',
      Grey: '#9E9E9E',
      Brown: '#6B4423',
    },
  },
  commerce: {
    orderNumberPrefix: 'SN', // → SN-000123
    invoicePrefix: 'SN', // → SN/26-27/000123 (max 2 chars; GST limit is 16)
    inventory: { trackStock: true, allowBackorder: false, lowStockThreshold: 5 },
    pendingOrderTtlMinutes: 30,
    allowCustomerCancel: true,
  },
  tax: {
    mode: 'gst', // 'gst' | 'simple' | 'none'
    pricesIncludeTax: true,
    gst: {
      gstin: '', // empty = unregistered → no GST charged, "Bill of Supply"
      stateCode: '29', // Karnataka
      // EXAMPLE rates — verify with your CA before launch.
      classes: {
        apparel: {
          label: 'Apparel',
          hsn: '6109',
          slabs: [{ upToUnitValue: 250000, rate: 5 }, { rate: 18 }],
        },
        footwear: {
          label: 'Footwear',
          hsn: '6403',
          slabs: [{ upToUnitValue: 250000, rate: 5 }, { rate: 18 }],
        },
        accessories: { label: 'Accessories', hsn: '4202', slabs: [{ rate: 18 }] },
      },
      defaultClass: 'apparel',
      shippingTax: { mode: 'highest_item_rate' },
    },
    simple: { rate: 0, label: 'Tax' },
  },
  shipping: {
    countries: ['IN'],
    rates: 'flat', // 'flat' | 'provider'
    methods: [
      { id: 'standard', label: 'Standard (4–7 days)', amount: 4900, freeOver: 99900, etaDays: 7 },
      { id: 'express', label: 'Express (1–3 days)', amount: 14900, etaDays: 3 },
    ],
    pickup: { pincode: '560001', locationName: 'Primary' },
    defaultParcel: { weightGrams: 500, lengthCm: 30, breadthCm: 25, heightCm: 5 },
    pincodeCheck: true,
    shiprocket: {
      pickupLocation: 'Primary',
      courierSelection: 'recommended',
      autoCreateShipment: false,
      autoSchedulePickup: false,
    },
  },
  // Key order = display order at checkout.
  payments: {
    // Off until Razorpay keys are added to .env (RAZORPAY_*); then set enabled: true.
    razorpay: { enabled: false, label: 'Pay online (UPI, Cards, Netbanking, Wallets)' },
    cod: {
      enabled: true,
      label: 'Cash on Delivery',
      fee: 0,
      minOrderValue: 0,
      maxOrderValue: 500000,
    },
    stripe: { enabled: false, label: 'International cards' },
  },
  features: {
    guestCheckout: true,
    wishlist: true,
    reviews: true,
    coupons: true,
    newsletter: true,
    banners: true,
    cmsPages: true,
    recentlyViewed: true,
    returns: true,
    backInStock: true,
    analytics: false,
  },
  featureOptions: {
    reviews: { requirePurchase: true, autoApprove: false },
    returns: { windowDays: 7, allowExchange: true, nonReturnableTag: 'non-returnable' },
    analytics: { provider: 'plausible', id: '' },
  },
  providers: {
    storage: 'supabase', // 'supabase' | 'local' | 'gcs' | 's3'
    email: 'console', // 'resend' | 'console' | 'smtp' — console writes to .emails/ (dev)
    shipping: 'manual', // 'manual' | 'shiprocket'
  },
  auth: { methods: ['email'], requireEmailVerification: true },
  navigation: {
    header: [
      { label: 'Men', href: '/categories/men' },
      { label: 'Women', href: '/categories/women' },
      { label: 'Kids', href: '/categories/kids' },
      { label: 'Footwear', href: '/categories/footwear' },
      { label: 'New In', href: '/products?sort=newest' },
    ],
    footer: [
      { title: 'Shop', links: [{ label: 'All products', href: '/products' }] },
      {
        title: 'Help',
        links: [
          { label: 'Track order', href: '/orders/lookup' },
          { label: 'Returns & exchanges', href: '/pages/returns' },
        ],
      },
    ],
  },
  seo: { keywords: ['clothing', 'footwear', 'fashion India'] },
  notifications: { adminEmails: ['orders@shopnest.example'] },
});
