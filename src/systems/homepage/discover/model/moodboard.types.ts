export interface MoodboardItem {
  id: string;
  image: string;
  imageJxl?: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
  destinationPath?: string;
  position?: { row: number; column: number };
  shape?: { rows: number; columns: number };
  destination?: { kind: 'category' | 'subcategory'; categorySlug: string; subcategorySlug?: string };
}
