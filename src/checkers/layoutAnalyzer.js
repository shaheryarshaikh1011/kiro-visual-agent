/**
 * Layout Analyzer Module
 * Detects visual layout issues including overlaps and overflows
 * 
 * Implements:
 * - detectOverlaps() - find all overlapping element pairs
 * - detectOverflows() - find elements exceeding viewport
 * 
 * Requirements: 2.1, 2.2, 2.4
 */

const { createIssue } = require('../models/issue');
const { boxesOverlap, overflowsViewport, isValidBoundingBox } = require('../models/element');

/**
 * Checks if two bounding boxes geometrically intersect (overlap)
 * Two boxes overlap if they share any interior area (not just touching edges)
 * 
 * @param {import('../models/element').BoundingBox} box1 - First bounding box
 * @param {import('../models/element').BoundingBox} box2 - Second bounding box
 * @returns {boolean} True if boxes overlap
 */
function boxesIntersect(box1, box2) {
  // Boxes overlap if there is overlap in both x and y axes
  // They don't overlap if one is completely to the left, right, above, or below the other
  const noOverlapX = box1.x + box1.width <= box2.x || box2.x + box2.width <= box1.x;
  const noOverlapY = box1.y + box1.height <= box2.y || box2.y + box2.height <= box1.y;
  
  return !noOverlapX && !noOverlapY;
}

/**
 * Detect overlapping elements in a list
 * Returns issues for all pairs of elements that geometrically intersect
 * 
 * **Validates: Requirements 2.1**
 * WHEN analyzing a captured screenshot THEN the Visual_UI_Testing_Agent SHALL 
 * detect overlapping elements and report their locations
 * 
 * **Property 2: Overlap Detection Accuracy**
 * For any two element bounding boxes where the boxes geometrically intersect,
 * the layout analyzer SHALL report an overlap issue containing both element selectors.
 * 
 * @param {Array<import('../models/element').ElementInfo>} elements - Array of elements to check
 * @returns {Array<import('../models/issue').Issue>} Array of overlap issues
 */
function detectOverlaps(elements) {
  const issues = [];

  if (!Array.isArray(elements) || elements.length < 2) {
    return issues;
  }

  // Check each pair of elements for overlap
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const elem1 = elements[i];
      const elem2 = elements[j];

      // Skip if elements don't have valid bounding boxes
      if (!elem1?.boundingBox || !elem2?.boundingBox) {
        continue;
      }

      if (!isValidBoundingBox(elem1.boundingBox) || !isValidBoundingBox(elem2.boundingBox)) {
        continue;
      }

      // Check if bounding boxes intersect
      if (boxesIntersect(elem1.boundingBox, elem2.boundingBox)) {
        const selector1 = elem1.selector || `element-${i}`;
        const selector2 = elem2.selector || `element-${j}`;

        const issue = createIssue(
          'overlap',
          'warning',
          `Elements "${selector1}" and "${selector2}" overlap`,
          'Review element positioning to prevent visual overlap. Consider adjusting z-index, position, or layout.',
          {
            selector: `${selector1}, ${selector2}`,
            coordinates: elem1.boundingBox
          }
        );
        issues.push(issue);
      }
    }
  }

  return issues;
}

/**
 * Detect elements that overflow the viewport
 * Returns issues for elements whose bounding box extends beyond viewport boundaries
 * 
 * **Validates: Requirements 2.2**
 * WHEN analyzing layout THEN the Visual_UI_Testing_Agent SHALL identify elements 
 * that overflow their containers or the viewport
 * 
 * **Property 3: Overflow Detection Accuracy**
 * For any element bounding box that extends beyond the viewport boundaries 
 * (x + width > viewport.width OR y + height > viewport.height), 
 * the layout analyzer SHALL report an overflow issue.
 * 
 * @param {Array<import('../models/element').ElementInfo>} elements - Array of elements to check
 * @param {import('../models/viewport').Viewport} viewport - Viewport dimensions
 * @returns {Array<import('../models/issue').Issue>} Array of overflow issues
 */
function detectOverflows(elements, viewport) {
  const issues = [];

  if (!Array.isArray(elements)) {
    return issues;
  }

  if (!viewport || typeof viewport.width !== 'number' || typeof viewport.height !== 'number') {
    return issues;
  }

  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];

    if (!element?.boundingBox) {
      continue;
    }

    if (!isValidBoundingBox(element.boundingBox)) {
      continue;
    }

    const box = element.boundingBox;
    const overflowsRight = box.x + box.width > viewport.width;
    const overflowsBottom = box.y + box.height > viewport.height;

    if (overflowsRight || overflowsBottom) {
      const selector = element.selector || `element-${i}`;
      const overflowDirection = [];
      
      if (overflowsRight) {
        overflowDirection.push('right');
      }
      if (overflowsBottom) {
        overflowDirection.push('bottom');
      }

      const issue = createIssue(
        'overflow',
        'warning',
        `Element "${selector}" overflows viewport to the ${overflowDirection.join(' and ')}`,
        'Ensure element fits within viewport boundaries. Consider using responsive design techniques or overflow handling.',
        {
          selector: selector,
          coordinates: box
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Run all layout checks on elements
 * 
 * @param {Array<import('../models/element').ElementInfo>} elements - Array of elements to check
 * @param {import('../models/viewport').Viewport} viewport - Viewport dimensions
 * @returns {Array<import('../models/issue').Issue>} Array of all layout issues
 */
function analyzeLayout(elements, viewport) {
  const overlapIssues = detectOverlaps(elements);
  const overflowIssues = detectOverflows(elements, viewport);

  return [...overlapIssues, ...overflowIssues];
}

module.exports = {
  boxesIntersect,
  detectOverlaps,
  detectOverflows,
  analyzeLayout
};
