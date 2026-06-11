/**
 * Screenshot data model
 * Represents a captured screenshot with metadata
 */

const { v4: uuidv4 } = require('crypto');

/**
 * @typedef {Object} Screenshot
 * @property {string} id - Unique identifier
 * @property {string} url - Source URL
 * @property {import('./viewport').Viewport} viewport - Viewport dimensions
 * @property {Buffer} buffer - Image data
 * @property {Date} timestamp - Capture time
 * @property {string} [path] - Optional file path
 */

/**
 * Creates a screenshot object
 * @param {string} url - Source URL
 * @param {import('./viewport').Viewport} viewport - Viewport used
 * @param {Buffer} buffer - Image data
 * @param {string} [path] - Optional file path
 * @returns {Screenshot}
 */
function createScreenshot(url, viewport, buffer, path = null) {
  return {
    id: generateId(),
    url,
    viewport,
    buffer,
    timestamp: new Date(),
    path
  };
}

/**
 * Generates a unique ID
 * @returns {string}
 */
function generateId() {
  return `screenshot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Validates a screenshot object
 * @param {Screenshot} screenshot
 * @returns {boolean}
 */
function isValidScreenshot(screenshot) {
  if (!screenshot) return false;
  
  return (
    typeof screenshot.id === 'string' &&
    typeof screenshot.url === 'string' &&
    screenshot.viewport &&
    screenshot.buffer instanceof Buffer &&
    screenshot.timestamp instanceof Date
  );
}

module.exports = {
  createScreenshot,
  generateId,
  isValidScreenshot
};
