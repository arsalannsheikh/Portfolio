export type PaletteId = '0' | '1' | '2';

export interface PaletteDefinition {
  id: PaletteId;
  name: string;
  description: string;
  three: {
    fromHex: string;
    midHex: string;
    toHex: string;
    coreHex: string;
    wireHex: string;
  };
}

export const PALETTES: Record<PaletteId, PaletteDefinition> = {
  '0': {
    id: '0',
    name: 'Nebula Signal',
    description: 'Deep space base with electric violet, cyan, and warm amber core',
    three: {
      fromHex: '#7C5CFF',
      midHex: '#22D3EE',
      toHex: '#FFB020',
      coreHex: '#FFB020',
      wireHex: '#A5B4FC',
    },
  },
  '1': {
    id: '1',
    name: 'Solar Flare',
    description: 'Obsidian plum void with warm amber, coral rose, and magenta bloom',
    three: {
      fromHex: '#C026D3',
      midHex: '#FF4D6D',
      toHex: '#FFB020',
      coreHex: '#FFE49E',
      wireHex: '#F9A8D4',
    },
  },
  '2': {
    id: '2',
    name: 'Deep Aurora',
    description: 'Abyssal midnight with emerald, electric cyan, and cobalt glow',
    three: {
      fromHex: '#3B82F6',
      midHex: '#22D3EE',
      toHex: '#34D399',
      coreHex: '#A5F3FC',
      wireHex: '#6EE7B7',
    },
  },
};

export function parsePaletteParam(value: string | null): PaletteId {
  if (value === '0' || value === '1' || value === '2') {
    return value;
  }
  return '2';
}
