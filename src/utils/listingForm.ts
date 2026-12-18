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

export function validateAndBuildListingPayload(
  input: ListingFormInput
): { ok: true; payload: ListingPayload } | { ok: false; error: string } {
  const cropName = input.cropName.trim();
  const farmerName = input.farmerName.trim();
  const quantity = input.quantity.trim();
  const location = input.location.trim();
  const description = input.description.trim();

  if (!cropName) return { ok: false, error: "Please specify crop name." };
  if (!farmerName) return { ok: false, error: "Please state farmer name." };
  if (!quantity) return { ok: false, error: "Please enter the available stock volume (quantity)." };

  const priceText = input.price.trim();
  const priceVal = priceText ? Number(priceText) : Number.NaN;
  if (!Number.isFinite(priceVal) || priceVal <= 0) {
    return { ok: false, error: "Please provide a valid price per kg greater than 0." };
  }

  const cleanPhone = input.phone.replace(/\D/g, "");
  if (cleanPhone.length !== 10) {
    return { ok: false, error: "Please enter a valid 10-digit Indian Mobile phone number." };
  }

  if (!location) {
    return { ok: false, error: "Please supply harvest location (e.g. Mandya, Karnataka)." };
  }

  const rawImage = input.imageUrl?.trim() || "";
  if (rawImage) {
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
      cropType: input.cropType.trim() || "Other",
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
