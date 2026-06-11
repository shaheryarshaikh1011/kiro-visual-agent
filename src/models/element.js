/**
 * Element data models
 * Represents DOM elements extracted for analysis
 */

/**
 * @typedef {Object} BoundingBox
 * @property {number} x
 * @property {number} y
 * @property {number} width
 * @property {number} height
 */

/**
 * @typedef {Object} ComputedStyles
 * @property {string} display
 * @property {string} visibility
 * @property {string} position
 * @property {string} overflow
 */

/**
 * @typedef {Object} ElementInfo
 * @property {string} selector - CSS selector
 * @property {string} tagName - HTML tag name
 * @property {BoundingBox} boundingBox - Element position and size
 * @property {ComputedStyles} computedStyles - Relevant CSS properties
 * @property {Object<string, string>} attributes - HTML attributes
 * @property {boolean} isVisible - Whether element is visible
 * @property {boolean} isInteractive - Whether element is interactive
 */

/**
 * @typedef {Object} TextElement
 * @extends ElementInfo
 * @property {string} text - Text content
 * @property {number} fontSize - Font size in pixels
 * @property {string} fontFamily - Font family
 * @property {import('./color').Color} color - Text color
 * @property {import('./color').Color} backgroundColor - Background color
 * @property {number} lineHeight - Line height in pixels
 * @property {boolean} isTruncated - Whether text is truncated
 */

/**
 * @typedef {Object} ImageElement
 * @extends ElementInfo
 * @property {string} src - Image source URL
 * @property {string} alt - Alt text (may be empty)
 * @property {boolean} hasAlt - Whether alt attribute exists
 */

/**
 * @typedef {Object} HeadingElement
 * @extends ElementInfo
 * @property {number} level - Heading level (1-6)
 * @property {string} text - Heading text content
 */

/**
 * @typedef {Object} FormElement
 * @extends ElementInfo
 * @property {string} type - Input type
 * @property {string} name - Input name
 * @property {string} id - Input ID
 * @property {boolean} hasLabel - Whether input has associated label
 * @property {string} [labelText] - Associated label text
 */

/**
 * Creates a basic element info object
 * @param {string} selector
 * @param {string} tagName
 * @param {BoundingBox} boundingBox
 * @param {Object} [options]
 * @returns {ElementInfo}
 */
function createElementInfo(selector, tagName, boundingBox, options = {}) {
  return {
    selector,
    tagName: tagName.toLowerCase(),
    boundingBox,
    computedStyles: options.computedStyles || {},
    attributes: options.attributes || {},
    isVisible: options.isVisible !== false,
    isInteractive: options.isInteractive || false
  };
}

/**
 * Creates a text element
 * @param {ElementInfo} base
 * @param {Object} textProps
 * @returns {TextElement}
 */
function createTextElement(base, textProps) {
  return {
    ...base,
    text: textProps.text || '',
    fontSize: textProps.fontSize || 16,
    fontFamily: textProps.fontFamily || 'sans-serif',
    color: textProps.color,
    backgroundColor: textProps.backgroundColor,
    lineHeight: textProps.lineHeight || textProps.fontSize * 1.2,
    isTruncated: textProps.isTruncated || false
  };
}

/**
 * Creates an image element
 * @param {ElementInfo} base
 * @param {Object} imgProps
 * @returns {ImageElement}
 */
function createImageElement(base, imgProps) {
  return {
    ...base,
    src: imgProps.src || '',
    alt: imgProps.alt || '',
    hasAlt: imgProps.hasAlt !== undefined ? imgProps.hasAlt : (imgProps.alt !== undefined)
  };
}

/**
 * Creates a heading element
 * @param {ElementInfo} base
 * @param {number} level
 * @param {string} text
 * @returns {HeadingElement}
 */
function createHeadingElement(base, level, text) {
  return {
    ...base,
    level: Math.max(1, Math.min(6, level)),
    text
  };
}

/**
 * Creates a form element
 * @param {ElementInfo} base
 * @param {Object} formProps
 * @returns {FormElement}
 */
function createFormElement(base, formProps) {
  return {
    ...base,
    type: formProps.type || 'text',
    name: formProps.name || '',
    id: formProps.id || '',
    hasLabel: formProps.hasLabel || false,
    labelText: formProps.labelText
  };
}

/**
 * Validates a bounding box
 * @param {BoundingBox} box
 * @returns {boolean}
 */
function isValidBoundingBox(box) {
  return (
    box &&
    typeof box.x === 'number' &&
    typeof box.y === 'number' &&
    typeof box.width === 'number' &&
    typeof box.height === 'number' &&
    box.width >= 0 &&
    box.height >= 0
  );
}

/**
 * Checks if two bounding boxes overlap
 * @param {BoundingBox} box1
 * @param {BoundingBox} box2
 * @returns {boolean}
 */
function boxesOverlap(box1, box2) {
  return !(
    box1.x + box1.width <= box2.x ||
    box2.x + box2.width <= box1.x ||
    box1.y + box1.height <= box2.y ||
    box2.y + box2.height <= box1.y
  );
}

/**
 * Checks if an element overflows viewport
 * @param {BoundingBox} box
 * @param {import('./viewport').Viewport} viewport
 * @returns {boolean}
 */
function overflowsViewport(box, viewport) {
  return (
    box.x + box.width > viewport.width ||
    box.y + box.height > viewport.height
  );
}

module.exports = {
  createElementInfo,
  createTextElement,
  createImageElement,
  createHeadingElement,
  createFormElement,
  isValidBoundingBox,
  boxesOverlap,
  overflowsViewport
};
