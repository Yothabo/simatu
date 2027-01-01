const BEAUTY_PLACEHOLDERS: Record<string, string> = {
  'hair-styling-and-treatment': "Tell me what you'd like done with your hair...",
  barbering: 'Tell me what haircut or grooming service you need...',
  'braiding-and-protective-styles': 'Tell me what braid or protective style you have in mind...',
  'nails-and-nail-art': "Tell me what you'd like done with your nails...",
  makeup: "Tell me what makeup look you're going for...",
  'skincare-treatments': "Tell me what you'd like help with for your skin...",
  'lashes-and-brows': "Tell me what you'd like done with your lashes or brows...",
  'waxing-and-grooming': 'Tell me what grooming service you need...',
  'massage-and-beauty-therapy': "Tell me what kind of beauty treatment you're looking for...",
};

export function getDiscoveryPlaceholder(category: string, subcategory: string): string {
  const key = subcategory.trim().toLocaleLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (category === 'Beauty & Grooming' && BEAUTY_PLACEHOLDERS[key]) return BEAUTY_PLACEHOLDERS[key];
  if (subcategory.trim()) return `Tell me what you need for ${subcategory.trim().toLocaleLowerCase()}...`;
  if (category.trim()) return `Tell me what you need for ${category.trim().toLocaleLowerCase()}...`;
  return 'Tell me what you need...';
}
