/**
 * Analysis Engine Module
 * Coordinates all analysis checks and aggregates results
 * 
 * Implements:
 * - analyze() - orchestrate all checkers
 * - runCheck() - run individual check types
 * - Aggregate results from all analyzers
 * 
 * Requirements: 2.1, 2.2, 3.1, 3.2, 4.1, 5.1
 */

const { detectOverlaps, detectOverflows, analyzeLayout } = require('../checkers/layoutAnalyzer');
const { checkFontSizes, checkContrast, checkLineLengths, checkTypography } = require('../checkers/typographyChecker');
const { checkTouchTargets, checkFormLabels, checkNavigation, validateInteractiveElements } = require('../checkers/interactiveValidator');
const { checkImageAltText, checkHeadingHierarchy, checkAriaLabels, checkAccessibility } = require('../checkers/accessibilityChecker');

/**
 * Check types supported by the analysis engine
 * @typedef {'layout' | 'typography' | 'interactive' | 'accessibility'} CheckType
 */
const CHECK_TYPES = ['layout', 'typography', 'interactive', 'accessibility'];

/**
 * @typedef {Object} AnalysisData
 * @property {Array<import('../models/element').ElementInfo>} [elements] - All elements
 * @property {Array<import('../models/element').TextElement>} [textElements] - Text elements
 * @property {Array<import('../models/element').ElementInfo>} [interactiveElements] - Interactive elements
 * @property {Array<import('../models/element').FormElement>} [formElements] - Form elements
 * @property {Array<import('../models/element').ElementInfo>} [navElements] - Navigation elements
 * @property {Array<import('../models/element').ImageElement>} [images] - Image elements
 * @property {Array<import('../models/element').HeadingElement>} [headings] - Heading elements
 */

/**
 * @typedef {Object} AnalysisConfig
 * @property {import('../models/viewport').Viewport} viewport - Viewport dimensions
 * @property {Object} [thresholds] - Threshold values for checks
 * @property {number} [thresholds.minFontSize] - Minimum font size in pixels
 * @property {number} [thresholds.minContrastRatio] - Minimum contrast ratio
 * @property {number} [thresholds.maxLineLength] - Maximum line length in characters
 * @property {number} [thresholds.minTouchTarget] - Minimum touch target size in pixels
 * @property {Object} [checks] - Which checks to run
 * @property {boolean} [checks.layout] - Run layout checks
 * @property {boolean} [checks.typography] - Run typography checks
 * @property {boolean} [checks.interactive] - Run interactive checks
 * @property {boolean} [checks.accessibility] - Run accessibility checks
 * @property {string[]} [excludeSelectors] - Selectors to exclude from analysis
 */

/**
 * @typedef {Object} AnalysisResult
 * @property {Array<import('../models/issue').Issue>} issues - All detected issues
 * @property {Object} metrics - Page metrics
 * @property {number} metrics.totalElements - Total number of elements analyzed
 * @property {number} metrics.issuesByType - Issues grouped by type
 * @property {Date} timestamp - When analysis was performed
 * @property {import('../models/viewport').Viewport} viewport - Viewport used for analysis
 */

/**
 * Filters elements by exclusion selectors
 * 
 * @param {Array<Object>} elements - Elements to filter
 * @param {string[]} excludeSelectors - Selectors to exclude
 * @returns {Array<Object>} Filtered elements
 */
function filterExcludedElements(elements, excludeSelectors) {
  if (!Array.isArray(elements) || !Array.isArray(excludeSelectors) || excludeSelectors.length === 0) {
    return elements;
  }

  return elements.filter(element => {
    if (!element || !element.selector) {
      return true; // Keep elements without selectors
    }

    // Check if the element's selector matches any exclusion pattern
    return !excludeSelectors.some(excludeSelector => {
      // Simple string matching for now
      // Could be extended to support glob patterns or regex
      return element.selector === excludeSelector || 
             element.selector.startsWith(excludeSelector + ' ') ||
             element.selector.includes(' ' + excludeSelector + ' ') ||
             element.selector.endsWith(' ' + excludeSelector);
    });
  });
}

/**
 * Run a specific check type
 * 
 * @param {CheckType} checkType - Type of check to run
 * @param {AnalysisData} data - Data to analyze
 * @param {AnalysisConfig} config - Analysis configuration
 * @returns {Array<import('../models/issue').Issue>} Array of issues from the check
 */
function runCheck(checkType, data, config) {
  if (!CHECK_TYPES.includes(checkType)) {
    return [];
  }

  const excludeSelectors = config?.excludeSelectors || [];
  const thresholds = config?.thresholds || {};
  const viewport = config?.viewport;

  switch (checkType) {
    case 'layout': {
      const elements = filterExcludedElements(data.elements || [], excludeSelectors);
      return analyzeLayout(elements, viewport);
    }

    case 'typography': {
      const textElements = filterExcludedElements(data.textElements || [], excludeSelectors);
      return checkTypography(textElements, {
        minFontSize: thresholds.minFontSize,
        minContrastRatio: thresholds.minContrastRatio,
        maxLineLength: thresholds.maxLineLength
      });
    }

    case 'interactive': {
      const interactiveElements = filterExcludedElements(data.interactiveElements || [], excludeSelectors);
      const formElements = filterExcludedElements(data.formElements || [], excludeSelectors);
      const navElements = filterExcludedElements(data.navElements || [], excludeSelectors);

      return validateInteractiveElements(
        {
          interactiveElements,
          formElements,
          navElements
        },
        {
          minTouchTarget: thresholds.minTouchTarget
        }
      );
    }

    case 'accessibility': {
      const images = filterExcludedElements(data.images || [], excludeSelectors);
      const headings = filterExcludedElements(data.headings || [], excludeSelectors);
      const elements = filterExcludedElements(data.elements || [], excludeSelectors);

      return checkAccessibility({
        images,
        headings,
        elements
      });
    }

    default:
      return [];
  }
}

/**
 * Run all configured checks and aggregate results
 * 
 * **Validates: Requirements 2.1, 2.2, 3.1, 3.2, 4.1, 5.1**
 * Orchestrates layout, typography, interactive, and accessibility checkers
 * 
 * @param {AnalysisData} data - DOM snapshot data to analyze
 * @param {AnalysisConfig} config - Analysis configuration
 * @returns {AnalysisResult} Aggregated analysis results
 */
function analyze(data, config) {
  const issues = [];
  const timestamp = new Date();
  const viewport = config?.viewport || { name: 'default', width: 1280, height: 800 };

  // Determine which checks to run (default: all enabled)
  const checks = config?.checks || {
    layout: true,
    typography: true,
    interactive: true,
    accessibility: true
  };

  // Run each enabled check type
  if (checks.layout) {
    const layoutIssues = runCheck('layout', data, config);
    issues.push(...layoutIssues);
  }

  if (checks.typography) {
    const typographyIssues = runCheck('typography', data, config);
    issues.push(...typographyIssues);
  }

  if (checks.interactive) {
    const interactiveIssues = runCheck('interactive', data, config);
    issues.push(...interactiveIssues);
  }

  if (checks.accessibility) {
    const accessibilityIssues = runCheck('accessibility', data, config);
    issues.push(...accessibilityIssues);
  }

  // Calculate metrics
  const totalElements = calculateTotalElements(data);
  const issuesByType = groupIssuesByType(issues);
  const issuesBySeverity = groupIssuesBySeverity(issues);

  return {
    issues,
    metrics: {
      totalElements,
      issueCount: issues.length,
      issuesByType,
      issuesBySeverity
    },
    timestamp,
    viewport
  };
}

/**
 * Calculate total number of elements in the data
 * 
 * @param {AnalysisData} data - Data containing elements
 * @returns {number} Total element count
 */
function calculateTotalElements(data) {
  if (!data) return 0;

  const counts = [
    data.elements?.length || 0,
    data.textElements?.length || 0,
    data.interactiveElements?.length || 0,
    data.formElements?.length || 0,
    data.navElements?.length || 0,
    data.images?.length || 0,
    data.headings?.length || 0
  ];

  // Return the max to avoid double-counting elements that appear in multiple categories
  return Math.max(...counts, 0);
}

/**
 * Group issues by their type
 * 
 * @param {Array<import('../models/issue').Issue>} issues - Array of issues
 * @returns {Object<string, number>} Count of issues by type
 */
function groupIssuesByType(issues) {
  if (!Array.isArray(issues)) return {};

  return issues.reduce((acc, issue) => {
    if (issue?.type) {
      acc[issue.type] = (acc[issue.type] || 0) + 1;
    }
    return acc;
  }, {});
}

/**
 * Group issues by their severity
 * 
 * @param {Array<import('../models/issue').Issue>} issues - Array of issues
 * @returns {Object<string, number>} Count of issues by severity
 */
function groupIssuesBySeverity(issues) {
  if (!Array.isArray(issues)) return {};

  return issues.reduce((acc, issue) => {
    if (issue?.severity) {
      acc[issue.severity] = (acc[issue.severity] || 0) + 1;
    }
    return acc;
  }, {});
}

module.exports = {
  CHECK_TYPES,
  analyze,
  runCheck,
  filterExcludedElements,
  calculateTotalElements,
  groupIssuesByType,
  groupIssuesBySeverity
};
