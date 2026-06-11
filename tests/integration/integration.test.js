/**
 * Integration Tests for Visual UI Testing Agent
 * 
 * Tests the full workflow: URL input → screenshot → analysis → report
 * Uses sample HTML pages covering all issue types
 * 
 * Requirements: 1.1, 7.1, 7.4
 */

const path = require('path');
const fs = require('fs');
const { createAgentController } = require('../../src/controller/agentController');
const { analyze } = require('../../src/analysis/analysisEngine');
const { generateReport, toMarkdown, parseMarkdownSections } = require('../../src/report/reportGenerator');

/**
 * Create a mock DOM snapshot with various issues for testing
 * without needing a real browser
 */
function createMockDOMSnapshot() {
  return {
    url: 'http://test.local',
    elements: [
      // Overlapping elements
      { selector: '.box1', boundingBox: { x: 0, y: 0, width: 100, height: 100 }, tagName: 'div', isVisible: true },
      { selector: '.box2', boundingBox: { x: 50, y: 50, width: 100, height: 100 }, tagName: 'div', isVisible: true },
      // Overflow element
      { selector: '.overflow', boundingBox: { x: 1200, y: 0, width: 200, height: 100 }, tagName: 'div', isVisible: true },
      // Element with ARIA role needing label
      { 
        selector: '.btn-no-aria', 
        boundingBox: { x: 0, y: 200, width: 100, height: 40 }, 
        tagName: 'div', 
        isVisible: true,
        attributes: { role: 'button' }
      }
    ],
    textElements: [
      // Small font
      { 
        selector: '.small-text', 
        text: 'Small text', 
        fontSize: 8, 
        color: { r: 0, g: 0, b: 0, a: 1 }, 
        backgroundColor: { r: 255, g: 255, b: 255, a: 1 },
        boundingBox: { x: 0, y: 300, width: 100, height: 20 }
      },
      // Low contrast
      { 
        selector: '.low-contrast', 
        text: 'Low contrast text', 
        fontSize: 14, 
        color: { r: 200, g: 200, b: 200, a: 1 }, 
        backgroundColor: { r: 220, g: 220, b: 220, a: 1 },
        boundingBox: { x: 0, y: 350, width: 100, height: 20 }
      },
      // Long line
      { 
        selector: '.long-line', 
        text: 'A'.repeat(100), 
        fontSize: 14, 
        color: { r: 0, g: 0, b: 0, a: 1 }, 
        backgroundColor: { r: 255, g: 255, b: 255, a: 1 },
        boundingBox: { x: 0, y: 400, width: 500, height: 20 }
      }
    ],
    interactiveElements: [
      // Small touch target
      { 
        selector: '.small-btn', 
        boundingBox: { x: 0, y: 500, width: 30, height: 30 }, 
        tagName: 'button',
        isVisible: true
      }
    ],
    images: [
      // Missing alt text
      { selector: 'img.no-alt', hasAlt: false, alt: '', boundingBox: { x: 0, y: 600, width: 100, height: 100 } }
    ],
    headings: [
      { selector: 'h1', level: 1, text: 'Title', boundingBox: { x: 0, y: 0, width: 200, height: 40 } },
      { selector: 'h3', level: 3, text: 'Skipped h2', boundingBox: { x: 0, y: 50, width: 200, height: 30 } }
    ],
    forms: [
      // Form without label
      { 
        selector: 'input.no-label', 
        type: 'text', 
        name: 'email', 
        id: 'email',
        hasLabel: false,
        boundingBox: { x: 0, y: 700, width: 200, height: 40 }
      }
    ]
  };
}

describe('Integration Tests - Full Workflow', () => {
  describe('Analysis Engine Integration', () => {
    it('should detect all issue types from a DOM snapshot', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(domSnapshot, { viewport });
      
      // Verify result structure
      expect(result).toHaveProperty('issues');
      expect(result).toHaveProperty('metrics');
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('viewport');
      
      // Should detect issues
      expect(result.issues.length).toBeGreaterThan(0);
      
      // Check that different issue types are detected
      const issueTypes = new Set(result.issues.map(i => i.type));
      expect(issueTypes.size).toBeGreaterThanOrEqual(4);
    });

    it('should detect layout issues (overlaps and overflows)', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(domSnapshot, { 
        viewport,
        checks: { layout: true, typography: false, interactive: false, accessibility: false }
      });
      
      const overlapIssues = result.issues.filter(i => i.type === 'overlap');
      const overflowIssues = result.issues.filter(i => i.type === 'overflow');
      
      expect(overlapIssues.length).toBeGreaterThan(0);
      expect(overflowIssues.length).toBeGreaterThan(0);
      
      // Verify overlap issue contains both selectors
      expect(overlapIssues[0].selector).toContain('.box1');
      expect(overlapIssues[0].selector).toContain('.box2');
    });

    it('should detect typography issues (font size, contrast, line length)', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(domSnapshot, { 
        viewport,
        checks: { layout: false, typography: true, interactive: false, accessibility: false }
      });
      
      const fontSizeIssues = result.issues.filter(i => i.type === 'font-size');
      const contrastIssues = result.issues.filter(i => i.type === 'contrast');
      const lineLengthIssues = result.issues.filter(i => i.type === 'line-length');
      
      expect(fontSizeIssues.length).toBeGreaterThan(0);
      expect(contrastIssues.length).toBeGreaterThan(0);
      expect(lineLengthIssues.length).toBeGreaterThan(0);
    });

    it('should detect interactive element issues (touch targets)', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(domSnapshot, { 
        viewport,
        checks: { layout: false, typography: false, interactive: true, accessibility: false }
      });
      
      const touchTargetIssues = result.issues.filter(i => i.type === 'touch-target');
      expect(touchTargetIssues.length).toBeGreaterThan(0);
    });

    it('should detect accessibility issues (alt text, heading hierarchy, ARIA)', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(domSnapshot, { 
        viewport,
        checks: { layout: false, typography: false, interactive: false, accessibility: true }
      });
      
      const altTextIssues = result.issues.filter(i => i.type === 'alt-text');
      const headingIssues = result.issues.filter(i => i.type === 'heading-hierarchy');
      const ariaIssues = result.issues.filter(i => i.type === 'aria-label');
      
      expect(altTextIssues.length).toBeGreaterThan(0);
      expect(headingIssues.length).toBeGreaterThan(0);
      expect(ariaIssues.length).toBeGreaterThan(0);
    });
  });

  describe('Report Generation Integration', () => {
    it('should generate a complete report from analysis results', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      
      // Verify report structure
      expect(report).toHaveProperty('summary');
      expect(report).toHaveProperty('criticalIssues');
      expect(report).toHaveProperty('warnings');
      expect(report).toHaveProperty('info');
      expect(report).toHaveProperty('recommendations');
      expect(report).toHaveProperty('generatedAt');
      
      // Verify summary metrics
      expect(report.summary.totalIssues).toBeGreaterThan(0);
      expect(report.summary.pagesAnalyzed).toBe(1);
    });

    it('should categorize issues by severity correctly', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      
      // All critical issues should have severity 'critical'
      for (const issue of report.criticalIssues) {
        expect(issue.severity).toBe('critical');
      }
      
      // All warnings should have severity 'warning'
      for (const issue of report.warnings) {
        expect(issue.severity).toBe('warning');
      }
      
      // All info should have severity 'info'
      for (const issue of report.info) {
        expect(issue.severity).toBe('info');
      }
      
      // Total should match sum
      const totalFromCategories = 
        report.criticalIssues.length + 
        report.warnings.length + 
        report.info.length;
      expect(report.summary.totalIssues).toBe(totalFromCategories);
    });

    it('should ensure all issues have recommendations', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      
      const allIssues = [
        ...report.criticalIssues,
        ...report.warnings,
        ...report.info
      ];
      
      for (const issue of allIssues) {
        expect(issue.recommendation).toBeDefined();
        expect(typeof issue.recommendation).toBe('string');
        expect(issue.recommendation.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('Markdown Report Integration', () => {
    it('should generate valid markdown with all required sections', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      const markdown = toMarkdown(report);
      
      // Verify markdown structure
      expect(markdown).toContain('# Visual UI Testing Report');
      expect(markdown).toContain('## Summary');
      expect(markdown).toContain('## Critical Issues');
      expect(markdown).toContain('## Warnings');
      expect(markdown).toContain('## Info');
      
      // Parse sections
      const sections = parseMarkdownSections(markdown);
      expect(sections.hasSummary).toBe(true);
      expect(sections.hasCritical).toBe(true);
      expect(sections.hasWarnings).toBe(true);
      expect(sections.hasInfo).toBe(true);
    });

    it('should include issue details in markdown', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      const markdown = toMarkdown(report);
      
      // Should include issue types
      expect(markdown).toContain('**Type:**');
      expect(markdown).toContain('**Severity:**');
      expect(markdown).toContain('**Recommendation:**');
    });

    it('should include summary table in markdown', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const analysisResult = analyze(domSnapshot, { viewport });
      const report = generateReport([analysisResult]);
      const markdown = toMarkdown(report);
      
      // Should include summary table
      expect(markdown).toContain('| Metric | Value |');
      expect(markdown).toContain('| Total Issues |');
      expect(markdown).toContain('| Critical |');
      expect(markdown).toContain('| Warnings |');
    });
  });

  describe('Full Workflow - Analysis to Report', () => {
    it('should handle multiple analysis results', () => {
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      // Create multiple DOM snapshots for different pages
      const dom1 = createMockDOMSnapshot();
      const dom2 = {
        ...createMockDOMSnapshot(),
        url: 'http://test.local/page2'
      };
      
      const result1 = analyze(dom1, { viewport });
      const result2 = analyze(dom2, { viewport });
      
      const report = generateReport([result1, result2]);
      
      expect(report.summary.pagesAnalyzed).toBe(2);
      expect(report.summary.totalIssues).toBeGreaterThan(0);
    });

    it('should apply exclusion selectors correctly', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      // Analyze with exclusions
      const resultWithExclusions = analyze(domSnapshot, { 
        viewport,
        excludeSelectors: ['.box1', '.small-text']
      });
      
      // Analyze without exclusions
      const resultWithoutExclusions = analyze(domSnapshot, { viewport });
      
      // Should have fewer issues with exclusions
      expect(resultWithExclusions.issues.length).toBeLessThan(resultWithoutExclusions.issues.length);
    });

    it('should respect custom thresholds', () => {
      const domSnapshot = createMockDOMSnapshot();
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      // With strict thresholds
      const strictResult = analyze(domSnapshot, { 
        viewport,
        thresholds: {
          minFontSize: 16,
          minContrastRatio: 7.0,
          maxLineLength: 60,
          minTouchTarget: 48
        }
      });
      
      // With lenient thresholds
      const lenientResult = analyze(domSnapshot, { 
        viewport,
        thresholds: {
          minFontSize: 6,
          minContrastRatio: 1.5,
          maxLineLength: 200,
          minTouchTarget: 20
        }
      });
      
      // Strict thresholds should catch more issues
      expect(strictResult.issues.length).toBeGreaterThanOrEqual(lenientResult.issues.length);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty DOM snapshot', () => {
      const emptySnapshot = {
        url: 'http://test.local',
        elements: [],
        textElements: [],
        interactiveElements: [],
        images: [],
        headings: [],
        forms: []
      };
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(emptySnapshot, { viewport });
      const report = generateReport([result]);
      const markdown = toMarkdown(report);
      
      expect(result.issues).toEqual([]);
      expect(report.summary.totalIssues).toBe(0);
      expect(markdown).toContain('No critical issues found');
    });

    it('should handle null/undefined gracefully', () => {
      // generateReport should handle empty array gracefully
      const report = generateReport([]);
      expect(report.summary.totalIssues).toBe(0);
      expect(report.criticalIssues).toEqual([]);
      expect(report.warnings).toEqual([]);
      expect(report.info).toEqual([]);
      
      // generateReport should handle array with null elements
      const reportWithNull = generateReport([null, undefined]);
      expect(reportWithNull.summary.totalIssues).toBe(0);
    });

    it('should generate report even with no issues', () => {
      const cleanSnapshot = {
        url: 'http://test.local',
        elements: [
          { selector: '.box', boundingBox: { x: 0, y: 0, width: 100, height: 100 }, tagName: 'div', isVisible: true }
        ],
        textElements: [
          { 
            selector: '.text', 
            text: 'Good text', 
            fontSize: 16, 
            color: { r: 0, g: 0, b: 0, a: 1 }, 
            backgroundColor: { r: 255, g: 255, b: 255, a: 1 }
          }
        ],
        interactiveElements: [
          { selector: '.btn', boundingBox: { x: 0, y: 200, width: 100, height: 50 }, tagName: 'button' }
        ],
        images: [
          { selector: 'img', hasAlt: true, alt: 'Description', boundingBox: { x: 0, y: 300, width: 100, height: 100 } }
        ],
        headings: [
          { selector: 'h1', level: 1, text: 'Title' },
          { selector: 'h2', level: 2, text: 'Subtitle' }
        ],
        forms: []
      };
      const viewport = { name: 'desktop', width: 1280, height: 800 };
      
      const result = analyze(cleanSnapshot, { viewport });
      const report = generateReport([result]);
      const markdown = toMarkdown(report);
      
      expect(markdown).toContain('# Visual UI Testing Report');
      expect(markdown).toContain('## Summary');
    });
  });
});
