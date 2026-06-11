/**
 * Report data models
 * Test report structure and utilities
 */

/**
 * @typedef {Object} ReportSummary
 * @property {number} totalIssues - Total number of issues found
 * @property {number} criticalCount - Number of critical issues
 * @property {number} warningCount - Number of warnings
 * @property {number} infoCount - Number of info messages
 * @property {number} pagesAnalyzed - Number of pages tested
 * @property {number} viewportsChecked - Number of viewports checked
 */

/**
 * @typedef {Object} Recommendation
 * @property {string} category - Issue category
 * @property {string} suggestion - Improvement suggestion
 * @property {string} priority - Priority level
 */

/**
 * @typedef {Object} AnnotatedScreenshot
 * @property {import('./screenshot').Screenshot} screenshot - Original screenshot
 * @property {import('./issue').Issue[]} issues - Issues highlighted on this screenshot
 * @property {Buffer} [annotatedBuffer] - Screenshot with annotations
 */

/**
 * @typedef {Object} Report
 * @property {ReportSummary} summary - Report summary
 * @property {import('./issue').Issue[]} criticalIssues - Critical issues
 * @property {import('./issue').Issue[]} warnings - Warning issues
 * @property {import('./issue').Issue[]} info - Informational issues
 * @property {AnnotatedScreenshot[]} screenshots - Annotated screenshots
 * @property {Recommendation[]} recommendations - Aggregated recommendations
 * @property {Date} generatedAt - Report generation timestamp
 */

/**
 * Creates an empty report structure
 * @returns {Report}
 */
function createReport() {
  return {
    summary: {
      totalIssues: 0,
      criticalCount: 0,
      warningCount: 0,
      infoCount: 0,
      pagesAnalyzed: 0,
      viewportsChecked: 0
    },
    criticalIssues: [],
    warnings: [],
    info: [],
    screenshots: [],
    recommendations: [],
    generatedAt: new Date()
  };
}

/**
 * Categorizes issues by severity
 * @param {import('./issue').Issue[]} issues
 * @returns {{critical: Issue[], warning: Issue[], info: Issue[]}}
 */
function categorizeIssues(issues) {
  const result = {
    critical: [],
    warning: [],
    info: []
  };

  for (const issue of issues) {
    if (issue.severity === 'critical') {
      result.critical.push(issue);
    } else if (issue.severity === 'warning') {
      result.warning.push(issue);
    } else {
      result.info.push(issue);
    }
  }

  return result;
}

/**
 * Builds a report from analysis results
 * @param {import('./issue').Issue[]} issues - All detected issues
 * @param {import('./screenshot').Screenshot[]} screenshots - Captured screenshots
 * @param {number} pagesAnalyzed - Number of pages
 * @param {number} viewportsChecked - Number of viewports
 * @returns {Report}
 */
function buildReport(issues, screenshots, pagesAnalyzed, viewportsChecked) {
  const categorized = categorizeIssues(issues);

  return {
    summary: {
      totalIssues: issues.length,
      criticalCount: categorized.critical.length,
      warningCount: categorized.warning.length,
      infoCount: categorized.info.length,
      pagesAnalyzed,
      viewportsChecked
    },
    criticalIssues: categorized.critical,
    warnings: categorized.warning,
    info: categorized.info,
    screenshots: screenshots.map(screenshot => ({
      screenshot,
      issues: issues.filter(i => i.selector || i.coordinates)
    })),
    recommendations: extractRecommendations(issues),
    generatedAt: new Date()
  };
}

/**
 * Extracts unique recommendations from issues
 * @param {import('./issue').Issue[]} issues
 * @returns {Recommendation[]}
 */
function extractRecommendations(issues) {
  const seen = new Set();
  const recommendations = [];

  for (const issue of issues) {
    const key = `${issue.type}:${issue.recommendation}`;
    if (!seen.has(key)) {
      seen.add(key);
      recommendations.push({
        category: issue.type,
        suggestion: issue.recommendation,
        priority: issue.severity === 'critical' ? 'high' : issue.severity === 'warning' ? 'medium' : 'low'
      });
    }
  }

  return recommendations;
}

/**
 * Validates a report object
 * @param {Report} report
 * @returns {boolean}
 */
function isValidReport(report) {
  if (!report || !report.summary) return false;

  const summary = report.summary;
  return (
    typeof summary.totalIssues === 'number' &&
    typeof summary.criticalCount === 'number' &&
    typeof summary.warningCount === 'number' &&
    typeof summary.infoCount === 'number' &&
    Array.isArray(report.criticalIssues) &&
    Array.isArray(report.warnings) &&
    Array.isArray(report.info) &&
    report.generatedAt instanceof Date
  );
}

module.exports = {
  createReport,
  categorizeIssues,
  buildReport,
  extractRecommendations,
  isValidReport
};
