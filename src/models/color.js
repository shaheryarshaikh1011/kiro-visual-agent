/**
 * Color data model
 * Represents RGB color values for contrast calculations
 */

/**
 * @typedef {Object} Color
 * @property {number} r - Red component (0-255)
 * @property {number} g - Green component (0-255)
 * @property {number} b - Blue component (0-255)
 * @property {number} a - Alpha component (0-1)
 */

/**
 * Creates a color object
 * @param {number} r - Red (0-255)
 * @param {number} g - Green (0-255)
 * @param {number} b - Blue (0-255)
 * @param {number} [a=1] - Alpha (0-1)
 * @returns {Color}
 */
function createColor(r, g, b, a = 1) {
  return {
    r: Math.max(0, Math.min(255, Math.round(r))),
    g: Math.max(0, Math.min(255, Math.round(g))),
    b: Math.max(0, Math.min(255, Math.round(b))),
    a: Math.max(0, Math.min(1, a))
  };
}

/**
 * Validates a color object
 * @param {Color} color
 * @returns {boolean}
 */
function isValidColor(color) {
  if (!color) return false;
  
  return (
    typeof color.r === 'number' &&
    color.r >= 0 &&
    color.r <= 255 &&
    typeof color.g === 'number' &&
    color.g >= 0 &&
    color.g <= 255 &&
    typeof color.b === 'number' &&
    color.b >= 0 &&
    color.b <= 255 &&
    typeof color.a === 'number' &&
    color.a >= 0 &&
    color.a <= 1
  );
}

/**
 * Parses a CSS color string to a Color object
 * Supports: #RGB, #RRGGBB, rgb(), rgba()
 * @param {string} colorStr
 * @returns {Color|null}
 */
function parseColor(colorStr) {
  if (!colorStr || typeof colorStr !== 'string') return null;

  const str = colorStr.trim().toLowerCase();

  // Hex format
  if (str.startsWith('#')) {
    return parseHexColor(str);
  }

  // RGB/RGBA format
  if (str.startsWith('rgb')) {
    return parseRgbColor(str);
  }

  return null;
}

/**
 * Parses hex color
 * @param {string} hex
 * @returns {Color|null}
 */
function parseHexColor(hex) {
  let r, g, b;

  if (hex.length === 4) {
    // #RGB
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    // #RRGGBB
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  } else {
    return null;
  }

  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;

  return createColor(r, g, b, 1);
}

/**
 * Parses rgb/rgba color
 * @param {string} rgb
 * @returns {Color|null}
 */
function parseRgbColor(rgb) {
  const match = rgb.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/);
  
  if (!match) return null;

  const r = parseInt(match[1], 10);
  const g = parseInt(match[2], 10);
  const b = parseInt(match[3], 10);
  const a = match[4] !== undefined ? parseFloat(match[4]) : 1;

  if (isNaN(r) || isNaN(g) || isNaN(b) || isNaN(a)) return null;

  return createColor(r, g, b, a);
}

/**
 * Converts a color to hex string
 * @param {Color} color
 * @returns {string}
 */
function toHex(color) {
  const r = color.r.toString(16).padStart(2, '0');
  const g = color.g.toString(16).padStart(2, '0');
  const b = color.b.toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

/**
 * Calculates the relative luminance of a color according to WCAG 2.1
 * Formula: L = 0.2126 * R + 0.7152 * G + 0.0722 * B
 * Where R, G, B are linearized values (gamma corrected)
 * @see https://www.w3.org/WAI/GL/wiki/Relative_luminance
 * @param {Color} color
 * @returns {number} Relative luminance (0-1)
 */
function calculateRelativeLuminance(color) {
  // Convert 8-bit RGB to sRGB (0-1 range)
  const sR = color.r / 255;
  const sG = color.g / 255;
  const sB = color.b / 255;

  // Apply gamma correction (linearize)
  // If value <= 0.04045, divide by 12.92
  // Otherwise, apply ((value + 0.055) / 1.055) ^ 2.4
  const linearize = (value) => {
    if (value <= 0.04045) {
      return value / 12.92;
    }
    return Math.pow((value + 0.055) / 1.055, 2.4);
  };

  const R = linearize(sR);
  const G = linearize(sG);
  const B = linearize(sB);

  // Calculate luminance using WCAG coefficients
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Calculates the contrast ratio between two colors according to WCAG 2.1
 * Formula: (L1 + 0.05) / (L2 + 0.05) where L1 is the lighter color
 * @see https://www.w3.org/WAI/GL/wiki/Contrast_ratio
 * @param {Color} foreground - The foreground (text) color
 * @param {Color} background - The background color
 * @returns {number} Contrast ratio (1-21)
 */
function calculateContrastRatio(foreground, background) {
  const L1 = calculateRelativeLuminance(foreground);
  const L2 = calculateRelativeLuminance(background);

  // Ensure L1 is the lighter luminance (higher value)
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);

  // Apply WCAG contrast ratio formula
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Checks if a contrast ratio meets WCAG AA requirements
 * Normal text (< 18pt or < 14pt bold): 4.5:1
 * Large text (>= 18pt or >= 14pt bold): 3:1
 * @param {number} ratio - The contrast ratio
 * @param {boolean} [isLargeText=false] - Whether the text is large
 * @returns {boolean}
 */
function meetsWcagAA(ratio, isLargeText = false) {
  const threshold = isLargeText ? 3 : 4.5;
  return ratio >= threshold;
}

/**
 * Checks if a contrast ratio meets WCAG AAA requirements
 * Normal text: 7:1
 * Large text: 4.5:1
 * @param {number} ratio - The contrast ratio
 * @param {boolean} [isLargeText=false] - Whether the text is large
 * @returns {boolean}
 */
function meetsWcagAAA(ratio, isLargeText = false) {
  const threshold = isLargeText ? 4.5 : 7;
  return ratio >= threshold;
}

module.exports = {
  createColor,
  isValidColor,
  parseColor,
  parseHexColor,
  parseRgbColor,
  toHex,
  calculateRelativeLuminance,
  calculateContrastRatio,
  meetsWcagAA,
  meetsWcagAAA
};
