import { Listing } from "../types";

export interface MarketplaceFilterOptions {
  searchQuery: string;
  selectedType: string;
  selectedState: string;
  maxPrice: string;
}

export function extractUniqueStates(listings: readonly Listing[]): string[] {
  const seen = new Set<string>();
  const states: string[] = [];
  for (const item of listings) {
    const parts = (item.location || "").split(",");
    const state = parts[parts.length - 1]?.trim();
    if (state) {
      const key = state.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        states.push(state);
      }
    }
  }
  return states;
}

export function filterMarketplaceListings(
  listings: readonly Listing[],
  filters: MarketplaceFilterOptions
): Listing[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const stateFilter = filters.selectedState.trim().toLowerCase();
  const maxPriceText = filters.maxPrice.trim();
  const maxVal = maxPriceText ? Number(maxPriceText) : NaN;
  const applyMaxPrice = Boolean(maxPriceText) && Number.isFinite(maxVal) && maxVal >= 0;

  return listings.filter((item) => {
    if (query) {
      const haystacks = [
        item.cropName,
        item.farmerName,
        item.location,
        item.description,
      ];
      const matchesQuery = haystacks.some((value) =>
        (value || "").toLowerCase().includes(query)
      );
      if (!matchesQuery) return false;
    }

    if (filters.selectedType && item.cropType !== filters.selectedType) {
      return false;
    }

    if (
      stateFilter &&
      !(item.location || "").toLowerCase().includes(stateFilter)
    ) {
      return false;
    }

    if (applyMaxPrice) {
      const rawPrice = String(item.price ?? "").trim();
      const itemPrice = rawPrice ? Number(rawPrice) : NaN;
      if (!Number.isFinite(itemPrice) || itemPrice > maxVal) return false;
    }

    return true;
  });
}

export function normalizeIndianWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return "91" + digits;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return "91" + digits.slice(1);
  }
  return digits;
}

export function buildWhatsAppUrl(listing: Listing): string {
  const phone = normalizeIndianWhatsAppPhone(listing.phone);
  const message = `Namaskar ${listing.farmerName}, I saw your AgroConnect listing for "${listing.cropName}" (${listing.quantity} available at ₹${listing.price}/kg in ${listing.location}). Is this still available?`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
