/**
 * Interactive Element Validator Module
 * Validates interactive elements for usability and accessibility
 * 
 * Implements:
 * - checkTouchTargets() - validate 44x44 minimum size
 * - checkFormLabels() - verify label associations
 * - checkNavigation() - validate link visibility and href
 * 
 * Requirements: 4.1, 4.2, 4.4
 */

const { createIssue } = require('../models/issue');
const { isValidBoundingBox } = require('../models/element');

/**
 * Default minimum touch target size (WCAG 2.5.5)
 */
const DEFAULT_MIN_TOUCH_TARGET = 44;

/**
 * Check touch target sizes of interactive elements
 * Flags buttons and links with dimensions below 44x44 pixels
 * 
 * **Validates: Requirements 4.1**
 * WHEN analyzing interactive elements THEN the Visual_UI_Testing_Agent SHALL 
 * verify that buttons and links have a minimum touch target size of 44x44 pixels
 * 
 * **Property 8: Touch Target Size Validation**
 * For any interactive element (button, link) with width < 44px OR height < 44px,
 * the interactive validator SHALL report a touch target issue.
 * 
 * @param {Array<import('../models/element').ElementInfo>} interactiveElements - Array of interactive elements
 * @param {Object} [options] - Configuration options
 * @param {number} [options.minTouchTarget=44] - Minimum touch target size in pixels
 * @returns {Array<import('../models/issue').Issue>} Array of touch target issues
 */
function checkTouchTargets(interactiveElements, options = {}) {
  const minTouchTarget = options.minTouchTarget ?? DEFAULT_MIN_TOUCH_TARGET;
  const issues = [];

  if (!Array.isArray(interactiveElements)) {
    return issues;
  }

  for (const element of interactiveElements) {
    if (!element || !element.boundingBox) {
      continue;
    }

    if (!isValidBoundingBox(element.boundingBox)) {
      continue;
    }

    const { width, height } = element.boundingBox;
    const isTooSmall = width < minTouchTarget || height < minTouchTarget;

    if (isTooSmall) {
      const selector = element.selector || 'unknown';
      const dimensions = `${width}x${height}`;
      
      const issue = createIssue(
        'touch-target',
        'warning',
        `Interactive element "${selector}" has touch target size of ${dimensions}px, below the minimum ${minTouchTarget}x${minTouchTarget}px`,
        `Increase the clickable area to at least ${minTouchTarget}x${minTouchTarget}px for better touch accessibility. Consider adding padding or increasing the element size.`,
        {
          selector: selector,
          coordinates: element.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}


/**
 * Check form input labels
 * Verifies that all form inputs have associated visible labels
 * 
 * **Validates: Requirements 4.2**
 * WHEN analyzing forms THEN the Visual_UI_Testing_Agent SHALL 
 * verify that all form inputs have associated visible labels
 * 
 * **Property 9: Form Label Association**
 * For any form input element, the interactive validator SHALL verify the presence 
 * of an associated label (via `for` attribute matching input `id`, or wrapping label element). 
 * Missing labels SHALL generate an issue.
 * 
 * @param {Array<import('../models/element').FormElement>} formElements - Array of form elements
 * @returns {Array<import('../models/issue').Issue>} Array of form label issues
 */
function checkFormLabels(formElements) {
  const issues = [];

  if (!Array.isArray(formElements)) {
    return issues;
  }

  for (const element of formElements) {
    if (!element) {
      continue;
    }

    // Check if the form element has an associated label
    if (!element.hasLabel) {
      const selector = element.selector || element.id || element.name || 'unknown';
      const inputType = element.type || 'input';
      
      const issue = createIssue(
        'form-label',
        'warning',
        `Form ${inputType} "${selector}" does not have an associated label`,
        'Add a visible label element associated with this input using the "for" attribute matching the input\'s "id", or wrap the input in a label element.',
        {
          selector: selector,
          coordinates: element.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Check navigation links
 * Verifies that navigation links are visible and have valid href attributes
 * 
 * **Validates: Requirements 4.4**
 * WHEN analyzing navigation THEN the Visual_UI_Testing_Agent SHALL 
 * verify that navigation links are reachable and visible
 * 
 * **Property 10: Navigation Link Validation**
 * For any navigation link element, the validator SHALL verify the element is 
 * visible (isVisible === true) and has a non-empty href attribute. 
 * Invalid links SHALL generate an issue.
 * 
 * @param {Array<import('../models/element').ElementInfo>} navElements - Array of navigation elements
 * @returns {Array<import('../models/issue').Issue>} Array of navigation issues
 */
function checkNavigation(navElements) {
  const issues = [];

  if (!Array.isArray(navElements)) {
    return issues;
  }

  for (const element of navElements) {
    if (!element) {
      continue;
    }

    const selector = element.selector || 'unknown';
    const href = element.attributes?.href;
    const isVisible = element.isVisible !== false; // Default to visible if not specified

    // Check visibility
    if (!isVisible) {
      const issue = createIssue(
        'navigation',
        'warning',
        `Navigation link "${selector}" is not visible to users`,
        'Ensure navigation links are visible. Check CSS properties like display, visibility, and opacity.',
        {
          selector: selector,
          coordinates: element.boundingBox
        }
      );
      issues.push(issue);
    }

    // Check for valid href
    if (!href || href.trim() === '' || href === '#') {
      const issue = createIssue(
        'navigation',
        'warning',
        `Navigation link "${selector}" has missing or invalid href attribute`,
        'Add a valid href attribute to the link. Use meaningful URLs or fragment identifiers for navigation.',
        {
          selector: selector,
          coordinates: element.boundingBox
        }
      );
      issues.push(issue);
    }
  }

  return issues;
}

/**
 * Run all interactive element checks
 * 
 * @param {Object} elements - Elements to check
 * @param {Array<import('../models/element').ElementInfo>} elements.interactiveElements - Interactive elements (buttons, links)
 * @param {Array<import('../models/element').FormElement>} elements.formElements - Form input elements
 * @param {Array<import('../models/element').ElementInfo>} elements.navElements - Navigation link elements
 * @param {Object} [options] - Configuration options
 * @param {number} [options.minTouchTarget=44] - Minimum touch target size in pixels
 * @returns {Array<import('../models/issue').Issue>} Array of all interactive element issues
 */
function validateInteractiveElements(elements, options = {}) {
  const touchTargetIssues = checkTouchTargets(elements.interactiveElements || [], options);
  const formLabelIssues = checkFormLabels(elements.formElements || []);
  const navigationIssues = checkNavigation(elements.navElements || []);

  return [...touchTargetIssues, ...formLabelIssues, ...navigationIssues];
}

module.exports = {
  checkTouchTargets,
  checkFormLabels,
  checkNavigation,
  validateInteractiveElements,
  DEFAULT_MIN_TOUCH_TARGET
};
