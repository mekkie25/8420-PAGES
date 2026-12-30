# 8420 Pages — AI Agent Continuity & Feature Changelog

> **MANDATORY INSTRUCTIONS FOR ALL AI AGENTS & DEVELOPERS WORKING ON THIS REPOSITORY:**
>
> 1. **Read this file before modifying existing features or components.**
> 2. **Do NOT remove, simplify away, or silently disable any working feature listed below** unless the user explicitly asks to remove or replace it. If refactoring a component, preserve all existing capabilities, props, edge cases, and Firestore/API contracts.
> 3. **Permanent Hosting Domain (`https://8420.pages.dev`):** This app's primary production domain is **`https://8420.pages.dev`** (Cloudflare Pages, auto-deploying from `mekkie25/8420-PAGES` `main` via `bun install && npm run build` outputting to `/dist`), until a custom domain (`8420pages.co.za`) is connected later. Never replace it with temporary `*.run.app` preview URLs in canonical metadata, hosting config, or docs. Keep Firebase Auth authorized domains compatible with `8420.pages.dev`.
> 4. **Log every new integration, feature, or significant UI/behavior change** by appending a dated entry at the bottom of the **Changelog** section below (listing what was added/changed, why, and which files were touched), so subsequent AI agents know exactly what exists and never break useful work.

---

## Core Integrated Capabilities (Do Not Remove Without Explicit User Request)

- **Services Directory (`src/App.tsx`, `src/components/ProviderCard.tsx`, `src/components/ProviderProfilePage.tsx`, `src/components/ProviderQuickViewModal.tsx`)**
  - Postmasburg (8420) local trade directory with live approved & active-subscription filtering, 31+ service categories, rating & weekend-hours filtering, sorting (`highest_rated`, `most_reviewed`, `lowest_price`, `alphabetical`), paged & continuous browse modes, and detailed provider profiles with working schedules, special occasions, SA public holiday policies, qualifications, custom price lists/PDF attachments, and verified job-backed reviews.
- **Universal Smart Search (`src/utils/smartSearch.ts`, `server.ts`, `src/App.tsx`, `src/components/ProductsMarketplace.tsx`, `src/components/AdminPanel.tsx`, `src/components/SavedSection.tsx`)**
  - Synonym-aware & stem-aware local search engine (`runSmartLocalSearch`, `filterCategoriesSmart`, `getSmartProductScore`, `getSmartProviderMatchScore`, `getSmartTextMatchScore`) supporting South African/Postmasburg domain terms (e.g., searching `"car"` surfaces Mechanics, Auto Body & Tyres, and Vehicles & Parts; `"geyser"`/`"leak"` surfaces Plumbing; `"loadshedding"` surfaces Solar & Backup Power).
  - Open Town Request fallback when no provider matches a search.
- **Buy & Sell Marketplace (`src/components/ProductsMarketplace.tsx`, `src/components/SellProductModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/components/ProductDetailModal.tsx`)**
  - Local Postmasburg items marketplace with smart category dropdown search, smart item search, condition filter, sort options (defaulting `available` before `sold`), `"Show sold"` toggle (intentionally preserved so residents can see recent local prices/completed sales or uncheck to hide sold listings), multi-photo gallery, and seller ratings/reviews.
- **Saved Library & Previous Engagements (`src/components/SavedSection.tsx`, `src/services/firestoreService.ts`)**
  - Cloud-synced (`users/{uid}/saved/library`) + `localStorage`-cached bookmarks for trade businesses and Buy & Sell products, Saved Contact Numbers, and Previous Engagements (sent requests, chats, reviews, and search history).
- **In-App Messenger & Dynamic Contact Availability (`src/components/MessengerCenter.tsx`, `src/components/ContactOptionsPanel.tsx`, `src/utils/contactAvailability.ts`)**
  - Real-time Firestore conversations, per-channel availability controls (`allowInAppChat`, `allowCall`, `allowWhatsApp`, `allowEmail`), operating-hours/holiday/special-occasion evaluation, and custom contact links/instructions.
- **Owner Command Center, Telemetry & Moderation (`src/components/AdminPanel.tsx`, `server.ts`, `src/utils/contentModeration.ts`)**
  - Provider approval workflow, manual & online subscription billing (Yoco/PayFast/Demo), category manager, content moderation, listing flags, account bans & ban appeals, crash/telemetry logging.
- **PWA Support (`vite.config.ts`, `src/hooks/usePWAInstall.ts`, `src/components/PWAInstallButton.tsx`)**
  - Installable web app with offline notice and icons.

---

## Changelog

### 2026-12-10 — Smart Category Search, Universal Smart Search, Saved Profiles Visuals & Dynamic Contact Modal, Saved Numbers Sorting/Category Filters
- **Category Dropdown Smart Search Bars** (`src/App.tsx`, `src/components/ProductsMarketplace.tsx`, `src/utils/smartSearch.ts`):
  - Added smart search bars inside both the **Services** category dropdown (`serviceCatSearch`) and the **Buy & Sell** category dropdown (`catSearchText`) powered by `filterCategoriesSmart`.
  - Typing broad terms like `"car"` surfaces matching categories such as *Mechanics* and *Auto Body & Tyres* (Services) or *Vehicles & Parts* (Buy & Sell).
- **Universal Smart Search Upgrades** (`src/utils/smartSearch.ts`, `src/components/ProductsMarketplace.tsx`, `src/components/AdminPanel.tsx`, `src/components/SavedSection.tsx`, `src/App.tsx`):
  - Expanded synonym triggers (`car`/`cars`/`vehicle`/`auto` mapped across Mechanics & Auto Body & Tyres; prefix matching gated at 4+ chars to prevent false positives like `"car"` matching `"carpentry"`).
  - Upgraded Buy & Sell item search, Admin Panel provider/product/user search inputs, and Saved Profiles / Saved Numbers search bars to use smart semantic scoring (`getSmartProductScore`, `getSmartProviderMatchScore`, `getSmartTextMatchScore`).
  - Updated `App.tsx` `runSearch` to pass merged `allServiceCategories` to `/api/search` and `runSmartLocalSearch`.
- **Saved Profiles Visual Cards & Dynamic Contact Modal** (`src/components/SavedSection.tsx`, `src/App.tsx`):
  - Trade business cards in **Saved → Saved Profiles** now render the business cover/background image (with category-gradient fallback and `contain_border` support) plus `ProviderAvatar`, category, owner/area, and rating.
  - Product cards in **Saved → Saved Profiles** now render the product photo, `SOLD` badge (if sold), price, condition, area, and seller info right inside the card block.
  - Replaced the single `"WhatsApp"` button with a **`Contact`** button that opens a Contact Options modal displaying **only** the channels configured/enabled for that specific profile (`Contact through App`, `Call`, `WhatsApp`, `Email`, and external links via `evaluateContactChannels`).
- **Saved Numbers Category Tagging, Toggle Filter & Sorting** (`src/types.ts`, `src/services/firestoreService.ts`, `src/components/SavedSection.tsx`, `src/App.tsx`):
  - Added optional `category?: string` to `SavedNumberEntry` and preserved it in `sanitizeSavedNumbers`.
  - Added a Category selector to the "Save a New Contact Number" form, automatic category inference for existing entries linked to providers, interactive category toggle filter buttons (click to filter e.g. *Plumbing*, click again to switch off), smart search, and sorting (**A to Z**, **Z to A**, **By Category**, **Recently Saved**).
- **Google Sign-In Domain Error Clarity** (`src/App.tsx`):
  - Improved `auth/unauthorized-domain` error message to explicitly surface the active preview hostname and Firebase project ID (`gen-lang-client-0526337379`).
- **Agent Continuity Protocol** (`AGENT_CHANGELOG.md`):
  - Created this changelog file so future AI agents preserve all integrated features and document future changes.

### 2026-12-10 (Update 2) — Multi-Business Onboarding, Payment Confirmation Sync & Admin Approval Visibility
- **Same-Owner Multi-Business Listings** (`src/components/ProviderOnboardingWizard.tsx`, `src/services/firestoreService.ts`):
  - Scoped `findDuplicateReason` and `identityLocks` checks so duplicate phone/SA ID numbers continue to block separate accounts and ban evaders, while allowing the same signed-in verified owner (`ownerUid`) to register multiple business listings via **Add Another Business**.
  - Avoided overwriting existing `identityLocks` documents owned by the same `ownerUid` (preserving `identityLocks` create-only security rules).
- **Onboarding Payment Confirmation Sync** (`src/components/ProviderOnboardingWizard.tsx`):
  - Updated `handleFinishAndPay` so `createdProvider` immediately reflects `subscriptionStatus: 'active'` after checkout verification completes.
- **Admin Panel Approval & Visibility Clarity** (`src/components/AdminPanel.tsx`):
  - Replaced generic `"Hidden from search"` text in Directory business cards with the exact reason a listing is not yet on the Services tab (pending admin approval, unverified phone, incomplete profile percentage, or inactive subscription needing `"Activate sub"`).

### 2026-12-10 (Update 3) — Sell Form Upgrades, Sold & Price-Drop UX, Seller List, Red Warnings, Owner Privacy & Admin Directory Redesign
- **Sell / Edit Product Form & Custom Fields** (`src/components/SellProductModal.tsx`, `src/types.ts`, `src/services/firestoreService.ts`, `firebase-blueprint.json`, `firestore.rules`):
  - Expanded condition choices (`New`, `Like New`, `Good Used`, `Fair`, `Old / Worn`, `For Parts / Damaged`, plus `Custom` free-text input) and added a Custom Area input when `Other / Plot near 8420` is selected.
  - Changed restricted hours label to `"Can only be contacted between set hours"`.
  - Dynamic Contact Channels: selecting Phone Call reveals `sellerPhone`, selecting WhatsApp auto-populates from cellphone with editable `sellerWhatsApp`, and checking/unchecking Email dynamically reveals/hides `sellerEmail`.
  - Added price-drop strikethrough option (`previousPriceZar`) when editing a product so sellers can choose whether to display the old price crossed out.
- **Buy & Sell Display, Sold State, Quick Look Save & Backend Sold History** (`src/components/ProductsMarketplace.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/components/SavedSection.tsx`, `src/components/ProviderDashboard.tsx`, `src/utils/contactAvailability.ts`, `src/App.tsx`):
  - Set `Show sold` filter in Buy & Sell to `false` (OFF) by default while preserving the toggle so residents can still opt in to view sold items.
  - Added a Save/Saved bookmark button to the top-left of the Product Quick Look modal (`ProductDetailModal`).
  - Sold items display a red `SOLD` badge in the top-right corner, a strikethrough price + red `SOLD!` beside it, and preserve `ContactOptionsPanel` on `ProductProfilePage` (supporting `sellerWhatsApp`) so buyers can still inquire about availability.
  - Added seller toggle (`hiddenFromPublic` via `updateProductVisibilityInCloud`) to hide a sold product from public Buy & Sell while retaining it in the Seller Portal Sold History.
  - Converted Seller Portal **Sell a Product** section (`ProviderDashboard`) into a clickable list layout showing status badges, price drops, Edit, Mark Sold/Available, Sold History Only toggle, and Delete actions.
- **Red Exclamation Icons on Warnings & Owner Privacy** (`src/App.tsx`, `src/components/AdminPanel.tsx`, `src/components/BanNoticeCard.tsx`, `src/components/SellProductModal.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/PaymentTermsModal.tsx`, `src/components/LegalModal.tsx`, `src/components/SitePopupAdModal.tsx`, `src/components/ContactOptionsPanel.tsx`, `src/components/FlagListingModal.tsx`):
  - Standardized warning/disclaimer/restriction banners with red exclamation icons (`text-[#DC2626]` / `text-[#EF4444]`).
  - Removed visible references to the owner's email address from public sign-in prompts, Ban Notice cards, and Admin sign-in screens (keeping only internal auth bootstrap `ADMIN_BOOTSTRAP_EMAIL` in `src/firebase.ts`).
- **Owner Admin Directory Redesign** (`src/components/AdminPanel.tsx`):
  - Split Directory into **Services** and **Products** sub-tabs, added separate `Expired` and `Rejected` filters, added sorting dropdowns on both sub-tabs, simplified Services list cards to Logo + Name/Category + quick summary + **Inspect** button (eliminating button overlap), moved Approve/Reject/Sub/Ban/Delete actions to the top of the **Inspect** view, and added two-step confirmation modals for **Approve** and **Reject / Suspend**.

### 2026-12-10 (Update 4) — Header Overlap Fix, Multilingual/Typo Smart Search, Plettenberg Bay Emergency Tab, Quick View & Estimator Upgrades, Notifications, Similar-Item Watch Alerts, Bulk Selection & Easy Guide
- **Non-Overlapping Two-Row Header & Search Icon** (`src/App.tsx`):
  - Split the public desktop header into Row 1 (`8420 PAGES` + right-side action buttons) and Row 2 (dedicated scrollable primary tab bar with `Services`, `Buy & Sell`, `Emergency`, `Saved`, `Notifications`, `Messages`, `My Bookings`, `Business Portal`, `Owner Admin`) so `8420 PAGES` never overlaps `Services` or other tabs at any viewport width.
  - Updated the mobile drawer and 6-column mobile bottom bar to include **Emergency** and **Notifications**.
  - Replaced `<Sparkles>` on the hero `"Find Help"` button with `<Search>` (magnifying glass icon).
- **Inclusive Multilingual & Typo-Resilient Smart Search** (`src/utils/smartSearch.ts`, `server.ts`):
  - Added Unicode NFD diacritic normalization, `-icity`/`-ical`/`-ician` stemming, Damerau-Levenshtein typo tolerance (`isTypoOrRootMatch`, so `"electricity"` cleanly matches `"Electrical"` businesses), and expanded **English, Afrikaans, isiXhosa, and isiZulu** + plain-language rules across both Services and Buy & Sell.
- **Plettenberg Bay & South Africa Emergency Directory** (`src/components/EmergencyTab.tsx`, `src/App.tsx`):
  - Added dedicated **Emergency** tab covering **Plettenberg Bay (Bitou Municipality)** emergency contacts (SAPS, Bitou Fire & Rescue, NSRI Station 14 Sea Rescue, Mediclinic, ER24, Disaster Management, 24h Water/Electricity faults), **SA National** numbers (`112`, `10111`, `10177`, Poison Centre, GBV, Childline, LifeLine), and **Postmasburg (8420)** emergency lines, with area/category filters, smart search, 1-tap `tel:` dialling, Copy, and Save Number.
- **Service Quick View & Instant Estimate Upgrades** (`src/components/ProviderQuickViewModal.tsx`, `src/components/ProviderProfilePage.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/WhatWeDoShowcase.tsx`):
  - Added left/right prev/next chevron arrows, keyboard `ArrowLeft`/`ArrowRight`, and touch swipe navigation in `ProviderQuickViewModal`.
  - Renamed `"Contact number"` label to `"Contact"` in Quick View.
  - Added up to 4 configurable **Popular Services** (`popularServiceIds`) + `"More services →"` button that opens `ProviderProfilePage` straight on the `'services'` section (`initialSectionKind`).
  - Made the 3-photo `"Recent work"` strip optional in Quick View via `showRecentWorkInQuickView` (configurable in Onboarding Step 4 and Business Portal Profile editor).
  - Added individual red `X` spot-delete buttons beside each item inside `"Your Instant Estimate"` (`WhatWeDoShowcase.tsx`) so residents can remove single estimate rows without clearing all items.
- **Notifications Tab & Similar-Item Buy & Sell Watch Alerts** (`src/components/NotificationsSection.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/types.ts`, `src/services/firestoreService.ts`, `firebase-blueprint.json`, `firestore.rules`, `src/App.tsx`):
  - Added **Notifications** tab surfacing unread/read notifications for incoming messages, booking approvals/updates, business listing approvals/requests, and Buy & Sell watch matches; clicking opens the target directly and marks read.
  - Added `"Notify me when something similar comes through"` toggle on sold Buy & Sell items (`ProductDetailModal` & `ProductProfilePage`) storing `ProductWatchAlert` entries in `UserSavedLibrary` matched via `matchAlertToProduct`.
- **Bulk Select / Select All / Delete Mode** (`src/components/SavedSection.tsx`, `src/components/NotificationsSection.tsx`, `src/App.tsx`):
  - Added `Select / Select All / Delete Selected` bulk mode across **Saved Profiles**, **Saved Numbers**, **Previous Engagements** (requests, chats, reviews, search history), and **Notifications**.
- **Accessible Easy Guide Widget** (`src/components/GuideChatbotWidget.tsx`, `server.ts`, `.env.example`):
  - Added floating `"Need Help?"` guide drawer with large 1-tap navigation shortcuts for users of all ages plus server-side `/api/guide-chat` & `/api/guide-chat/status` backed by `@google/genai` (`gemini-4-hydrogen`) when `GEMINI_API_KEY` is configured.

### 2026-12-10 (Update 5) — Permanent `8420pages.web.app` Domain Config, Flush Transparent Logo, Emergency Hours & Maps, Saved Numbers Multi-Select, Intro Book Splash & Instant Tabs
- **Permanent Domain Standard (`AGENT_CHANGELOG.md`, `firebase.json`, `index.html`, `.env.example`)**:
  - Standardized **`https://8420pages.web.app`** as the official permanent Firebase Hosting domain in AI agent instructions, canonical/OpenGraph HTML metadata, `.env.example`, and `firebase.json`.
- **Transparent Header Logo, Book Intro Splash & Instant Tab Navigation (`public/assets/logo-8420-transparent.png`, `src/App.tsx`, `src/components/IntroBookSplash.tsx`, `src/components/AdminPanel.tsx`, `src/index.css`)**:
  - Replaced boxed logo with background-removed `/assets/logo-8420-transparent.png` sitting flush beside `8420 PAGES`.
  - Updated `IntroBookSplash` to play once per fresh app/page runtime (with living fountain pen & ink flourish) and disabled `WaveLoader` overlays on ordinary tab switches.
- **Postmasburg Emergency Opening Hours + Maps Directions & Saved Numbers Bulk Delete (`src/components/EmergencyTab.tsx`, `src/components/SavedSection.tsx`, `src/services/firestoreService.ts`)**:
  - Added explicit opening hours (showing `Unknown` where unpublished) and native Google Maps / Apple Maps **Directions** buttons on Postmasburg/Northern Cape emergency listings.
  - Added multi-select checkboxes, `Select All`, and bulk deletion for Saved Numbers matching Saved Profiles and Previous Engagements.

### 2026-12-10 (Update 6) — Comprehensive Buyer, Seller & Service Client Safety & Anti-Scam Warnings
- **Reusable Safety & Anti-Scam Notice System (`src/components/SafetyNoticeBanner.tsx`, `src/components/SitePopupAdModal.tsx`, `src/components/ProductsMarketplace.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/components/SellProductModal.tsx`, `src/components/MessengerCenter.tsx`, `src/components/ProviderProfilePage.tsx`, `src/components/ProviderQuickViewModal.tsx`, `src/components/GuideChatbotWidget.tsx`)**:
  - Added clear, consistent warnings informing residents that 8420 Pages actively screens listings and bans scammers, yet bad actors can still try to slip through.
  - Covered safe daylight public meetups (never sketchy/isolated areas), bringing a friend, never paying upfront deposits/eWallet/couriers before inspection or material delivery, waiting for cleared funds in your own bank app (ignoring fake EFT screenshots/PDFs), verifying serial numbers/quotes, protecting OTPs/PINs, and reporting suspicious accounts via Flag / Report.

### 2026-12-14 (Update 7) — Structured Buy & Sell Specs (Vehicles, Clothing, Property), B&Bs & Guest Houses with Direct Booking Links, Fixed Categories, Mobile Quick View Cleanup & Marketing Kit
- **Structured Marketplace Specs (`src/types.ts`, `src/utils/productSpecs.ts`, `src/components/SellProductModal.tsx`, `src/components/ProductsMarketplace.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/utils/smartSearch.ts`, `src/services/firestoreService.ts`, `firebase-blueprint.json`, `firestore.rules`, `security_spec.md`, `firestore.rules.test.ts`)**:
  - Added `'Property & Rentals'` to fixed `PRODUCT_CATEGORIES` and introduced structured `ProductSpecs` covering **Vehicles & Parts** (make, model, year, mileage km, body type, transmission, fuel type, papers/licence, service history, sale option), **Clothing & Kids** (target, type, size with suggestions, brand, colour), and **Property & Rentals** (listing type, property type, bedrooms, bathrooms, parking, furnished, water & electricity, pets, and external listing/booking URL).
  - Added spec preview & form inputs in `SellProductModal`, spec summary chips & contextual quick filters (listing type, transmission, fuel, target) in `ProductsMarketplace`, spec grids & clickable external links in `ProductDetailModal` and `ProductProfilePage`, semantic indexing in `smartSearch.ts`, and strict bounded validation (`isValidProductSpecs`) in `firestore.rules` + `firebase-blueprint.json`.
- **Services Category: `B&Bs & Guest Houses` + Prominent Direct Booking Links (`src/data/seedData.ts`, `src/components/PortfolioVisual.tsx`, `src/utils/categoryExperiences.ts`, `src/utils/smartSearch.ts`, `src/components/CustomLinksEditor.tsx`, `src/components/ProviderProfilePage.tsx`, `src/components/ProviderQuickViewModal.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/ProviderDashboard.tsx`)**:
  - Added `'B&Bs & Guest Houses'` to `INITIAL_CATEGORIES` with `BedDouble` visual icon, sub-categories, and multilingual search synonyms (`bnb`, `guest house`, `accommodation`, `lodge`, `gastehuis`, `overnight`, `booking.com`).
  - Added B&B-tailored 1-tap preset buttons (`Booking.com`, `Airbnb`, `NightsBridge`, `LekkeSlaap`, `Direct Booking Website`) in `CustomLinksEditor`, surfaced `Book via <Label>` CTA buttons in `ProviderProfilePage` hero actions, and highlighted direct booking links + passed `customLinks` in `ProviderQuickViewModal`.
- **Fixed Categories Only (`src/App.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/BusinessListingPreview.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/SellProductModal.tsx`, `src/components/ProductsMarketplace.tsx`, `src/components/ProductDetailModal.tsx`, `src/components/ProductProfilePage.tsx`, `src/services/firestoreService.ts`)**:
  - Locked public Services and Buy & Sell category lists to fixed predefined categories (`INITIAL_CATEGORIES` / `state.categories` and `PRODUCT_CATEGORIES`), stopping dynamic user-created values from expanding public category dropdowns. Off-list custom/legacy entries resolve under `'Other Services'` / `'Other'` while optional specialty notes fold into qualifications or descriptions for search.
- **Quick Pop-up Bottom-Left Button Removal (`src/components/ProviderQuickViewModal.tsx`, `src/components/ProductDetailModal.tsx`, `src/App.tsx`)**:
  - Removed bottom-left `Close` and `Report` buttons from `ProviderQuickViewModal` and `Flag / Report` from `ProductDetailModal` to prevent accidental mobile taps while keeping the top-right `X` close button and full-profile `Report` controls.
- **Marketing & Selling Points Guide (`MARKETING_FEATURES.md`)**:
  - Created `MARKETING_FEATURES.md` documenting all resident, business owner, and Buy & Sell selling points alongside ready-to-share WhatsApp and Facebook promo copy.

### 2026-12-14 (Update 8) — Service Item Photos & Food Info, `- 1 +` Quote Quantity Stepper, Streamlined Quote Booking & Mobile UX Calibration
- **Optional Service Item Photos & Food Portion / Allergen Info (`src/types.ts`, `src/components/PortfolioVisual.tsx`, `src/components/WhatWeDoShowcase.tsx`, `src/components/ProviderCatalogEditor.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/services/firestoreService.ts`, `src/utils/contentModeration.ts`, `src/utils/categoryExperiences.ts`, `src/data/seedData.ts`, `firebase-blueprint.json`)**:
  - Added optional `imageUrl`, `servesLabel` (e.g. serves count / portion size), `allergens`, and `dietaryNotes` to `ServiceItem`.
  - Added optional left-aligned clickable thumbnails (`ServiceItemThumb` + zoom lightbox) and clean metadata rows inside `WhatWeDoShowcase`, plus compressed photo upload, existing work-photo reuse, serving presets, and allergen quick-toggles inside `ProviderCatalogEditor`.
- **Inline `- 1 +` Option Quantity Stepper & Streamlined Quote Booking (`src/components/WhatWeDoShowcase.tsx`, `src/components/ProviderProfilePage.tsx`)**:
  - Upgraded fixed-menu `"Select option"` buttons to toggle inline into `- 1 +` quantity steppers that multiply numeric item totals live in `"Your Instant Estimate"` and copy/booking summaries.
  - Updated `ProviderProfilePage` booking modal so opening from a built quote displays a concise `"Selected Items from Your Quote"` summary instead of repeating the full `"1. Tap the service you need"` list (with an optional toggle to switch back if desired).
- **Mobile Header, Isolated Drawer, Auth Error Wrapping & Viewport Proportions (`src/App.tsx`, `src/components/PWAInstallButton.tsx`, `src/components/ProviderCard.tsx`, `src/components/ProductsMarketplace.tsx`, `src/components/GuideChatbotWidget.tsx`, `src/components/ProviderProfilePage.tsx`)**:
  - Compacted mobile top header sizing so hamburger menu, `8420 PAGES` brand, Bell, QR, PWA install, and Sign In fit cleanly without clipping on narrow 320px+ screens.
  - Converted the mobile menu into an isolated fixed overlay sheet (`top-14 bottom-14`) with body scroll lock while open so background content never scrolls underneath.
  - Shortened the `auth/unauthorized-domain` notice and fixed text wrapping (`[overflow-wrap:anywhere]`) with stacked mobile action buttons so `"Copy Domain"` never overlaps error copy.
  - Calibrated mobile hero banners, inline hero search bar, `ProviderCard`, 2-column Buy & Sell product grid, `ProviderProfilePage` cover/header, and floating Help widget proportions.

### 2026-12-30 (Update 9) — Pre-Launch Hardening, Support Email Alignment & Cloudflare Pages Primary Domain (`https://8420.pages.dev`)
- **Primary Production Domain (`index.html`, `public/robots.txt`, `public/sitemap.xml`, `src/App.tsx`, `.env.example`, `MARKETING_FEATURES.md`, `AGENT_CHANGELOG.md`)**:
  - Updated canonical, OpenGraph, Twitter share image, sitemap, robots, `APP_URL`, unauthorized-domain notice, and marketing links to **`https://8420.pages.dev`** (Cloudflare Pages auto-deploy from `mekkie25/8420-PAGES` `main`).
- **Owner Admin & Support Email (`src/components/LegalModal.tsx`, `src/App.tsx`, `src/utils/saveDiagnostics.ts`, `src/services/firestoreService.ts`)**:
  - Standardized **`mypostcodepages@gmail.com`** as both Owner Admin and public support email (replacing `support@8420pages.co.za`).
- **Rules, Server Hardening & Bundle Splitting (`firestore.rules`, `server.ts`, `vite.config.ts`, `src/App.tsx`, `src/components/LegalModal.tsx`)**:
  - Hardened `firestore.rules` (payment minimum amount, payment provider ownership check, initial zero counters, featured/active tier consistency) and deployed rules.
  - Added rate limits, Firebase bearer auth on `/api/sms/notify`, periodic in-memory store cleanup, PayFast/Yoco validation checks, demo bypass protection when live keys are set, duplicate-safe checkout return handling, dynamic monthly price & CIPC wording in `LegalModal`, and `React.lazy` splitting for heavy secondary views.

### 2026-12-30 (Update 10) — Paystack Integration & R0 Cloudflare Pages Functions
- **Paystack Checkout, Verification & HMAC-SHA512 Webhook (`server.ts`, `functions/api/integrations/status.ts`, `functions/api/payments/create-checkout.ts`, `functions/api/payments/verify-checkout.ts`, `functions/api/payments/paystack-webhook.ts`)**:
  - Added full **Paystack** support (one-off, multi-month advance, and optional recurring monthly plan code via `PAYSTACK_MONTHLY_PLAN_CODE`) as the primary gateway when `PAYSTACK_SECRET_KEY` is configured (supporting both `sk_test_...` and `sk_live_...`).
  - Added zero-cost **Cloudflare Pages Functions** under `/functions/api/` so live Paystack payments, verification, and HMAC-SHA512 webhooks run directly on **`https://8420.pages.dev`** without a separate backend server.
- **Types, Rules, Blueprint & UI (`src/types.ts`, `src/services/firestoreService.ts`, `src/App.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/AdminPanel.tsx`, `firestore.rules`, `firebase-blueprint.json`, `.env.example`)**:
  - Added `'paystack'` gateway across types, `PaymentRecord` validation rules/blueprint, checkout redirect/callback handling (including Paystack `reference`/`trxref` query params), and Admin/Dashboard status labels.

### 2026-12-30 (Update 11) — Recurring Duration, Edge-to-Edge Sunset Banner, Overlay Scrollbar, Single Outlined Bottom Nav, Clear Install Guide, Simplified Cards & Synced Copy
- **Paystack Recurring Subscription Duration (`functions/api/payments/create-checkout.ts`, `functions/api/payments/verify-checkout.ts`, `src/services/firestoreService.ts`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/PaymentTermsModal.tsx`, `src/App.tsx`)**:
  - Added user-selectable auto-renewal durations (`Ongoing until cancelled` = `1`, or fixed `2–24` months via Paystack `invoice_limit`) while charging only **1 month today** and auto-creating/reusing a Paystack monthly ZAR Plan when `PAYSTACK_MONTHLY_PLAN_CODE` is unset.
  - Replaced misleading `"pick any day 1–31"` picker with honest same-day monthly auto-billing copy (`Math.min(28, today.getDate())`). Zero `firestore.rules` changes needed (reuses `subscriptionPlan.months`).
- **One-Time Visual Safety Prompt & Session-Only Intro Splash (`src/utils/safetyPrompt.ts`, `src/components/SitePopupAdModal.tsx`, `src/components/IntroBookSplash.tsx`, `src/components/ContactOptionsPanel.tsx`, `src/components/SafetyNoticeBanner.tsx`, `src/App.tsx`)**:
  - `IntroBookSplash` plays with **no skip button** only on a fresh browser session (`sessionStorage` + payment-return bypass).
  - Visual 2×2 safety popup appears **once ever** on first contact (`localStorage`) instead of on homepage load. Removed full-screen loader from search and tab switches.
- **Unobstructed Edge-to-Edge Sunset Banner & Seam-Straddling Search Bars (`src/App.tsx`, `src/components/ProductsMarketplace.tsx`)**:
  - Placed a pure, unobstructed full-width Postmasburg sunset image directly beneath the top header on both **Services** and **Buy & Sell** (no overlaid text or dark wash covering the artwork).
  - Centered a crisp **bordered white search bar** straddling the exact bottom seam line (`-mt-[26px] sm:-mt-[28px]`) with `"What service are you looking for?"` / `"What product are you looking for?"` placeholders and matching **green icon-only magnifying-glass submit buttons** (no `"Search"` word text).
  - Placed quiet single-line links right below: **`Own a local business? List Your Business`** and **`Have something to sell? Sell it here`**.
- **Single Outlined Bottom Navigation Bar & Clean Header (`src/App.tsx`, `src/components/UserAvatarMenu.tsx`)**:
  - Removed the duplicate desktop top `<nav>` so there is **only ONE navigation bar** — pinned at the bottom on phones and floating centered on desktop — framed with a crisp **dark black outline** (`border-t-2 border-[#181A1B]` / `md:border-2 md:border-[#181A1B]`) covering **Services**, **Buy & Sell**, **Emergency**, and **Messages**.
  - Top bar keeps only the permanent Logo + `☰` menu button (opening `☰` hides everything else except Close `X` + Logo), Alerts Bell, and circular top-right Profile Avatar (custom uploaded photo → Google photo → initials).
- **Overlay Scrollbar & Compact Mobile Headers/Filters (`src/index.css`, `src/components/OverlayScrollbar.tsx`, `src/components/EmergencyTab.tsx`, `src/components/ProductsMarketplace.tsx`, `src/App.tsx`)**:
  - Hid native right-side scrollbar gutter and added auto-hiding floating `OverlayScrollbar` pill that appears only while scrolling/swiping and takes zero layout width.
  - Compacted Emergency header strip (with `112 SOS`, `10111`, `10177` + `SAPS 053 313 9300`) and slimmed filter buttons/dropdowns across Services and Buy & Sell to Instagram-proportioned **40 px** touch targets with `max-h-56` category menus.
- **Dual-Design Standard — Mobile vs. PC/Desktop (`src/components/ProviderCard.tsx`)**:
  - **Rule for all future AI agents:** Keep **both** a **Mobile layout** (calm, uncluttered, thumb-friendly) and a **PC/Desktop layout** (richer details taking advantage of wider screens) in mind — never strip useful desktop detail just to fix tight phone spacing.
  - **Mobile (`< md`) `ProviderCard`**: Clean unobstructed banner photo (no corner icon, no floating save button, no placeholder text), **Business Name + Save button beside it**, **Location** directly under, and a **short 2-line description**.
  - **PC/Desktop (`md+`) `ProviderCard`**: Restored rich card with banner category icon & save button, rating/years row, avatar + owner name, top 2 services & prices, special occasion notice, location, and `View & Book →` footer.
- **Install Web App Guide & Floating `?` Help Button (`src/components/InstallAppGuideModal.tsx`, `src/components/GuideChatbotWidget.tsx`)**:
  - Rebuilt `InstallAppGuideModal` with a prominent top Install button, honest iOS note, accurate HTML/Lucide browser UI previews (iPhone Safari Share → Add to Home Screen → Add, Android Chrome 3 dots, Samsung Internet, Desktop Chrome/Edge), and zero text overlapping images.
  - Compacted the floating Help trigger to a clean circular **`?`** icon button (`w-10 h-10 rounded-full`).
- **Copy Alignment (`src/App.tsx`, `src/components/GuideChatbotWidget.tsx`, `src/components/LegalModal.tsx`, `src/components/ProviderDashboard.tsx`, `src/components/ProviderOnboardingWizard.tsx`, `src/components/AdminPanel.tsx`)**:
  - Synced `"List Your Business"`, `"Sell it here"`, `"Nearby"`, `"top bell icon"`, and replaced legacy `"PayFast/Yoco"` & hardcoded `"R149/month"` text with **Paystack** and dynamic `monthlyPriceZar`.
- **Planned Next (User Approved Idea — Awaiting Go-Ahead)**:
  - Refactor `ProviderOnboardingWizard.tsx` into a **Preview-First** flow (short basics → instant live editable listing preview → pay & publish).

### 2026-12-30 (Update 12) — Listing Pop-Up Visual Polish (Trial Preview)
- **Services Quick View (`src/components/ProviderQuickViewModal.tsx`)**:
  - Upgraded the cover/photo area into an interactive **hero carousel** with **photo indicator dots**, a **scrollable mini thumbnail strip**, and frosted glass prev/next photo arrows (tap active photo to open full lightbox).
  - Added a real **`Open now` / `Closed` / `Open 24/7`** indicator beside the business name powered by `evaluateScheduleWindow` (only shown when explicit schedule/hours or 24/7 are configured; always paired with explicit text label for accessibility).
  - Upgraded top-right actions (`Share`, desktop `Save`, `Close`) and prev/next business arrows to **soft frosted glass circular buttons** with subtler modal card elevation and a subtle mobile bottom-sheet grab handle.
  - Added a **Share / Copy Link** button (`navigator.share` on mobile or clipboard copy with `"Link copied for WhatsApp"` feedback).
  - Pinned a **thumb-zone bottom action bar on mobile** (`Save` + `View Full Profile & Book`) while keeping desktop's clean full-width primary button.
- **Buy & Sell Quick Look (`src/components/ProductDetailModal.tsx`)**:
  - Mobile opens with a full-bleed photo gallery, bottom-sheet grab handle, floating frosted glass `Share` + `Close` buttons, inline category switcher underneath, and a **pinned bottom `Save` + `View Full Profile & Contact` bar**.
  - Desktop preserves the **rich 2-column layout** with single-row header (`Share`, `Save`, category swipe selector, `Close`).
  - Both layouts include **photo indicator dots**, a **compact scrollable mini thumbnail strip**, frosted glass prev/next photo arrows, and subtler card shadow.
