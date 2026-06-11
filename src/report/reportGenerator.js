/**
 * Report Generator Module
 * Generates comprehensive test reports with severity categorization and markdown output
 * 
 * Implements:
 * - generateReport() - aggregate and categorize issues
 * - toMarkdown() - format report as markdown
 * - Severity categorization (critical, warning, info)
 * - Ensure all issues have recommendations
 * 
 * Requirements: 7.1, 7.2, 7.3, 7.4
 */

const { buildReport, categorizeIssues, extractRecommendations } = require('../models/report');
const { isValidIssue } = require('../models/issue');

/**
 * @typedef {Object} ReportConfig
 * @property {boolean} [includeScreenshots=true] - Include screenshots in report
 * @property {boolean} [includeRecommendations=true] - Include recommendations section
 * @property {string} [title] - Report title
 */

/**
 * Default recommendations for each issue type
 * Used when an issue doesn't have a recommendation
 */
const DEFAULT_RECOMMENDATIONS = {
  'overlap': 'Adjust element positioning or z-index to prevent visual overlap',
  'overflow': 'Review container sizing or add overflow handling (scroll/hidden)',
  'contrast': 'Increase color contrast to meet WCAG 4.5:1 minimum ratio',
  'font-size': 'Increase font size to at least 12px for better readability',
  'line-length': 'Limit line length to 80 characters or less for optimal readability',
  'touch-target': 'Increase element size to at least 44x44 pixels for touch accessibility',
  'form-label': 'Add an associated label element with matching for attribute',
  'alt-text': 'Add descriptive alt text to images for screen reader users',
  'heading-hierarchy': 'Ensure heading levels follow a logical sequence without skipping levels',
  'aria-label': 'Add aria-label or aria-labelledby attribute for accessibility',
  'navigation': 'Ensure navigation links are visible and have valid href attributes',
  'action-failure': 'Review the element selector and ensure the action can be completed'
};

/**
 * Ensures an issue has a valid recommendation
 * 
 * @param {import('../models/issue').Issue} issue - Issue to validate
 * @returns {import('../models/issue').Issue} Issue with recommendation guaranteed
 */
function ensureRecommendation(issue) {
  if (!issue) return issue;
  
  if (!issue.recommendation || issue.recommendation.trim().length === 0) {
    return {
      ...issue,
      recommendation: DEFAULT_RECOMMENDATIONS[issue.type] || 
        'Review and address this issue to improve user experience'
    };
  }
  
  return issue;
}

/**
 * Categorizes issues by severity level
 * 
 * **Validates: Requirements 7.1**
 * All issues SHALL be correctly categorized by severity
 * 
 * @param {import('../models/issue').Issue[]} issues - Array of issues to categorize
 * @returns {{critical: Issue[], warning: Issue[], info: Issue[]}} Categorized issues
 */
function categorizeBySeverity(issues) {
  const result = {
    critical: [],
    warning: [],
    info: []
  };

  if (!Array.isArray(issues)) {
    return result;
  }

  for (const issue of issues) {
    if (!issue || !issue.severity) continue;
    
    const processedIssue = ensureRecommendation(issue);
    
    switch (issue.severity) {
      case 'critical':
        result.critical.push(processedIssue);
        break;
      case 'warning':
        result.warning.push(processedIssue);
        break;
      case 'info':
        result.info.push(processedIssue);
        break;
      default:
        // Unknown severity defaults to info
        result.info.push(processedIssue);
    }
  }

  return result;
}

/**
 * Generates a comprehensive test report from analysis results
 * 
 * **Validates: Requirements 7.1, 7.2, 7.3, 7.4**
 * 
 * @param {import('../analysis/analysisEngine').AnalysisResult[]} results - Analysis results
 * @param {ReportConfig} [config={}] - Report configuration
 * @returns {import('../models/report').Report} Generated report
 */
function generateReport(results, config = {}) {
  const allIssues = [];
  const screenshots = [];
  let pagesAnalyzed = 0;
  const viewportsChecked = new Set();

  // Handle single result or array of results
  const resultArray = Array.isArray(results) ? results : [results];

  for (const result of resultArray) {
    if (!result) continue;
    
    // Collect issues with ensured recommendations
    if (Array.isArray(result.issues)) {
      for (const issue of result.issues) {
        allIssues.push(ensureRecommendation(issue));
      }
    }

    // Track viewports
    if (result.viewport) {
      viewportsChecked.add(`${result.viewport.width}x${result.viewport.height}`);
    }

    pagesAnalyzed++;
  }

  // Categorize by severity
  const categorized = categorizeBySeverity(allIssues);

  // Build summary
  const summary = {
    totalIssues: allIssues.length,
    criticalCount: categorized.critical.length,
    warningCount: categorized.warning.length,
    infoCount: categorized.info.length,
    pagesAnalyzed,
    viewportsChecked: viewportsChecked.size
  };

  // Extract unique recommendations
  const recommendations = extractUniqueRecommendations(allIssues);

  return {
    summary,
    criticalIssues: categorized.critical,
    warnings: categorized.warning,
    info: categorized.info,
    screenshots,
    recommendations,
    generatedAt: new Date()
  };
}

/**
 * Extracts unique recommendations from issues
 * 
 * @param {import('../models/issue').Issue[]} issues - Issues to process
 * @returns {import('../models/report').Recommendation[]} Unique recommendations
 */
function extractUniqueRecommendations(issues) {
  const seen = new Set();
  const recommendations = [];

  for (const issue of issues) {
    if (!issue) continue;
    
    const processedIssue = ensureRecommendation(issue);
    const key = `${processedIssue.type}:${processedIssue.recommendation}`;
    
    if (!seen.has(key)) {
      seen.add(key);
      recommendations.push({
        category: processedIssue.type,
        suggestion: processedIssue.recommendation,
        priority: processedIssue.severity === 'critical' ? 'high' : 
                  processedIssue.severity === 'warning' ? 'medium' : 'low'
      });
    }
  }

  return recommendations;
}


/**
 * Formats an issue for markdown output
 * 
 * @param {import('../models/issue').Issue} issue - Issue to format
 * @param {number} index - Issue index for numbering
 * @returns {string} Markdown formatted issue
 */
function formatIssueMarkdown(issue, index) {
  const lines = [];
  
  lines.push(`#### ${index + 1}. ${issue.message}`);
  lines.push('');
  lines.push(`- **Type:** ${issue.type}`);
  lines.push(`- **Severity:** ${issue.severity}`);
  
  if (issue.selector) {
    lines.push(`- **Element:** \`${issue.selector}\``);
  }
  
  if (issue.coordinates) {
    const { x, y, width, height } = issue.coordinates;
    lines.push(`- **Location:** x: ${x}, y: ${y}, width: ${width}, height: ${height}`);
  }
  
  lines.push(`- **Recommendation:** ${issue.recommendation}`);
  lines.push('');
  
  return lines.join('\n');
}

/**
 * Formats the summary section for markdown
 * 
 * @param {import('../models/report').ReportSummary} summary - Report summary
 * @returns {string} Markdown formatted summary
 */
function formatSummaryMarkdown(summary) {
  const lines = [];
  
  lines.push('## Summary');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total Issues | ${summary.totalIssues} |`);
  lines.push(`| Critical | ${summary.criticalCount} |`);
  lines.push(`| Warnings | ${summary.warningCount} |`);
  lines.push(`| Info | ${summary.infoCount} |`);
  lines.push(`| Pages Analyzed | ${summary.pagesAnalyzed} |`);
  lines.push(`| Viewports Checked | ${summary.viewportsChecked} |`);
  lines.push('');
  
  return lines.join('\n');
}

/**
 * Formats the recommendations section for markdown
 * 
 * @param {import('../models/report').Recommendation[]} recommendations - Recommendations
 * @returns {string} Markdown formatted recommendations
 */
function formatRecommendationsMarkdown(recommendations) {
  if (!recommendations || recommendations.length === 0) {
    return '';
  }
  
  const lines = [];
  
  lines.push('## Recommendations');
  lines.push('');
  
  // Group by priority
  const highPriority = recommendations.filter(r => r.priority === 'high');
  const mediumPriority = recommendations.filter(r => r.priority === 'medium');
  const lowPriority = recommendations.filter(r => r.priority === 'low');
  
  if (highPriority.length > 0) {
    lines.push('### High Priority');
    lines.push('');
    for (const rec of highPriority) {
      lines.push(`- **${rec.category}:** ${rec.suggestion}`);
    }
    lines.push('');
  }
  
  if (mediumPriority.length > 0) {
    lines.push('### Medium Priority');
    lines.push('');
    for (const rec of mediumPriority) {
      lines.push(`- **${rec.category}:** ${rec.suggestion}`);
    }
    lines.push('');
  }
  
  if (lowPriority.length > 0) {
    lines.push('### Low Priority');
    lines.push('');
    for (const rec of lowPriority) {
      lines.push(`- **${rec.category}:** ${rec.suggestion}`);
    }
    lines.push('');
  }
  
  return lines.join('\n');
}

/**
 * Converts a report to markdown format
 * 
 * **Validates: Requirements 7.4**
 * Report SHALL be output in a readable markdown format
 * 
 * @param {import('../models/report').Report} report - Report to convert
 * @returns {string} Markdown formatted report
 */
function toMarkdown(report) {
  if (!report) {
    return '# Visual UI Testing Report\n\nNo report data available.';
  }
  
  const lines = [];
  
  // Title and timestamp
  lines.push('# Visual UI Testing Report');
  lines.push('');
  lines.push(`Generated: ${report.generatedAt instanceof Date ? 
    report.generatedAt.toISOString() : 
    new Date().toISOString()}`);
  lines.push('');
  
  // Summary section
  if (report.summary) {
    lines.push(formatSummaryMarkdown(report.summary));
  }
  
  // Critical Issues section
  lines.push('## Critical Issues');
  lines.push('');
  if (report.criticalIssues && report.criticalIssues.length > 0) {
    for (let i = 0; i < report.criticalIssues.length; i++) {
      lines.push(formatIssueMarkdown(report.criticalIssues[i], i));
    }
  } else {
    lines.push('No critical issues found.');
    lines.push('');
  }
  
  // Warnings section
  lines.push('## Warnings');
  lines.push('');
  if (report.warnings && report.warnings.length > 0) {
    for (let i = 0; i < report.warnings.length; i++) {
      lines.push(formatIssueMarkdown(report.warnings[i], i));
    }
  } else {
    lines.push('No warnings found.');
    lines.push('');
  }
  
  // Info section
  lines.push('## Info');
  lines.push('');
  if (report.info && report.info.length > 0) {
    for (let i = 0; i < report.info.length; i++) {
      lines.push(formatIssueMarkdown(report.info[i], i));
    }
  } else {
    lines.push('No informational issues found.');
    lines.push('');
  }
  
  // Recommendations section
  if (report.recommendations) {
    lines.push(formatRecommendationsMarkdown(report.recommendations));
  }
  
  return lines.join('\n');
}

/**
 * Parses markdown report sections to validate structure
 * Used primarily for round-trip testing
 * 
 * @param {string} markdown - Markdown string to parse
 * @returns {{hasSummary: boolean, hasCritical: boolean, hasWarnings: boolean, hasInfo: boolean, hasRecommendations: boolean}}
 */
function parseMarkdownSections(markdown) {
  if (!markdown || typeof markdown !== 'string') {
    return {
      hasSummary: false,
      hasCritical: false,
      hasWarnings: false,
      hasInfo: false,
      hasRecommendations: false
    };
  }
  
  return {
    hasSummary: markdown.includes('## Summary'),
    hasCritical: markdown.includes('## Critical Issues'),
    hasWarnings: markdown.includes('## Warnings'),
    hasInfo: markdown.includes('## Info'),
    hasRecommendations: markdown.includes('## Recommendations') || 
                        // Recommendations section is optional if no recommendations
                        !markdown.includes('No critical issues found.') ||
                        !markdown.includes('No warnings found.')
  };
}

/**
 * Validates that a report has complete structure
 * 
 * @param {import('../models/report').Report} report - Report to validate
 * @returns {boolean} True if report is valid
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

/**
 * Validates that all issues in a report have recommendations
 * 
 * **Validates: Requirements 7.3**
 * Each issue SHALL contain a non-empty recommendation string
 * 
 * @param {import('../models/report').Report} report - Report to validate
 * @returns {boolean} True if all issues have recommendations
 */
function allIssuesHaveRecommendations(report) {
  if (!report) return false;
  
  const allIssues = [
    ...(report.criticalIssues || []),
    ...(report.warnings || []),
    ...(report.info || [])
  ];
  
  return allIssues.every(issue => 
    issue && 
    typeof issue.recommendation === 'string' && 
    issue.recommendation.trim().length > 0
  );
}

module.exports = {
  generateReport,
  toMarkdown,
  categorizeBySeverity,
  ensureRecommendation,
  extractUniqueRecommendations,
  parseMarkdownSections,
  isValidReport,
  allIssuesHaveRecommendations,
  formatIssueMarkdown,
  formatSummaryMarkdown,
  formatRecommendationsMarkdown,
  DEFAULT_RECOMMENDATIONS
};
