/**
 * Canonical medium categories for the Athens Holiday Market.
 * Used to normalize free-text application mediums so judges can see the
 * blend of work, and as the category picker on the application form.
 */
export const MEDIUM_CATEGORIES = [
  "Ceramics & Pottery",
  "Jewelry",
  "Textiles & Fiber",
  "Leather",
  "Painting & Drawing",
  "Photography",
  "Printmaking & Paper",
  "Woodwork",
  "Glass",
  "Metalwork",
  "Candles",
  "Bath, Body & Apothecary",
  "Food & Drink",
  "Home & Decor",
  "Upcycled",
  "Mixed Media & Sculpture",
  "Non-profit",
  "Other",
] as const;

export type MediumCategory = (typeof MEDIUM_CATEGORIES)[number];

/** Retired category names, mapped to the category that replaced them. */
const RETIRED: Record<string, MediumCategory> = {
  Apothecary: "Bath, Body & Apothecary",
  "Bath & Body": "Bath, Body & Apothecary",
};

/** A stored category under its current name (older rows may carry a retired one). */
export function currentCategory<T extends string | null | undefined>(category: T): T | MediumCategory {
  return (category && RETIRED[category]) || category;
}

/**
 * Categories an applicant can pick on the form. The market is hosted by a
 * bakery, so we don't accept food or beverage vendors; "Food & Drink" stays in
 * MEDIUM_CATEGORIES only so past years' applications keep their category.
 */
export const APPLY_CATEGORIES = MEDIUM_CATEGORIES.filter((c) => c !== "Food & Drink");

// Keyword → category, checked in order (first match wins), so the primary craft
// goes ahead of secondary materials. Word boundaries (\b) matter: an un-anchored
// "tin" matches "pain*tin*g", which used to mis-file painters as Metalwork.
const RULES: [RegExp, MediumCategory][] = [
  // A non-profit's table is filed by who they are, not what they sell.
  [/non-?profit|501\s?\(?c\)?\s?\(?3\)?|\bcharity\b|\bcharitable\b/i, "Non-profit"],
  [/ceramic|pottery|\bclay\b|stoneware|porcelain|mosaic|\bcone \d/i, "Ceramics & Pottery"],
  [/jewel|earring|necklace|bracelet|\bring(s|z)?\b|pendant|\bbead|pearl|\bsilver\b|gold.?fill|\benamel/i, "Jewelry"],
  [/stained glass|blown glass|fused glass|\bglass\b/i, "Glass"],
  [/leather/i, "Leather"],
  // Candle-primary work first, so "soy candles + apothecary" files as Candles.
  [/candle|wax ?melt|tea ?light/i, "Candles"],
  [/apothecar|diffuser|salt soak|essential oil|incense|\belixir|tincture|\bsoap\b|shea butter|sea moss|\bcbd\b|\bbalm\b|lotion|\bbath\b|body care|skin ?care|shampoo|lip ?balm/i, "Bath, Body & Apothecary"],
  [/\bteas?\b|\btreat|\bjam\b|jelly|honey|beekeep|baked|\bfood\b|chocolate|\bspice|\bherb|\bdrink|preserve|pickle|granola|sauce|\bcandy\b|confection|\bbaker|cookie|\bcake|macaron|\bcider\b|vinegar|\bpie(s)?\b/i, "Food & Drink"],
  [/photograph|\bphoto\b/i, "Photography"],
  [/paint|acrylic|\boil\b|watercolo|\bink\b|gouache|drawing|\bdraw\b|illustrat|\bart print|fine art|\bpastel/i, "Painting & Drawing"],
  [/print|block.?print|screen.?print|risograph|\bpaper\b|puzzle|\bcard\b|\bzine\b|stationer|sticker|\bbooks?\b|cookbook|calendar|notebook/i, "Printmaking & Paper"],
  [/textile|\bfiber\b|\bfibre\b|weav|woven|\bknit|crochet|embroider|\bfelt|macram|\bbatik\b|tie ?dye|fabric|quilt|handbag|\bbag(s)?\b|\bsew|apparel|clothing|\bcotton\b|\byarn\b|tapestry|scarf|scarves|\bhat(s)?\b/i, "Textiles & Fiber"],
  // Upcycled / reclaimed work — checked before the material rules so
  // "upcycled metal & wood" files here rather than as Metalwork/Woodwork.
  [/upcycl|repurpos|reclaim|salvage|refurbish|restored|restoration|found (object|material)/i, "Upcycled"],
  [/\bwood|woodcarv|woodwork|\bcarv|whittl|\blathe\b|turned wood/i, "Woodwork"],
  [/\bmetal|\btin\b|\bsteel\b|\biron\b|\bweld|\bcopper\b|pewter|\bwire\b|blacksmith|forge/i, "Metalwork"],
  [/wreath|\bfloral\b|greenery|grapevine|\bornament|home ?d[eé]cor|\bdecor\b|centerpiece|dried flower|\bplant(s)?\b|terrarium/i, "Home & Decor"],
  [/mixed media|\bmixed\b|sculpt|\bresin\b|collage|assemblage|\b3d\b|folk ?art|decoupage/i, "Mixed Media & Sculpture"],
];

/** Map a free-text medium to a canonical category. */
export function categorizeMedium(text: string | null | undefined): MediumCategory {
  const t = (text ?? "").toLowerCase();
  if (!t.trim() || t.includes("not recorded")) return "Other";
  for (const [re, cat] of RULES) if (re.test(t)) return cat;
  return "Other";
}

/**
 * Headings an artist asked for in their own words, by page slug. The heading
 * under an artist's name is otherwise their medium's category, which can
 * mislabel mixed or unusual work.
 */
const HEADING_OVERRIDES: Record<string, string> = {
  // Asked 2026-10: hand-builder, not a wheel potter; also makes body care.
  "anita-brannon": "Hand-Built Ceramics & Natural Body Care",
  // Turned wood from her father's workshop; the category matcher misses it.
  "andrea-welter": "Woodwork",
};

/** The heading shown under an artist's name ("Other" means show none). */
export function artistHeading(artist: { slug: string; medium: string | null | undefined }): string {
  return HEADING_OVERRIDES[artist.slug] ?? categorizeMedium(artist.medium);
}
