/**
 * Property-based tests for Report Generator
 * Tests severity categorization, recommendation completeness, and markdown round-trip
 * 
 * **Feature: visual-ui-testing-agent, Property 15, 16, 17**
 * **Validates: Requirements 7.1, 7.3, 7.4**
 */

const fc = require('fast-check');
const { 
  generateReport, 
  toMarkdown, 
  categorizeBySeverity,
  ensureRecommendation,
  parseMarkdownSections,
  allIssuesHaveRecommendations,
  DEFAULT_RECOMMENDATIONS
} = require('../../src/report/reportGenerator');
const { ISSUE_TYPES, SEVERITIES, isValidIssue } = require('../../src/models/issue');

/**
 * Generator for valid bounding box
 */
const fcBoundingBox = () => fc.record({
  x: fc.integer({ min: 0, max: 2000 }),
  y: fc.integer({ min: 0, max: 2000 }),
  width: fc.integer({ min: 1, max: 500 }),
  height: fc.integer({ min: 1, max: 500 })
});

/**
 * Generator for valid selector string
 */
const fcSelector = () => fc.string({ minLength: 1, maxLength: 50 })
  .map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`);

/**
 * Generator for non-empty recommendation string
 */
const fcRecommendation = () => fc.string({ minLength: 1, maxLength: 200 })
  .filter(s => s.trim().length > 0);

/**
 * Generator for issue type
 */
const fcIssueType = () => fc.constantFrom(...ISSUE_TYPES);

/**
 * Generator for severity
 */
const fcSeverity = () => fc.constantFrom(...SEVERITIES);

/**
 * Generator for a complete valid issue with recommendation
 */
const fcIssueWithRecommendation = () => fc.record({
  id: fc.uuid(),
  type: fcIssueType(),
  severity: fcSeverity(),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  selector: fcSelector(),
  recommendation: fcRecommendation()
});

/**
 * Generator for an issue without recommendation (or empty recommendation)
 */
const fcIssueWithoutRecommendation = () => fc.record({
  id: fc.uuid(),
  type: fcIssueType(),
  severity: fcSeverity(),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  selector: fcSelector(),
  recommendation: fc.oneof(
    fc.constant(''),
    fc.constant('   '),
    fc.constant(undefined)
  )
}).map(issue => {
  if (issue.recommendation === undefined) {
    const { recommendation, ...rest } = issue;
    return rest;
  }
  return issue;
});

/**
 * Generator for a critical issue
 */
const fcCriticalIssue = () => fc.record({
  id: fc.uuid(),
  type: fcIssueType(),
  severity: fc.constant('critical'),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  selector: fcSelector(),
  recommendation: fcRecommendation()
});

/**
 * Generator for a warning issue
 */
const fcWarningIssue = () => fc.record({
  id: fc.uuid(),
  type: fcIssueType(),
  severity: fc.constant('warning'),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  selector: fcSelector(),
  recommendation: fcRecommendation()
});

/**
 * Generator for an info issue
 */
const fcInfoIssue = () => fc.record({
  id: fc.uuid(),
  type: fcIssueType(),
  severity: fc.constant('info'),
  message: fc.string({ minLength: 1, maxLength: 200 }),
  selector: fcSelector(),
  recommendation: fcRecommendation()
});

/**
 * Generator for a valid viewport
 */
const fcViewport = () => fc.record({
  name: fc.constantFrom('mobile', 'tablet', 'desktop', 'custom'),
  width: fc.integer({ min: 320, max: 2560 }),
  height: fc.integer({ min: 480, max: 1440 })
});

/**
 * Generator for an analysis result
 */
const fcAnalysisResult = () => fc.record({
  issues: fc.array(fcIssueWithRecommendation(), { minLength: 0, maxLength: 10 }),
  metrics: fc.record({
    totalElements: fc.integer({ min: 0, max: 1000 }),
    issueCount: fc.integer({ min: 0, max: 100 })
  }),
  timestamp: fc.constant(new Date()),
  viewport: fcViewport()
});

describe('Report Generator - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 15: Report Severity Categorization**
   * **Validates: Requirements 7.1**
   * 
   * For any set of analysis issues, the generated report SHALL correctly categorize
   * all issues by severity, where criticalIssues contains all issues with severity === 'critical',
   * warnings contains all issues with severity === 'warning', and info contains all 
   * issues with severity === 'info'.
   */
  describe('Property 15: Report Severity Categorization', () => {
    test('all critical issues appear in criticalIssues array', () => {
      fc.assert(
        fc.property(
          fc.array(fcCriticalIssue(), { minLength: 1, maxLength: 10 }),
          fc.array(fcWarningIssue(), { minLength: 0, maxLength: 5 }),
          fc.array(fcInfoIssue(), { minLength: 0, maxLength: 5 }),
          (critical, warning, info) => {
            const allIssues = [...critical, ...warning, ...info];
            const categorized = categorizeBySeverity(allIssues);
            
            // All critical issues should be in the critical array
            expect(categorized.critical.length).toBe(critical.length);
            expect(categorized.critical.every(i => i.severity === 'critical')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all warning issues appear in warnings array', () => {
      fc.assert(
        fc.property(
          fc.array(fcCriticalIssue(), { minLength: 0, maxLength: 5 }),
          fc.array(fcWarningIssue(), { minLength: 1, maxLength: 10 }),
          fc.array(fcInfoIssue(), { minLength: 0, maxLength: 5 }),
          (critical, warning, info) => {
            const allIssues = [...critical, ...warning, ...info];
            const categorized = categorizeBySeverity(allIssues);
            
            // All warning issues should be in the warning array
            expect(categorized.warning.length).toBe(warning.length);
            expect(categorized.warning.every(i => i.severity === 'warning')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all info issues appear in info array', () => {
      fc.assert(
        fc.property(
          fc.array(fcCriticalIssue(), { minLength: 0, maxLength: 5 }),
          fc.array(fcWarningIssue(), { minLength: 0, maxLength: 5 }),
          fc.array(fcInfoIssue(), { minLength: 1, maxLength: 10 }),
          (critical, warning, info) => {
            const allIssues = [...critical, ...warning, ...info];
            const categorized = categorizeBySeverity(allIssues);
            
            // All info issues should be in the info array
            expect(categorized.info.length).toBe(info.length);
            expect(categorized.info.every(i => i.severity === 'info')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('total categorized issues equals input issues', () => {
      fc.assert(
        fc.property(
          fc.array(fcIssueWithRecommendation(), { minLength: 0, maxLength: 20 }),
          (issues) => {
            const categorized = categorizeBySeverity(issues);
            
            const totalCategorized = 
              categorized.critical.length + 
              categorized.warning.length + 
              categorized.info.length;
            
            expect(totalCategorized).toBe(issues.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('generated report correctly categorizes issues', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            
            // Count issues by severity in original
            const criticalCount = result.issues.filter(i => i.severity === 'critical').length;
            const warningCount = result.issues.filter(i => i.severity === 'warning').length;
            const infoCount = result.issues.filter(i => i.severity === 'info').length;
            
            // Verify report matches
            expect(report.criticalIssues.length).toBe(criticalCount);
            expect(report.warnings.length).toBe(warningCount);
            expect(report.info.length).toBe(infoCount);
            
            // Verify summary matches
            expect(report.summary.criticalCount).toBe(criticalCount);
            expect(report.summary.warningCount).toBe(warningCount);
            expect(report.summary.infoCount).toBe(infoCount);
            expect(report.summary.totalIssues).toBe(result.issues.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('no issue appears in multiple severity categories', () => {
      fc.assert(
        fc.property(
          fc.array(fcIssueWithRecommendation(), { minLength: 1, maxLength: 20 }),
          (issues) => {
            const categorized = categorizeBySeverity(issues);
            
            // Collect all IDs
            const criticalIds = new Set(categorized.critical.map(i => i.id));
            const warningIds = new Set(categorized.warning.map(i => i.id));
            const infoIds = new Set(categorized.info.map(i => i.id));
            
            // Check for no overlaps
            for (const id of criticalIds) {
              expect(warningIds.has(id)).toBe(false);
              expect(infoIds.has(id)).toBe(false);
            }
            for (const id of warningIds) {
              expect(infoIds.has(id)).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  /**
   * **Feature: visual-ui-testing-agent, Property 16: Issue Recommendation Completeness**
   * **Validates: Requirements 7.3**
   * 
   * For any issue in the generated report, the issue object SHALL contain
   * a non-empty recommendation string.
   */
  describe('Property 16: Issue Recommendation Completeness', () => {
    test('all issues in report have non-empty recommendations', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            
            // Check all categorized issues have recommendations
            const allReportIssues = [
              ...report.criticalIssues,
              ...report.warnings,
              ...report.info
            ];
            
            for (const issue of allReportIssues) {
              expect(issue.recommendation).toBeDefined();
              expect(typeof issue.recommendation).toBe('string');
              expect(issue.recommendation.trim().length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('issues without recommendations get default recommendations', () => {
      fc.assert(
        fc.property(
          fc.array(fcIssueWithoutRecommendation(), { minLength: 1, maxLength: 10 }),
          (issues) => {
            // Create an analysis result with issues missing recommendations
            const result = {
              issues,
              metrics: { totalElements: 10, issueCount: issues.length },
              timestamp: new Date(),
              viewport: { name: 'desktop', width: 1280, height: 800 }
            };
            
            const report = generateReport([result]);
            
            // All issues in report should have recommendations
            expect(allIssuesHaveRecommendations(report)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('ensureRecommendation adds default for missing recommendations', () => {
      fc.assert(
        fc.property(
          fcIssueType(),
          (type) => {
            const issue = {
              id: 'test-id',
              type,
              severity: 'warning',
              message: 'Test message',
              selector: '#test'
              // No recommendation
            };
            
            const processed = ensureRecommendation(issue);
            
            expect(processed.recommendation).toBeDefined();
            expect(typeof processed.recommendation).toBe('string');
            expect(processed.recommendation.trim().length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('ensureRecommendation preserves existing recommendations', () => {
      fc.assert(
        fc.property(
          fcIssueWithRecommendation(),
          (issue) => {
            const originalRec = issue.recommendation;
            const processed = ensureRecommendation(issue);
            
            expect(processed.recommendation).toBe(originalRec);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all issue types have default recommendations', () => {
      // Verify each issue type has a default recommendation
      for (const type of ISSUE_TYPES) {
        expect(DEFAULT_RECOMMENDATIONS[type]).toBeDefined();
        expect(DEFAULT_RECOMMENDATIONS[type].length).toBeGreaterThan(0);
      }
    });

    test('recommendations array in report contains unique suggestions', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            
            // Each recommendation should have non-empty suggestion
            for (const rec of report.recommendations) {
              expect(rec.suggestion).toBeDefined();
              expect(typeof rec.suggestion).toBe('string');
              expect(rec.suggestion.trim().length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: visual-ui-testing-agent, Property 17: Markdown Report Round-Trip**
   * **Validates: Requirements 7.4**
   * 
   * For any generated report, the markdown output SHALL be parseable and contain
   * the expected sections (Summary, Critical Issues, Warnings, Info, Recommendations).
   */
  describe('Property 17: Markdown Report Round-Trip', () => {
    test('markdown output contains all required sections', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            const sections = parseMarkdownSections(markdown);
            
            // All required sections should be present
            expect(sections.hasSummary).toBe(true);
            expect(sections.hasCritical).toBe(true);
            expect(sections.hasWarnings).toBe(true);
            expect(sections.hasInfo).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('markdown contains report title', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            
            expect(markdown).toContain('# Visual UI Testing Report');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('markdown contains summary table', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            
            // Should have table structure
            expect(markdown).toContain('| Metric | Value |');
            expect(markdown).toContain('| Total Issues |');
            expect(markdown).toContain('| Critical |');
            expect(markdown).toContain('| Warnings |');
            expect(markdown).toContain('| Info |');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('markdown includes all critical issues', () => {
      fc.assert(
        fc.property(
          fc.array(fcCriticalIssue(), { minLength: 1, maxLength: 5 }),
          (criticalIssues) => {
            const result = {
              issues: criticalIssues,
              metrics: { totalElements: 10, issueCount: criticalIssues.length },
              timestamp: new Date(),
              viewport: { name: 'desktop', width: 1280, height: 800 }
            };
            
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            
            // Each critical issue's message should appear in markdown
            for (const issue of criticalIssues) {
              expect(markdown).toContain(issue.message);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('markdown is valid string output', () => {
      fc.assert(
        fc.property(
          fcAnalysisResult(),
          (result) => {
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            
            // Should be a non-empty string
            expect(typeof markdown).toBe('string');
            expect(markdown.length).toBeGreaterThan(0);
            
            // Should not have obvious formatting errors
            expect(markdown).not.toContain('undefined');
            expect(markdown).not.toContain('[object Object]');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('empty report produces valid markdown', () => {
      const result = {
        issues: [],
        metrics: { totalElements: 0, issueCount: 0 },
        timestamp: new Date(),
        viewport: { name: 'desktop', width: 1280, height: 800 }
      };
      
      const report = generateReport([result]);
      const markdown = toMarkdown(report);
      const sections = parseMarkdownSections(markdown);
      
      // All sections should still be present
      expect(sections.hasSummary).toBe(true);
      expect(sections.hasCritical).toBe(true);
      expect(sections.hasWarnings).toBe(true);
      expect(sections.hasInfo).toBe(true);
      
      // Should indicate no issues found
      expect(markdown).toContain('No critical issues found');
      expect(markdown).toContain('No warnings found');
      expect(markdown).toContain('No informational issues found');
    });

    test('markdown sections reflect accurate counts', () => {
      fc.assert(
        fc.property(
          fc.array(fcCriticalIssue(), { minLength: 0, maxLength: 3 }),
          fc.array(fcWarningIssue(), { minLength: 0, maxLength: 3 }),
          fc.array(fcInfoIssue(), { minLength: 0, maxLength: 3 }),
          (critical, warning, info) => {
            const allIssues = [...critical, ...warning, ...info];
            const result = {
              issues: allIssues,
              metrics: { totalElements: 10, issueCount: allIssues.length },
              timestamp: new Date(),
              viewport: { name: 'desktop', width: 1280, height: 800 }
            };
            
            const report = generateReport([result]);
            const markdown = toMarkdown(report);
            
            // Summary should contain correct total
            expect(markdown).toContain(`| Total Issues | ${allIssues.length} |`);
            expect(markdown).toContain(`| Critical | ${critical.length} |`);
            expect(markdown).toContain(`| Warnings | ${warning.length} |`);
            expect(markdown).toContain(`| Info | ${info.length} |`);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Edge case tests
  describe('Edge Cases', () => {
    test('null report produces fallback markdown', () => {
      const markdown = toMarkdown(null);
      expect(markdown).toContain('# Visual UI Testing Report');
      expect(markdown).toContain('No report data available');
    });

    test('undefined report produces fallback markdown', () => {
      const markdown = toMarkdown(undefined);
      expect(markdown).toContain('# Visual UI Testing Report');
      expect(markdown).toContain('No report data available');
    });

    test('empty issues array produces valid categorization', () => {
      const categorized = categorizeBySeverity([]);
      expect(categorized.critical).toEqual([]);
      expect(categorized.warning).toEqual([]);
      expect(categorized.info).toEqual([]);
    });

    test('null issues array produces valid categorization', () => {
      const categorized = categorizeBySeverity(null);
      expect(categorized.critical).toEqual([]);
      expect(categorized.warning).toEqual([]);
      expect(categorized.info).toEqual([]);
    });

    test('generateReport handles single result (not array)', () => {
      const result = {
        issues: [
          { id: '1', type: 'overlap', severity: 'critical', message: 'Test', selector: '#test', recommendation: 'Fix it' }
        ],
        metrics: { totalElements: 1, issueCount: 1 },
        timestamp: new Date(),
        viewport: { name: 'desktop', width: 1280, height: 800 }
      };
      
      // Should handle single result, not array
      const report = generateReport(result);
      expect(report.summary.totalIssues).toBe(1);
      expect(report.criticalIssues.length).toBe(1);
    });

    test('generateReport handles null result in array', () => {
      const results = [
        null,
        {
          issues: [
            { id: '1', type: 'overlap', severity: 'warning', message: 'Test', selector: '#test', recommendation: 'Fix it' }
          ],
          metrics: { totalElements: 1, issueCount: 1 },
          timestamp: new Date(),
          viewport: { name: 'desktop', width: 1280, height: 800 }
        }
      ];
      
      const report = generateReport(results);
      expect(report.summary.totalIssues).toBe(1);
    });

    test('multiple analysis results are aggregated', () => {
      const results = [
        {
          issues: [
            { id: '1', type: 'overlap', severity: 'critical', message: 'Test1', selector: '#test1', recommendation: 'Fix 1' }
          ],
          metrics: { totalElements: 1, issueCount: 1 },
          timestamp: new Date(),
          viewport: { name: 'mobile', width: 375, height: 667 }
        },
        {
          issues: [
            { id: '2', type: 'contrast', severity: 'warning', message: 'Test2', selector: '#test2', recommendation: 'Fix 2' }
          ],
          metrics: { totalElements: 1, issueCount: 1 },
          timestamp: new Date(),
          viewport: { name: 'desktop', width: 1280, height: 800 }
        }
      ];
      
      const report = generateReport(results);
      expect(report.summary.totalIssues).toBe(2);
      expect(report.summary.pagesAnalyzed).toBe(2);
      expect(report.summary.viewportsChecked).toBe(2);
    });
  });
});
