import { MandiRecord } from "../types";

export interface MandiFilterOptions {
  searchCommodity: string;
  minPriceFilter: string;
  maxPriceFilter: string;
}

function parseNonNegPrice(raw: string): number | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function filterMandiRecords(
  records: readonly MandiRecord[],
  options: MandiFilterOptions
): MandiRecord[] {
  const query = (options.searchCommodity || "").trim().toLowerCase();
  const minVal = parseNonNegPrice(options.minPriceFilter);
  const maxVal = parseNonNegPrice(options.maxPriceFilter);

  return records.filter((item) => {
    if (query && !(item.commodity || "").toLowerCase().includes(query)) {
      return false;
    }

    if (minVal !== null || maxVal !== null) {
      const modalPrice = Number(item.modal_price);
      if (!Number.isFinite(modalPrice)) return false;
      if (minVal !== null && modalPrice < minVal) return false;
      if (maxVal !== null && modalPrice > maxVal) return false;
    }

    return true;
  });
}
