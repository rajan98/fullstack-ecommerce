# Product CSV format

Used by **Admin → Products → Import / export** (`/admin/products/import`). One row per variant; product columns repeat on every row of the same product and must be identical.

| Column | Meaning | Notes |
|--------|---------|-------|
| `handle` | Product slug; rows with the same handle are one product | Lowercase letters, numbers, hyphens |
| `name` | Product name | Required |
| `category` | Category **slug** | Must exist |
| `product_type` | `apparel`, `footwear`, `accessories` (keys of `catalog.productTypes`) | Can't change on an existing product |
| `gender` | `men`, `women`, `kids`, `unisex` or blank | |
| `brand` | Brand name | Blank clears it |
| `status` | `draft`, `active`, `archived` | Blank keeps it (new products: `draft`) |
| `tags` | Comma separated | |
| `hsn_code` | 4–8 digits | Blank uses the tax class HSN |
| `tax_class` | Key of `tax.gst.classes` | Blank uses the product type's |
| `sku` | Variant SKU, unique in the store | Matches existing variants |
| `color`, `size` | Option values | Can't change on an existing SKU |
| `price` | Selling price in rupees, e.g. `499` or `499.50` | Required |
| `mrp` | MRP in rupees | Blank = none; not below `price` |
| `stock` | Units on hand (the new total, not a change) | Change it only to correct stock |
| `exported_stock` | Stock when exported | **Don't edit.** Leave blank for new variants |
| `weight_grams` | Shipping weight | Blank = default parcel weight |

## Behaviour

- **Keep every column.** A file with a column missing is refused, so nothing is cleared by accident.
- **Nothing is deleted.** Products and variants not in the file stay as they are.
- **Preview first.** Each changed row is listed (old → new). Any error blocks the whole file; the import runs in one transaction.
- **Stock** changes only when you edit `stock` (compared with `exported_stock`). If the stock moved since the export (e.g. a sale), that row is refused: export again. Changes are recorded as `adjustment` movements (new variants: `initial`). Negative values need backorders.
- Restocked variants send back-in-stock emails (when that feature is on).
- Cells starting with `=`, `+`, `-` or `@` are exported with a leading `'` (spreadsheet formula safety); the import removes it.
- Up to 2,000 rows and 2 MB per file. Descriptions, attributes and images aren't in the CSV (edit them in the product form); new products get empty ones.
