/**
 * Issue data model
 * Represents a detected visual/UX issue
 */

/**
 * @typedef {'overlap' | 'overflow' | 'contrast' | 'font-size' | 'line-length' | 'touch-target' | 'form-label' | 'alt-text' | 'heading-hierarchy' | 'aria-label' | 'navigation' | 'action-failure'} IssueType
 */

/**
 * @typedef {'critical' | 'warning' | 'info'} Severity
 */

/**
 * @typedef {Object} BoundingBox
 * @property {number} x - X coordinate
 * @property {number} y - Y coordinate
 * @property {number} width - Width in pixels
 * @property {number} height - Height in pixels
 */

/**
 * @typedef {Object} Issue
 * @property {string} id - Unique identifier
 * @property {IssueType} type - Issue type
 * @property {Severity} severity - Issue severity
 * @property {string} message - Human-readable description
 * @property {string} [selector] - CSS selector of the element
 * @property {BoundingBox} [coordinates] - Element position
 * @property {string} recommendation - Suggested fix
 */

const ISSUE_TYPES = [
  'overlap',
  'overflow',
  'contrast',
  'font-size',
  'line-length',
  'touch-target',
  'form-label',
  'alt-text',
  'heading-hierarchy',
  'aria-label',
  'navigation',
  'action-failure'
];

const SEVERITIES = ['critical', 'warning', 'info'];

/**
 * Creates an issue object
 * @param {IssueType} type
 * @param {Severity} severity
 * @param {string} message
 * @param {string} recommendation
 * @param {Object} [options]
 * @param {string} [options.selector]
 * @param {BoundingBox} [options.coordinates]
 * @returns {Issue}
 */
function createIssue(type, severity, message, recommendation, options = {}) {
  const issue = {
    id: generateIssueId(),
    type,
    severity,
    message,
    recommendation
  };

  if (options.selector) {
    issue.selector = options.selector;
  }

  if (options.coordinates) {
    issue.coordinates = options.coordinates;
  }

  return issue;
}

/**
 * Generates a unique issue ID
 * @returns {string}
 */
function generateIssueId() {
  return `issue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Validates an issue object
 * @param {Issue} issue
 * @returns {boolean}
 */
function isValidIssue(issue) {
  if (!issue) return false;
  
  const hasValidBase = (
    typeof issue.id === 'string' &&
    ISSUE_TYPES.includes(issue.type) &&
    SEVERITIES.includes(issue.severity) &&
    typeof issue.message === 'string' &&
    typeof issue.recommendation === 'string' &&
    issue.recommendation.length > 0
  );

  if (!hasValidBase) return false;

  // Must have either selector or coordinates
  const hasSelector = typeof issue.selector === 'string' && issue.selector.length > 0;
  const hasCoordinates = issue.coordinates != null && isValidBoundingBox(issue.coordinates);

  return hasSelector || hasCoordinates;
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
    box.x >= 0 &&
    typeof box.y === 'number' &&
    box.y >= 0 &&
    typeof box.width === 'number' &&
    box.width >= 0 &&
    typeof box.height === 'number' &&
    box.height >= 0
  );
}

module.exports = {
  ISSUE_TYPES,
  SEVERITIES,
  createIssue,
  generateIssueId,
  isValidIssue,
  isValidBoundingBox
};
