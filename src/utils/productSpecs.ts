import { MarketplaceProduct, ProductSpecs } from '../types';
import { sanitizeExternalWebsiteUrl } from './contactAvailability';

export type ProductSpecKind = 'vehicle' | 'clothing' | 'property';

export function getProductSpecKind(category: string): ProductSpecKind | null {
  const lower = (category || '').trim().toLowerCase();
  if (
    lower === 'vehicles & parts' ||
    lower === 'bicycles & motorcycles' ||
    lower.includes('vehicle')
  ) {
    return 'vehicle';
  }
  if (
    lower === 'clothing & kids' ||
    lower === 'baby & nursery' ||
    lower.includes('clothing')
  ) {
    return 'clothing';
  }
  if (
    lower === 'property & rentals' ||
    lower.includes('property') ||
    lower.includes('rental')
  ) {
    return 'property';
  }
  return null;
}

export const VEHICLE_BODY_TYPES = [
  'Bakkie (Single / Double Cab)',
  'Hatchback',
  'Sedan',
  'SUV / 4x4',
  'Minibus / Panel Van',
  'Trailer / Caravan',
  'Motorcycle / Quad / Bicycle',
  'Car / Bakkie Spares & Tyres',
];

export const VEHICLE_TRANSMISSIONS = ['Manual', 'Automatic', 'Semi-Auto / Tiptronic'];

export const VEHICLE_FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'N/A (Trailer / Part)'];

export const VEHICLE_PAPERS_OPTIONS = ['Yes — Licence & Papers Up to Date', 'Papers Yes (Licence Behind)', 'Scrap / Project / No Papers', 'N/A (Part / Accessory)'];

export const VEHICLE_SALE_OPTIONS = ['Cash / Instant EFT', 'Finance Can Be Arranged', 'Cash or Swop / Trade-In'];

export const CLOTHING_TARGETS = ['Women', 'Men', 'Boys', 'Girls', 'Baby (0–24 months)', 'Unisex'];

export const CLOTHING_TYPES = [
  'Tops & T-Shirts',
  'Jackets, Hoodies & Coats',
  'Jeans, Trousers & Shorts',
  'Dresses & Skirts',
  'Shoes, Boots & Sneakers',
  'Workwear & PPE',
  'School Uniform',
  'Clothing Bundle / Bag',
  'Bags, Caps & Accessories',
];

export const CLOTHING_SIZE_SUGGESTIONS = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  '2XL',
  '3XL',
  'UK 5',
  'UK 6',
  'UK 7',
  'UK 8',
  'UK 9',
  'UK 10',
  '28',
  '30',
  '32',
  '34',
  '36',
  '0–6 months',
  '6–12 months',
  '2–3 yrs',
  '4–5 yrs',
  '7–8 yrs',
  '9–10 yrs',
];

export const PROPERTY_LISTING_TYPES = ['For Rent', 'For Sale', 'Short-Term / Holiday Stay'];

export const PROPERTY_TYPES = [
  'House',
  'Flat / Apartment',
  'Garden Cottage / Granny Flat',
  'Single Room / Shared House',
  'Townhouse / Duplex',
  'Plot / Smallholding / Farm',
  'Commercial / Workshop / Yard',
];

export const PROPERTY_FURNISHED_OPTIONS = ['Unfurnished', 'Semi-Furnished', 'Furnished'];

export const PROPERTY_UTILITY_OPTIONS = [
  'Prepaid Electricity + Water Separate',
  'Prepaid Electricity + Water Included',
  'All Utilities Included (W&E)',
  'Municipal Account Billed',
  'Solar / Borehole Equipped',
];

export const PROPERTY_PARKING_OPTIONS = [
  'Lock-up Garage',
  'Covered Carport',
  'Secure Off-Street Yard',
  'Street Parking Only',
  'Truck / Heavy Vehicle Access',
];

export const PROPERTY_PET_OPTIONS = ['Pets Welcome', 'Small Pets Negotiable', 'No Pets'];

function cleanStr(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanInt(val: unknown, min: number, max: number): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return undefined;
  const rounded = Math.round(num);
  if (rounded < min || rounded > max) return undefined;
  return rounded;
}

export function sanitizeProductSpecs(
  raw: unknown,
  category?: string
): ProductSpecs | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const kind = category ? getProductSpecKind(category) : null;

  const next: ProductSpecs = {};

  if (!kind || kind === 'vehicle') {
    const vehicleMake = cleanStr(src.vehicleMake, 40);
    const vehicleModel = cleanStr(src.vehicleModel, 50);
    const vehicleYear = cleanInt(src.vehicleYear, 1950, 2035);
    const vehicleMileageKm = cleanInt(src.vehicleMileageKm, 0, 2000000);
    const vehicleBodyType = cleanStr(src.vehicleBodyType, 40);
    const vehicleTransmission = cleanStr(src.vehicleTransmission, 30);
    const vehicleFuelType = cleanStr(src.vehicleFuelType, 30);
    const vehiclePapersUpToDate = cleanStr(src.vehiclePapersUpToDate, 50);
    const vehicleServiceHistory = cleanStr(src.vehicleServiceHistory, 60);
    const vehicleSaleOption = cleanStr(src.vehicleSaleOption, 40);

    if (vehicleMake) next.vehicleMake = vehicleMake;
    if (vehicleModel) next.vehicleModel = vehicleModel;
    if (vehicleYear !== undefined) next.vehicleYear = vehicleYear;
    if (vehicleMileageKm !== undefined) next.vehicleMileageKm = vehicleMileageKm;
    if (vehicleBodyType) next.vehicleBodyType = vehicleBodyType;
    if (vehicleTransmission) next.vehicleTransmission = vehicleTransmission;
    if (vehicleFuelType) next.vehicleFuelType = vehicleFuelType;
    if (vehiclePapersUpToDate) next.vehiclePapersUpToDate = vehiclePapersUpToDate;
    if (vehicleServiceHistory) next.vehicleServiceHistory = vehicleServiceHistory;
    if (vehicleSaleOption) next.vehicleSaleOption = vehicleSaleOption;
  }

  if (!kind || kind === 'clothing') {
    const clothingTarget = cleanStr(src.clothingTarget, 30);
    const clothingType = cleanStr(src.clothingType, 40);
    const clothingSize = cleanStr(src.clothingSize, 30);
    const clothingBrand = cleanStr(src.clothingBrand, 40);
    const clothingColour = cleanStr(src.clothingColour, 30);

    if (clothingTarget) next.clothingTarget = clothingTarget;
    if (clothingType) next.clothingType = clothingType;
    if (clothingSize) next.clothingSize = clothingSize;
    if (clothingBrand) next.clothingBrand = clothingBrand;
    if (clothingColour) next.clothingColour = clothingColour;
  }

  if (!kind || kind === 'property') {
    const propertyListingType = cleanStr(src.propertyListingType, 30);
    const propertyType = cleanStr(src.propertyType, 45);
    const propertyBedrooms = cleanInt(src.propertyBedrooms, 0, 50);
    const propertyBathrooms = cleanInt(src.propertyBathrooms, 0, 50);
    const propertyParking = cleanStr(src.propertyParking, 40);
    const propertyFurnished = cleanStr(src.propertyFurnished, 30);
    const propertyUtilities = cleanStr(src.propertyUtilities, 50);
    const propertyPetFriendly = cleanStr(src.propertyPetFriendly, 30);
    const externalUrl =
      typeof src.externalUrl === 'string' && src.externalUrl.trim().length > 0
        ? sanitizeExternalWebsiteUrl(src.externalUrl.trim().slice(0, 240)) || undefined
        : undefined;

    if (propertyListingType) next.propertyListingType = propertyListingType;
    if (propertyType) next.propertyType = propertyType;
    if (propertyBedrooms !== undefined) next.propertyBedrooms = propertyBedrooms;
    if (propertyBathrooms !== undefined) next.propertyBathrooms = propertyBathrooms;
    if (propertyParking) next.propertyParking = propertyParking;
    if (propertyFurnished) next.propertyFurnished = propertyFurnished;
    if (propertyUtilities) next.propertyUtilities = propertyUtilities;
    if (propertyPetFriendly) next.propertyPetFriendly = propertyPetFriendly;
    if (externalUrl) next.externalUrl = externalUrl;
  }

  return Object.keys(next).length > 0 ? next : undefined;
}

export function getProductSpecChips(
  product: Pick<MarketplaceProduct, 'category' | 'specs'>
): string[] {
  const s = product.specs;
  if (!s) return [];
  const kind = getProductSpecKind(product.category);
  const chips: string[] = [];

  if (kind === 'vehicle' || (!kind && (s.vehicleMake || s.vehicleYear || s.vehicleMileageKm !== undefined))) {
    if (s.vehicleYear) chips.push(String(s.vehicleYear));
    if (s.vehicleMake && s.vehicleModel) chips.push(`${s.vehicleMake} ${s.vehicleModel}`);
    else if (s.vehicleMake) chips.push(s.vehicleMake);
    if (s.vehicleMileageKm !== undefined) {
      chips.push(`${s.vehicleMileageKm.toLocaleString('en-ZA')} km`);
    }
    if (s.vehicleTransmission) chips.push(s.vehicleTransmission);
    if (s.vehicleFuelType) chips.push(s.vehicleFuelType);
    return chips.slice(0, 4);
  }

  if (kind === 'clothing' || (!kind && (s.clothingTarget || s.clothingSize || s.clothingType))) {
    if (s.clothingTarget) chips.push(s.clothingTarget);
    if (s.clothingSize) chips.push(`Size ${s.clothingSize}`);
    if (s.clothingBrand) chips.push(s.clothingBrand);
    else if (s.clothingType) chips.push(s.clothingType);
    if (s.clothingColour && chips.length < 4) chips.push(s.clothingColour);
    return chips.slice(0, 4);
  }

  if (kind === 'property' || (!kind && (s.propertyListingType || s.propertyType || s.propertyBedrooms !== undefined))) {
    if (s.propertyListingType) chips.push(s.propertyListingType);
    if (s.propertyType) chips.push(s.propertyType);
    if (s.propertyBedrooms !== undefined) {
      chips.push(s.propertyBedrooms === 0 ? 'Bachelor / Studio' : `${s.propertyBedrooms} Bed`);
    }
    if (s.propertyBathrooms !== undefined && s.propertyBathrooms > 0) {
      chips.push(`${s.propertyBathrooms} Bath`);
    }
    if (s.propertyFurnished && chips.length < 4) chips.push(s.propertyFurnished);
    return chips.slice(0, 4);
  }

  return [];
}

export function getProductSpecRows(
  product: Pick<MarketplaceProduct, 'category' | 'specs'>
): Array<{ label: string; value: string }> {
  const s = product.specs;
  if (!s) return [];
  const rows: Array<{ label: string; value: string }> = [];

  if (s.vehicleMake) rows.push({ label: 'Make', value: s.vehicleMake });
  if (s.vehicleModel) rows.push({ label: 'Model', value: s.vehicleModel });
  if (s.vehicleYear) rows.push({ label: 'Year', value: String(s.vehicleYear) });
  if (s.vehicleMileageKm !== undefined) {
    rows.push({ label: 'Mileage', value: `${s.vehicleMileageKm.toLocaleString('en-ZA')} km` });
  }
  if (s.vehicleBodyType) rows.push({ label: 'Body / Type', value: s.vehicleBodyType });
  if (s.vehicleTransmission) rows.push({ label: 'Transmission', value: s.vehicleTransmission });
  if (s.vehicleFuelType) rows.push({ label: 'Fuel Type', value: s.vehicleFuelType });
  if (s.vehiclePapersUpToDate) rows.push({ label: 'Papers / Licence', value: s.vehiclePapersUpToDate });
  if (s.vehicleServiceHistory) rows.push({ label: 'Service History', value: s.vehicleServiceHistory });
  if (s.vehicleSaleOption) rows.push({ label: 'Sale Option', value: s.vehicleSaleOption });

  if (s.clothingTarget) rows.push({ label: 'For Who', value: s.clothingTarget });
  if (s.clothingType) rows.push({ label: 'Item Type', value: s.clothingType });
  if (s.clothingSize) rows.push({ label: 'Size', value: s.clothingSize });
  if (s.clothingBrand) rows.push({ label: 'Brand', value: s.clothingBrand });
  if (s.clothingColour) rows.push({ label: 'Colour', value: s.clothingColour });

  if (s.propertyListingType) rows.push({ label: 'Listing Type', value: s.propertyListingType });
  if (s.propertyType) rows.push({ label: 'Property Type', value: s.propertyType });
  if (s.propertyBedrooms !== undefined) {
    rows.push({
      label: 'Bedrooms',
      value: s.propertyBedrooms === 0 ? 'Studio / Open-plan' : String(s.propertyBedrooms),
    });
  }
  if (s.propertyBathrooms !== undefined) {
    rows.push({ label: 'Bathrooms', value: String(s.propertyBathrooms) });
  }
  if (s.propertyParking) rows.push({ label: 'Parking', value: s.propertyParking });
  if (s.propertyFurnished) rows.push({ label: 'Furnished', value: s.propertyFurnished });
  if (s.propertyUtilities) rows.push({ label: 'Water & Electricity', value: s.propertyUtilities });
  if (s.propertyPetFriendly) rows.push({ label: 'Pets', value: s.propertyPetFriendly });

  return rows;
}

export function extractProductSpecsSearchText(specs?: ProductSpecs): string {
  if (!specs) return '';
  const parts: string[] = [];
  for (const [key, val] of Object.entries(specs)) {
    if (key === 'externalUrl' || val === undefined || val === null || val === '') continue;
    if (key === 'propertyBedrooms' && typeof val === 'number') {
      parts.push(`${val} bed ${val} bedroom ${val} bedrooms`);
    } else if (key === 'propertyBathrooms' && typeof val === 'number') {
      parts.push(`${val} bath ${val} bathroom ${val} bathrooms`);
    } else if (key === 'vehicleMileageKm' && typeof val === 'number') {
      parts.push(`${val}km ${val} km`);
    } else {
      parts.push(String(val));
    }
  }
  return parts.join(' ');
}
