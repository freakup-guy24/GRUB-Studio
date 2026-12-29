export interface TemplateWallpaper {
  id: string;
  name: string;
  category: 'Dark Minimal' | 'Landscape' | 'Architecture' | 'Gradient' | 'City';
  description: string;
  fileName: string;
  url: string;
  suggestedAccent: string;
  suggestedTint: 'obsidian' | 'smoke' | 'mist' | 'plum' | 'mono';
}

export const TEMPLATE_WALLPAPERS: TemplateWallpaper[] = [
  {
    id: 'obsidian-silk',
    name: 'Obsidian Silk',
    category: 'Dark Minimal',
    description: 'Flowing matte obsidian folds with soft orchid-rose rim light and clean left negative space.',
    fileName: 'obsidian-silk.jpg',
    url: './assets/wallpapers/obsidian-silk.jpg',
    suggestedAccent: '#B06BFF',
    suggestedTint: 'obsidian',
  },
  {
    id: 'alpine-twilight',
    name: 'Alpine Twilight',
    category: 'Landscape',
    description: 'Misty mountain ridges beneath a calm dusty-plum and warm rose twilight horizon.',
    fileName: 'alpine-twilight.jpg',
    url: './assets/wallpapers/alpine-twilight.jpg',
    suggestedAccent: '#E292B6',
    suggestedTint: 'plum',
  },
  {
    id: 'misty-pine',
    name: 'Misty Pine',
    category: 'Landscape',
    description: 'Desaturated evergreen silhouettes dissolving into cool silver dawn fog.',
    fileName: 'misty-pine.jpg',
    url: './assets/wallpapers/misty-pine.jpg',
    suggestedAccent: '#D4D4DC',
    suggestedTint: 'smoke',
  },
  {
    id: 'brutalist-arch',
    name: 'Brutalist Arch',
    category: 'Architecture',
    description: 'Sculptural dark concrete arches lit by a single warm champagne twilight shaft.',
    fileName: 'brutalist-arch.jpg',
    url: './assets/wallpapers/brutalist-arch.jpg',
    suggestedAccent: '#E5C07B',
    suggestedTint: 'obsidian',
  },
  {
    id: 'nebula-velvet',
    name: 'Nebula Velvet',
    category: 'Gradient',
    description: 'Organic charcoal-to-mauve editorial gradient textured with subtle analog film grain.',
    fileName: 'nebula-velvet.jpg',
    url: './assets/wallpapers/nebula-velvet.jpg',
    suggestedAccent: '#C4B5FD',
    suggestedTint: 'plum',
  },
  {
    id: 'midnight-rain',
    name: 'Midnight Rain',
    category: 'City',
    description: 'Rain-washed rooftop reflections overlooking muted amber bokeh and lavender haze.',
    fileName: 'midnight-rain.jpg',
    url: './assets/wallpapers/midnight-rain.jpg',
    suggestedAccent: '#F2A679',
    suggestedTint: 'smoke',
  },
];

export function findTemplateWallpaperById(id: string): TemplateWallpaper | undefined {
  return TEMPLATE_WALLPAPERS.find((w) => w.id === id);
}
