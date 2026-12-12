// Colour names an admin can type, with the swatch each one gets when no hex has been picked.
export const COLOUR_PRESETS = {
  black: '#151919',
  white: '#f5f5f5',
  grey: '#7b8178',
  gray: '#7b8178',
  graphite: '#3a3f44',
  silver: '#b8bcc0',
  navy: '#203552',
  blue: '#2563eb',
  red: '#b62223',
  maroon: '#7a1f2b',
  orange: '#f97316',
  yellow: '#eab308',
  lime: '#9cff00',
  green: '#4c7b2a',
  olive: '#6b6b2a',
  khaki: '#b5a36a',
  tan: '#c2a36b',
  sand: '#d8c8a0',
  brown: '#61422c',
};

export const FALLBACK_COLOUR = '#5d655c';

const HEX = /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i;

export const isHexColour = (value) => HEX.test(String(value || '').trim());

// Expands #abc to #aabbcc so <input type="color"> accepts it.
export const normaliseHex = (value) => {
  const hex = String(value || '').trim().toLowerCase();
  if (!isHexColour(hex)) return '';
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
};

// The picked hex wins, then a hex typed as the name, then the preset for the name, then grey.
export const resolveColour = (name, hex) => normaliseHex(hex)
  || normaliseHex(name)
  || COLOUR_PRESETS[String(name || '').trim().toLowerCase()]
  || FALLBACK_COLOUR;

export const presetHex = (name) => COLOUR_PRESETS[String(name || '').trim().toLowerCase()] || '';
