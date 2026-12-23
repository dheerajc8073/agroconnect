export interface ListingFormInput {
  cropName: string;
  cropType: string;
  farmerName: string;
  quantity: string;
  price: string;
  phone: string;
  location: string;
  description: string;
  imageUrl?: string;
}

export interface ListingPayload {
  cropName: string;
  cropType: string;
  farmerName: string;
  quantity: string;
  price: string;
  phone: string;
  location: string;
  description: string;
  imageUrl: string;
}

export const DEFAULT_LISTING_IMAGE =
  "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&q=80&w=400";

const LISTING_FIELD_LIMITS = {
  cropName: 120,
  cropType: 40,
  farmerName: 120,
  quantity: 60,
  price: 32,
  location: 120,
  description: 1000,
  imageUrl: 2048,
} as const;

export function normalizeListingPhone(rawPhone: string): string {
  let digits = (rawPhone || "").replace(/\D/g, "");
  if (digits.length === 14 && digits.startsWith("0091")) {
    digits = digits.slice(4);
  } else if (digits.length === 13 && digits.startsWith("910")) {
    digits = digits.slice(3);
  } else if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}

export function validateAndBuildListingPayload(
  input: ListingFormInput
): { ok: true; payload: ListingPayload } | { ok: false; error: string } {
  const cropName = (input.cropName || "").trim();
  const cropType = (input.cropType || "").trim() || "Other";
  const farmerName = (input.farmerName || "").trim();
  const quantity = (input.quantity || "").trim();
  const location = (input.location || "").trim();
  const description = (input.description || "").trim();

  if (!cropName) return { ok: false, error: "Please specify crop name." };
  if (cropName.length > LISTING_FIELD_LIMITS.cropName) {
    return { ok: false, error: `Crop name must be ${LISTING_FIELD_LIMITS.cropName} characters or fewer.` };
  }
  if (cropType.length > LISTING_FIELD_LIMITS.cropType) {
    return { ok: false, error: `Crop category must be ${LISTING_FIELD_LIMITS.cropType} characters or fewer.` };
  }
  if (!farmerName) return { ok: false, error: "Please state farmer name." };
  if (farmerName.length > LISTING_FIELD_LIMITS.farmerName) {
    return { ok: false, error: `Farmer name must be ${LISTING_FIELD_LIMITS.farmerName} characters or fewer.` };
  }
  if (!quantity) return { ok: false, error: "Please enter the available stock volume (quantity)." };
  if (quantity.length > LISTING_FIELD_LIMITS.quantity) {
    return { ok: false, error: `Quantity must be ${LISTING_FIELD_LIMITS.quantity} characters or fewer.` };
  }

  const priceText = (input.price || "").trim();
  const priceVal = priceText ? Number(priceText) : Number.NaN;
  if (
    !Number.isFinite(priceVal) ||
    priceVal <= 0 ||
    priceText.length > LISTING_FIELD_LIMITS.price ||
    priceVal.toString().length > LISTING_FIELD_LIMITS.price
  ) {
    return { ok: false, error: "Please provide a valid price per kg greater than 0." };
  }

  const cleanPhone = normalizeListingPhone(input.phone);
  if (cleanPhone.length !== 10) {
    return { ok: false, error: "Please enter a valid 10-digit Indian Mobile phone number." };
  }

  if (!location) {
    return { ok: false, error: "Please supply harvest location (e.g. Mandya, Karnataka)." };
  }
  if (location.length > LISTING_FIELD_LIMITS.location) {
    return { ok: false, error: `Location must be ${LISTING_FIELD_LIMITS.location} characters or fewer.` };
  }
  if (description.length > LISTING_FIELD_LIMITS.description) {
    return { ok: false, error: `Description must be ${LISTING_FIELD_LIMITS.description} characters or fewer.` };
  }

  const rawImage = input.imageUrl?.trim() || "";
  if (rawImage) {
    if (rawImage.length > LISTING_FIELD_LIMITS.imageUrl) {
      return { ok: false, error: "Image URL exceeds maximum allowed length." };
    }
    if (rawImage.includes("\\")) {
      return { ok: false, error: "Please provide a valid http(s) image URL." };
    }
    const isRelative = rawImage.startsWith("/") && !rawImage.startsWith("//");
    if (!isRelative) {
      try {
        const parsed = new URL(rawImage);
        if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) {
          return { ok: false, error: "Please provide a valid http(s) image URL." };
        }
      } catch {
        return { ok: false, error: "Please provide a valid http(s) image URL." };
      }
    }
  }

  return {
    ok: true,
    payload: {
      cropName,
      cropType,
      farmerName,
      quantity,
      price: priceVal.toString(),
      phone: cleanPhone,
      location,
      description,
      imageUrl: rawImage || DEFAULT_LISTING_IMAGE,
    },
  };
}
