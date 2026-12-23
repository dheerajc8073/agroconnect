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

function parseModalPrice(raw: unknown): number | null {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/,/g, "");
  if (!normalized) return null;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function filterMandiRecords(
  records: readonly MandiRecord[],
  options: MandiFilterOptions
): MandiRecord[] {
  const query = (options.searchCommodity || "").trim().toLowerCase();
  const minVal = parseNonNegPrice(options.minPriceFilter);
  const maxVal = parseNonNegPrice(options.maxPriceFilter);

  if (minVal !== null && maxVal !== null && minVal > maxVal) {
    return [];
  }

  return records.filter((item) => {
    if (query) {
      const commodityText =
        typeof item.commodity === "string"
          ? item.commodity
          : String(item.commodity ?? "");
      if (!commodityText.toLowerCase().includes(query)) {
        return false;
      }
    }

    if (minVal !== null || maxVal !== null) {
      const modalPrice = parseModalPrice(item.modal_price);
      if (modalPrice === null) return false;
      if (minVal !== null && modalPrice < minVal) return false;
      if (maxVal !== null && modalPrice > maxVal) return false;
    }

    return true;
  });
}
