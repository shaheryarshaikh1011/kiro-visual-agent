/**
 * Accessibility Checker Module
 * Performs accessibility compliance checks
 * 
 * Implements:
 * - checkImageAltText() - flag missing alt attributes
 * - checkHeadingHierarchy() - validate h1-h6 order
 * - checkAriaLabels() - validate ARIA label presence
 * 
 * Requirements: 5.1, 5.2, 5.4
 */

const { createIssue } = require('../models/issue');

/**
 * ARIA roles that require accessible names (labels)
 * These roles should have aria-label or aria-labelledby attributes
 */
const ROLES_REQUIRING_LABELS = [
  'button',
  'link',
  'img',
  'checkbox',
  'radio',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'tabpanel',
  'dialog',
  'alertdialog',
  'menu',
  'menubar',
  'listbox',
  'combobox',
  'tree',
  'treegrid',
  'grid',
  'region',
  'navigation',
  'main',
  'search',
  'form'
];

/**
 * Check image alt text
 * Flags images without alt text attributes
 * 
 * **Validates: Requirements 5.1**
 * WHEN analyzing images THEN the Visual_UI_Testing_Agent SHALL flag images 
 * without alt text attributes
 * 
 * @param {Array<import('../models/element').ImageElement>} images - Array of image elements to check
 * @returns {Array<import('../models/issue').Issue>} Array of alt text issues
 */
function checkImageAltText(images) {
  const issues = [];

  if (!Array.isArray(images)) {
    return issues;
  }

  for (const image of images) {
    if (!image) {
      continue;
    }

    // Check if alt attribute exists and is non-empty
    const hasValidAlt = image.hasAlt === true && 
      typeof image.alt === 'string' && 
      image.alt.trim() !== '';

    if (!hasValidAlt) {
      const issue = createIssue(
        'alt-text',
        'critical',
        `Image is missing alt text attribute or has empty alt text`,
        'Add descriptive alt text to the image for screen reader users. If the image is decorative, use alt="" with role="presentation"',
        {
          selector: image.selector,
          coordinates: image.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Check heading hierarchy
 * Validates that heading levels do not skip (e.g., h1 followed by h3 without h2)
 * 
 * **Validates: Requirements 5.2**
 * WHEN analyzing page structure THEN the Visual_UI_Testing_Agent SHALL verify 
 * proper heading hierarchy (h1 through h6 in order)
 * 
 * @param {Array<import('../models/element').HeadingElement>} headings - Array of heading elements in document order
 * @returns {Array<import('../models/issue').Issue>} Array of heading hierarchy issues
 */
function checkHeadingHierarchy(headings) {
  const issues = [];

  if (!Array.isArray(headings) || headings.length === 0) {
    return issues;
  }

  // Filter out invalid headings
  const validHeadings = headings.filter(h => 
    h && typeof h.level === 'number' && h.level >= 1 && h.level <= 6
  );

  if (validHeadings.length === 0) {
    return issues;
  }

  // Check for skipped heading levels
  for (let i = 1; i < validHeadings.length; i++) {
    const prevHeading = validHeadings[i - 1];
    const currentHeading = validHeadings[i];

    // A heading level can stay the same, increase by 1, or decrease to any level
    // But it should not increase by more than 1
    if (currentHeading.level > prevHeading.level + 1) {
      const skippedLevels = [];
      for (let level = prevHeading.level + 1; level < currentHeading.level; level++) {
        skippedLevels.push(`h${level}`);
      }

      const issue = createIssue(
        'heading-hierarchy',
        'warning',
        `Heading hierarchy skips level(s): h${prevHeading.level} is followed by h${currentHeading.level}, skipping ${skippedLevels.join(', ')}`,
        `Add the missing heading level(s) (${skippedLevels.join(', ')}) or adjust the heading level to maintain proper hierarchy`,
        {
          selector: currentHeading.selector,
          coordinates: currentHeading.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Check ARIA labels
 * Validates that elements with ARIA roles that require labels have proper aria-label or aria-labelledby
 * 
 * **Validates: Requirements 5.4**
 * WHEN analyzing ARIA usage THEN the Visual_UI_Testing_Agent SHALL flag incorrect 
 * or missing ARIA labels on dynamic content
 * 
 * @param {Array<import('../models/element').ElementInfo>} elements - Array of elements to check
 * @returns {Array<import('../models/issue').Issue>} Array of ARIA label issues
 */
function checkAriaLabels(elements) {
  const issues = [];

  if (!Array.isArray(elements)) {
    return issues;
  }

  for (const element of elements) {
    if (!element || !element.attributes) {
      continue;
    }

    const role = element.attributes.role;
    
    // Skip elements without explicit roles
    if (!role || typeof role !== 'string') {
      continue;
    }

    const normalizedRole = role.toLowerCase().trim();

    // Check if this role requires a label
    if (!ROLES_REQUIRING_LABELS.includes(normalizedRole)) {
      continue;
    }

    // Check for aria-label or aria-labelledby
    const hasAriaLabel = element.attributes['aria-label'] && 
      typeof element.attributes['aria-label'] === 'string' && 
      element.attributes['aria-label'].trim() !== '';

    const hasAriaLabelledBy = element.attributes['aria-labelledby'] && 
      typeof element.attributes['aria-labelledby'] === 'string' && 
      element.attributes['aria-labelledby'].trim() !== '';

    if (!hasAriaLabel && !hasAriaLabelledBy) {
      const issue = createIssue(
        'aria-label',
        'warning',
        `Element with role="${role}" is missing an accessible name (aria-label or aria-labelledby)`,
        `Add aria-label or aria-labelledby attribute to provide an accessible name for screen reader users`,
        {
          selector: element.selector,
          coordinates: element.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Run all accessibility checks
 * 
 * @param {Object} dom - DOM snapshot containing images, headings, and elements
 * @param {Array<import('../models/element').ImageElement>} dom.images - Image elements
 * @param {Array<import('../models/element').HeadingElement>} dom.headings - Heading elements
 * @param {Array<import('../models/element').ElementInfo>} dom.elements - All elements
 * @returns {Array<import('../models/issue').Issue>} Array of all accessibility issues
 */
function checkAccessibility(dom) {
  const altTextIssues = checkImageAltText(dom?.images);
  const headingIssues = checkHeadingHierarchy(dom?.headings);
  const ariaIssues = checkAriaLabels(dom?.elements);

  return [...altTextIssues, ...headingIssues, ...ariaIssues];
}

module.exports = {
  checkImageAltText,
  checkHeadingHierarchy,
  checkAriaLabels,
  checkAccessibility,
  ROLES_REQUIRING_LABELS
};
