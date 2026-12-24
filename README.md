# Zylo Kitchen — Shopify Online Store 2.0 Theme

> **Every Kitchen Deserves Better.**  
> Native Shopify Online Store 2.0 theme built for **zylokitchen.com** (India · INR ₹ · Shopify Basic).

## 1. Installation via Shopify GitHub Integration
1. Go to **Shopify Admin → Online Store → Themes**.
2. Click **Add theme → Connect from GitHub**.
3. Authorize GitHub and select `shehzan707/zylokitchen`, branch `main`.
4. Once synced, click **Customize** to upload your transparent Zylo Kitchen logo, hero/banner images, select collections, and configure campaign settings.

## 2. Storefront Architecture
- **No external backend, database, or auth system.** Shopify is the single source of truth for products, pricing, compare-at MRPs, inventory, discounts, cart, checkout, customer accounts, orders, and policies.
- **No hardcoded prices, discounts, or exact inventory quantities.** All discount percentages are calculated dynamically from `compare_at_price` and `price`. Out-of-stock products show a faded image and label without exposing stock numbers.

## 3. Required Shopify Admin Configuration

### A. Approved Product Catalogue (Create in Shopify Admin → Products)
| Product | Selling Price | Compare-at MRP | Initial Status |
| :--- | :--- | :--- | :--- |
| Stainless Steel Chopping Board | ₹699 | ₹1,398 | In Stock |
| Coconut Opener | ₹99 | ₹198 | In Stock |
| Foil Cutter | ₹1,049 | ₹2,098 | In Stock |
| Portable Blender | ₹999 | ₹1,998 | In Stock |
| Dish Brush | ₹329 | ₹658 | In Stock |
| Table Mop | ₹199 | ₹398 | In Stock |
| Flour Sifter | ₹349 | ₹698 | In Stock |
| Stainless Steel Rice Washer | *Leave unset until approved* | — | Out of Stock |
| Manual Chopper | *Leave unset until approved* | — | Out of Stock |

### B. Quantity Offers (Configure via Shopify Automatic Discounts / Volume Discount App)
Visual discounts alone are never used—configure real rules so checkout reflects:
- Chopping Board: 2 pcs at ₹629 each
- Foil Cutter: 2 pcs at ₹949 each
- Portable Blender: 2 pcs at ₹899 each
- Flour Sifter: 2 pcs at ₹279 each
- Table Mop: 5 pcs at ₹119 each

### C. Product Metafields (Optional but Recommended)
Create these under **Settings → Custom data → Products**:
- `custom.features` (Rich text)
- `custom.usage_instructions` (Rich text)
- `custom.dimensions` (Single line text)
- `custom.weight` (Single line text)
- `custom.material` (Single line text)
- `custom.care_instructions` (Rich text)
- `custom.frequently_bought` (List of Product references)
- `custom.bulk_offers` (JSON list, e.g. `[{"quantity":2,"unit_price":629}]`)

### D. Combo Bundles (Shopify Bundles App)
- **Cleaning Kit** (1 Dish Brush + 2 Table Mops): Selling ₹598 / Combined MRP ₹1,454
- **Kitchen Prep Combo** (1 Chopping Board + 1 Flour Sifter): Selling ₹948 / Combined MRP ₹2,096
- **Coconut Opener Add-on (₹75):** Configure a Shopify automatic discount (Buy X Get Y / Discount rule) + select the Coconut Opener product in **Theme Settings → Cart & Shipping → Optional add-on product**.

### E. Promotional Campaign Settings
Under **Theme Settings → Promotional Campaign**:
- Default end date: `2026-12-31T23:59:59+05:30` (31 Dec 2026, 23:59:59 IST).
- Fixed timestamp never resets on refresh.
- After expiration, campaign banners, countdown timer, sale badges, and strikethrough MRP hide automatically while selling prices and bulk offers remain unchanged.

### F. Shipping, Payments & Pages
- **Free Shipping:** Set a Shopify Shipping Rate rule for orders above ₹1,999.
- **Policies:** Populate **Settings → Policies** (Shipping, Privacy, Terms, Refund/Return) — the footer links to them natively.
- **Custom Pages to Create in Shopify Admin → Online Store → Pages:**
  - `about-us` (default template)
  - `contact` (assign template `page.contact`)
  - `care-guide` (default template)
  - `faqs` (assign template `page.faq`)
  - `order-help` (assign template `page.order-help`)
  - `wishlist` (assign template `page.wishlist`)

## 4. Status Matrix: Completed vs Pending Live Integrations

| Area | Status | Notes |
| :--- | :--- | :--- |
| Native OS 2.0 Theme Structure | Completed | Valid GitHub-ready Shopify theme |
| Brand Design System (Cream / Walnut / Olive) | Completed | Editable via `settings_schema.json` |
| Homepage (all 10+ modular sections) | Completed | Ready for images & collection selection |
| Collection Filtering, Sorting & Search | Completed | Uses native Shopify filters & predictive search |
| PDP (Gallery, Zoom, Video, Bulk UI, FBT, Sticky ATC) | Completed | Reads Shopify data & metafields |
| Cart Drawer & Cart Page (₹1,999 shipping bar) | Completed | Native AJAX Cart API |
| Wishlist & Recently Viewed | Completed | Client-side `localStorage` |
| Fixed-Date Promo System (IST) | Completed | Auto-hides sale UI after expiry |
| Customer Accounts & Prefilled Order Help Form | Completed | Uses native Shopify routes & contact form |
| Transparent Logo & Product Photography | Pending | Upload in Theme Editor / Shopify Admin |
| Volume Discounts & Shopify Bundles | Pending | Configure in Shopify Admin / Apps |
| Razorpay / UPI / COD | Pending | Configure in Shopify Settings → Payments |
| Partial COD (₹70 advance) | On Hold | Implement via approved app after approval |
| iPShipment Live PIN & Rates | Pending | Verify Shopify Basic carrier-rate eligibility + App Proxy endpoint |
| Reviews App (Judge.me / Loox) | Pending | Install app & add `@app` block on PDP/Home |
| Returns Workflow App (AfterShip / ReturnGO) | Pending | Connect for automated return/refund storage |

## 5. Contact
- **Email:** zylokitchen31@gmail.com  
- **Phone:** +91 7383458347
