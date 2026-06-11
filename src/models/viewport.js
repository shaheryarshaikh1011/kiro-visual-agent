/**
 * Viewport data model
 * Represents browser viewport dimensions for screenshot capture
 */

/**
 * @typedef {Object} Viewport
 * @property {string} name - Name identifier (e.g., 'mobile', 'tablet', 'desktop')
 * @property {number} width - Viewport width in pixels
 * @property {number} height - Viewport height in pixels
 */

const DEFAULT_VIEWPORTS = [
  { name: 'mobile', width: 375, height: 667 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 }
];

/**
 * Creates a viewport object
 * @param {string} name - Viewport name
 * @param {number} width - Width in pixels
 * @param {number} height - Height in pixels
 * @returns {Viewport}
 */
function createViewport(name, width, height) {
  return { name, width, height };
}

/**
 * Validates a viewport object
 * @param {Viewport} viewport
 * @returns {boolean}
 */
function isValidViewport(viewport) {
  if (!viewport) return false;
  
  return (
    typeof viewport.name === 'string' &&
    viewport.name.length > 0 &&
    typeof viewport.width === 'number' &&
    viewport.width > 0 &&
    typeof viewport.height === 'number' &&
    viewport.height > 0
  );
}

module.exports = {
  DEFAULT_VIEWPORTS,
  createViewport,
  isValidViewport
};
