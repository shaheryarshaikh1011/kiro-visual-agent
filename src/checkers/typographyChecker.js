/**
 * Typography Checker Module
 * Analyzes text readability and typography
 * 
 * Implements:
 * - checkFontSizes() - flag elements below threshold
 * - checkContrast() - use contrast ratio utility
 * - checkLineLengths() - flag lines exceeding max characters
 * 
 * Requirements: 3.1, 3.2, 3.3
 */

const { createIssue } = require('../models/issue');
const { calculateContrastRatio, meetsWcagAA } = require('../models/color');

/**
 * Default thresholds from configuration
 */
const DEFAULT_MIN_FONT_SIZE = 12;
const DEFAULT_MIN_CONTRAST_RATIO = 4.5;
const DEFAULT_MAX_LINE_LENGTH = 80;

/**
 * Check font sizes of text elements
 * Flags text with font size smaller than the threshold as a readability concern
 * 
 * **Validates: Requirements 3.1**
 * WHEN analyzing text elements THEN the Visual_UI_Testing_Agent SHALL flag 
 * text with font size smaller than 12px as a readability concern
 * 
 * @param {Array<import('../models/element').TextElement>} textElements - Array of text elements to check
 * @param {Object} [options] - Configuration options
 * @param {number} [options.minFontSize=12] - Minimum font size threshold in pixels
 * @returns {Array<import('../models/issue').Issue>} Array of font size issues
 */
function checkFontSizes(textElements, options = {}) {
  const minFontSize = options.minFontSize ?? DEFAULT_MIN_FONT_SIZE;
  const issues = [];

  if (!Array.isArray(textElements)) {
    return issues;
  }

  for (const element of textElements) {
    if (!element || typeof element.fontSize !== 'number') {
      continue;
    }

    if (element.fontSize < minFontSize) {
      const issue = createIssue(
        'font-size',
        'warning',
        `Font size ${element.fontSize}px is below the minimum recommended size of ${minFontSize}px`,
        `Increase font size to at least ${minFontSize}px for better readability`,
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
 * Check color contrast of text elements
 * Flags text-background color combinations with contrast ratio below 4.5:1 for normal text
 * 
 * **Validates: Requirements 3.2**
 * WHEN analyzing text contrast THEN the Visual_UI_Testing_Agent SHALL flag 
 * text-background color combinations with contrast ratio below 4.5:1 for normal text
 * 
 * @param {Array<import('../models/element').TextElement>} textElements - Array of text elements to check
 * @param {Object} [options] - Configuration options
 * @param {number} [options.minContrastRatio=4.5] - Minimum contrast ratio threshold
 * @returns {Array<import('../models/issue').Issue>} Array of contrast issues
 */
function checkContrast(textElements, options = {}) {
  const minContrastRatio = options.minContrastRatio ?? DEFAULT_MIN_CONTRAST_RATIO;
  const issues = [];

  if (!Array.isArray(textElements)) {
    return issues;
  }

  for (const element of textElements) {
    if (!element || !element.color || !element.backgroundColor) {
      continue;
    }

    const contrastRatio = calculateContrastRatio(element.color, element.backgroundColor);

    if (contrastRatio < minContrastRatio) {
      const issue = createIssue(
        'contrast',
        'warning',
        `Text contrast ratio ${contrastRatio.toFixed(2)}:1 is below the WCAG AA minimum of ${minContrastRatio}:1`,
        `Increase contrast between text and background colors to at least ${minContrastRatio}:1 for WCAG AA compliance`,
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
 * Check line lengths of text blocks
 * Flags text blocks with line lengths exceeding max characters as a readability concern
 * 
 * **Validates: Requirements 3.3**
 * WHEN analyzing line length THEN the Visual_UI_Testing_Agent SHALL flag 
 * text blocks with line lengths exceeding 80 characters as a readability concern
 * 
 * @param {Array<import('../models/element').TextElement>} textElements - Array of text elements to check
 * @param {Object} [options] - Configuration options
 * @param {number} [options.maxLineLength=80] - Maximum line length threshold in characters
 * @returns {Array<import('../models/issue').Issue>} Array of line length issues
 */
function checkLineLengths(textElements, options = {}) {
  const maxLineLength = options.maxLineLength ?? DEFAULT_MAX_LINE_LENGTH;
  const issues = [];

  if (!Array.isArray(textElements)) {
    return issues;
  }

  for (const element of textElements) {
    if (!element || typeof element.text !== 'string') {
      continue;
    }

    // Split text into lines and check each line's length
    const lines = element.text.split('\n');
    
    for (const line of lines) {
      const lineLength = line.length;
      
      if (lineLength > maxLineLength) {
        const issue = createIssue(
          'line-length',
          'info',
          `Line length of ${lineLength} characters exceeds the recommended maximum of ${maxLineLength} characters`,
          `Break text into shorter lines (max ${maxLineLength} characters) for optimal readability`,
          {
            selector: element.selector,
            coordinates: element.boundingBox
          }
        );
        issues.push(issue);
        // Only report one issue per element to avoid flooding
        break;
      }
    }
  }

  return issues;
}

/**
 * Run all typography checks on text elements
 * 
 * @param {Array<import('../models/element').TextElement>} textElements - Array of text elements to check
 * @param {Object} [options] - Configuration options
 * @param {number} [options.minFontSize=12] - Minimum font size threshold in pixels
 * @param {number} [options.minContrastRatio=4.5] - Minimum contrast ratio threshold
 * @param {number} [options.maxLineLength=80] - Maximum line length threshold in characters
 * @returns {Array<import('../models/issue').Issue>} Array of all typography issues
 */
function checkTypography(textElements, options = {}) {
  const fontSizeIssues = checkFontSizes(textElements, options);
  const contrastIssues = checkContrast(textElements, options);
  const lineLengthIssues = checkLineLengths(textElements, options);

  return [...fontSizeIssues, ...contrastIssues, ...lineLengthIssues];
}

module.exports = {
  checkFontSizes,
  checkContrast,
  checkLineLengths,
  checkTypography,
  DEFAULT_MIN_FONT_SIZE,
  DEFAULT_MIN_CONTRAST_RATIO,
  DEFAULT_MAX_LINE_LENGTH
};
