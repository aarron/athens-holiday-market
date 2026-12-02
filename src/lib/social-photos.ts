/**
 * The photo to use for an artist's social images (spotlight cards and the
 * share images in their hub), by application id. Without an entry, the
 * first photo is used. Picked by hand where the first photo isn't their best
 * work, crops badly, or is stored sideways (cards ignore EXIF rotation).
 */
const SOCIAL_PHOTO_OVERRIDES: Record<number, string> = {
  // Cricket Bancroft: painted bird ornaments.
  986: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/IMG_1149-qSRiBqWCX5cuti6e5EmO3JCLfJpNX2.jpeg",
  // Heidi Hensley: downtown street painting, white border trimmed.
  976: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/social-kit/photos/heidi-hensley-downtown-painting.jpg",
  // India Marks: pink-flower pearl earrings, cropped in on the pearls with the
  // shop's watermark removed.
  967: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/social-kit/photos/india-marks-pearls.jpg",
  // Beth Hughes: Lavender Pine spray. 874 is her 2025 application, which her
  // live artist page is still linked to.
  947: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/IMG_5612-IJ81m9PK8OTkrSR6JKjqeAy6cocYiC.jpeg",
  874: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/IMG_5612-IJ81m9PK8OTkrSR6JKjqeAy6cocYiC.jpeg",
  // Anita Brannon: flower-lidded stoneware jar and soap dish (first photo was
  // her booth tent).
  985: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/artists/56/Belongs_to_The_Mountain._Staunton_1-bDzqySd7jElJF9qwt0JayZWdQ6s7Al.jpg",
  // Macy Rutledge: three leather bags (first photo was an outfit collage).
  957: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/69437D57-0448-4E0E-8D80-3F9D4488D3A3-KsUriPMu78t6RRZxlW0pLOztrlWTeL.png",
  // Sweet Olive Farm (non-profit): from sweetolivefarm.org, chosen by Aarron.
  1021: "https://uwqbnrbwvaadtaoc.public.blob.vercel-storage.com/social-kit/photos/sweet-olive-farm-barn.jpg",
};

export function socialPhotoUrl(applicationId: number | null | undefined, fallback: string | null): string | null {
  return (applicationId != null && SOCIAL_PHOTO_OVERRIDES[applicationId]) || fallback;
}

/**
 * A shorter label for the card's eyebrow line where the artist's own medium
 * text runs too long to fit, by application id.
 */
const SOCIAL_LABEL_OVERRIDES: Record<number, string> = {
  986: "Soft Sculpture, Painted Wood & Stoneware", // Cricket Bancroft
  976: "Paintings, Ornaments & Nativities", // Heidi Hensley
  985: "Hand-Built Stoneware & Natural Soaps", // Anita Brannon
  // Tidied labels (2026-12-01), matching their artist pages.
  981: "Linocut Prints", // Abigail West
  1011: "Natural Skincare & Body Care", // Adrienne Chappell
  1006: "Charcuterie Boards, Trivets & Bowls", // Andrea Welter
  1012: "Hand-Thrown Pottery", // Camren Gober
  1015: "Oyster Shell Art & Abstract Painting", // Davin Welter
  996: "Wheel-Thrown & Handbuilt Ceramics", // Esther Mech
  991: "Hand-Thrown Stoneware", // Lauren Zeichner
  983: "Acrylic & Oil Paintings", // Louise Kidney
  1007: "Digital & Mixed Media Art", // Mina Bryson
  968: "Hand-Blown Glass", // Paul Bendzunas
  955: "Acrylic Paintings", // Will Eskridge
};

export function socialLabel(applicationId: number | null | undefined, fallback: string): string {
  return (applicationId != null && SOCIAL_LABEL_OVERRIDES[applicationId]) || fallback;
}
