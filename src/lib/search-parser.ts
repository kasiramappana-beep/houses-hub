/**
 * @fileOverview SEARCH PARSER & CURRENCY FORMATTER UTILS
 * Parses natural text search commands like "undi below 5000 2BK", "534199 under 8000", "bhimavaram above 10000 3bhk"
 * and formats prices into standard Indian Currency (₹ / Lakh / Crore).
 */

export interface ParsedSearchCommand {
  location: string;
  minPrice: number | null;
  maxPrice: number | null;
  types: string[];
  rawQuery: string;
}

/**
 * Format numbers into Indian Rupee currency notation (₹)
 * Examples:
 * - 4500000 (compact) -> "₹45 Lakh"
 * - 12000000 (compact) -> "₹1.2 Cr"
 * - 25000 (standard) -> "₹25,000"
 */
export function formatIndianCurrency(price: number, isCompact = false): string {
  if (price === undefined || price === null || isNaN(price)) return 'Rs. 0';
  const rounded = Math.round(price);
  
  if (isCompact) {
    if (rounded >= 10000000) {
      const cr = rounded / 10000000;
      return `Rs. ${cr % 1 === 0 ? cr.toFixed(0) : cr.toFixed(2).replace(/\.00$/, '')} Cr`;
    }
    if (rounded >= 100000) {
      const lakh = rounded / 100000;
      return `Rs. ${lakh % 1 === 0 ? lakh.toFixed(0) : lakh.toFixed(2).replace(/\.00$/, '')} Lakh`;
    }
    if (rounded >= 1000) {
      const k = rounded / 1000;
      return `Rs. ${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}k`;
    }
    return `Rs. ${rounded.toLocaleString('en-IN')}`;
  }

  return `Rs. ${rounded.toLocaleString('en-IN')}`;
}

/**
 * Format rental prices into standard Indian Rupee notation (e.g., "Rs. 25,000 / month")
 */
export function formatIndianRent(price: number, perMonthLabel = true): string {
  if (price === undefined || price === null || isNaN(price)) return perMonthLabel ? 'Rs. 0 / mo' : 'Rs. 0';
  const formatted = `Rs. ${Math.round(price).toLocaleString('en-IN')}`;
  return perMonthLabel ? `${formatted} / mo` : formatted;
}

/**
 * Parses user input commands into structured filter components.
 * Examples:
 * - "undi below 5000 2BK" -> location: "undi", maxPrice: 5000, types: ["2BHK"]
 * - "bhimavaram above 10000 3bhk" -> location: "bhimavaram", minPrice: 10000, types: ["3BHK"]
 * - "534199 under 8000" -> location: "534199", maxPrice: 8000
 * - "vijayawada under 50 lakh villa" -> location: "vijayawada", maxPrice: 5000000, types: ["villa"]
 */
export function parseSearchCommand(input: string): ParsedSearchCommand {
  if (!input || !input.trim()) {
    return {
      location: '',
      minPrice: null,
      maxPrice: null,
      types: [],
      rawQuery: '',
    };
  }

  const rawQuery = input.trim();
  let workingText = rawQuery.toLowerCase();

  let minPrice: number | null = null;
  let maxPrice: number | null = null;
  const types: string[] = [];

  // Helper to convert text numbers + units (e.g., "5k", "50 lakh", "1.5 cr", "5000") to numeric values
  const parseAmountWithUnit = (numStr: string, unitStr?: string): number => {
    let val = parseFloat(numStr);
    if (isNaN(val)) return 0;
    const u = (unitStr || '').toLowerCase().trim();
    if (u === 'k' || u === 'kilo') val *= 1000;
    else if (u === 'lakh' || u === 'lacs' || u === 'lac' || u === 'l') val *= 100000;
    else if (u === 'crore' || u === 'cr') val *= 10000000;
    return Math.round(val);
  };

  // 1. Detect MAX PRICE patterns: "below 5000", "under 50 lakh", "< 5000", "upto 20000", "less than 5000", "within 15k"
  const maxPriceRegex = /(?:below|under|upto|up to|within|less than|max(?:imum)?|<|<=)\s*(?:₹|inr|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(k|kilo|lakh|lacs|lac|l|crore|cr)?\b/gi;
  let maxMatch = maxPriceRegex.exec(workingText);
  if (maxMatch) {
    maxPrice = parseAmountWithUnit(maxMatch[1], maxMatch[2]);
    workingText = workingText.replace(maxMatch[0], ' ');
  }

  // 2. Detect MIN PRICE patterns: "above 10000", "over 10000", "> 10000", "more than 10000", "min 10000", "starting from 15000"
  const minPriceRegex = /(?:above|over|more than|greater than|min(?:imum)?|starting(?: from)?|>|>=)\s*(?:₹|inr|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|kilo|lacs|lac|l|crore|cr)?\b/gi;
  let minMatch = minPriceRegex.exec(workingText);
  if (minMatch) {
    minPrice = parseAmountWithUnit(minMatch[1], minMatch[2]);
    workingText = workingText.replace(minMatch[0], ' ');
  }

  // 3. Range pattern: "between 10k to 20k", "10000 to 25000", "range 15k - 30k"
  if (maxPrice === null && minPrice === null) {
    const directRangeRegex = /(?:between|range)?\s*(?:₹|inr|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|cr)?\s*(?:to|-|and)\s*(?:₹|inr|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|cr)?\b/gi;
    const rangeMatch = directRangeRegex.exec(workingText);
    if (rangeMatch && (rangeMatch[1] || rangeMatch[3])) {
      const p1 = parseAmountWithUnit(rangeMatch[1], rangeMatch[2]);
      const p2 = parseAmountWithUnit(rangeMatch[3], rangeMatch[4]);
      if (p1 > 0 || p2 > 0) {
        minPrice = Math.min(p1, p2);
        maxPrice = Math.max(p1, p2);
        workingText = workingText.replace(rangeMatch[0], ' ');
      }
    }
  }

  // 4. Detect BHK configurations: "1bhk", "1bk", "2bhk", "2bk", "3bhk", "3bk", "4bhk", "4bk", "5bhk"
  const bhkRegex = /\b([1-5])\s*(?:bhk|bk|bed|bedroom|bedrooms)\b/gi;
  let bhkMatch;
  while ((bhkMatch = bhkRegex.exec(workingText)) !== null) {
    const formatted = `${bhkMatch[1]}BHK`;
    if (!types.includes(formatted)) types.push(formatted);
  }
  workingText = workingText.replace(bhkRegex, ' ');

  // 5. Detect Property Types
  const typeMap: Array<{ pattern: RegExp; type: string }> = [
    { pattern: /\b(?:flat|flats|apartment|apartments|apt)\b/gi, type: 'flat' },
    { pattern: /\b(?:villa|villas)\b/gi, type: 'villa' },
    { pattern: /\b(?:penthouse|penthouses)\b/gi, type: 'penthouse' },
    { pattern: /\b(?:independent house|house|houses)\b/gi, type: 'house' },
  ];

  for (const { pattern, type } of typeMap) {
    if (pattern.test(workingText)) {
      if (!types.includes(type)) types.push(type);
      workingText = workingText.replace(pattern, ' ');
    }
  }

  // 6. Clean filler prepositions & search stop words
  const stopWordsRegex = /\b(in|at|near|around|by|for|sale|rent|available|properties|property|homes?|looking|want|need)\b/gi;
  workingText = workingText.replace(stopWordsRegex, ' ');

  // 7. Strip leftover punctuation and normalize spaces
  const cleanLocation = workingText
    .replace(/[,;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    location: cleanLocation,
    minPrice,
    maxPrice,
    types,
    rawQuery,
  };
}

