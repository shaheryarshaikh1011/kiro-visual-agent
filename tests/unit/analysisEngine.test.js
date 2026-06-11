/**
 * Analysis Engine - Unit Tests
 * 
 * Tests for the analysis engine module that orchestrates all checkers
 * Requirements: 2.1, 2.2, 3.1, 3.2, 4.1, 5.1
 */

const {
  analyze,
  runCheck,
  CHECK_TYPES,
  filterExcludedElements,
  calculateTotalElements,
  groupIssuesByType,
  groupIssuesBySeverity
} = require('../../src/analysis/analysisEngine');

describe('Analysis Engine - Unit Tests', () => {
  describe('CHECK_TYPES', () => {
    it('contains all expected check types', () => {
      expect(CHECK_TYPES).toContain('layout');
      expect(CHECK_TYPES).toContain('typography');
      expect(CHECK_TYPES).toContain('interactive');
      expect(CHECK_TYPES).toContain('accessibility');
      expect(CHECK_TYPES).toHaveLength(4);
    });
  });

  describe('filterExcludedElements', () => {
    it('returns original array when no exclusions specified', () => {
      const elements = [
        { selector: '.foo' },
        { selector: '.bar' }
      ];
      const result = filterExcludedElements(elements, []);
      expect(result).toEqual(elements);
    });

    it('filters elements matching exclusion selectors', () => {
      const elements = [
        { selector: '.foo' },
        { selector: '.bar' },
        { selector: '.baz' }
      ];
      const result = filterExcludedElements(elements, ['.bar']);
      expect(result).toHaveLength(2);
      expect(result.find(e => e.selector === '.bar')).toBeUndefined();
    });

    it('handles null/undefined inputs gracefully', () => {
      expect(filterExcludedElements(null, [])).toBeNull();
      expect(filterExcludedElements(undefined, [])).toBeUndefined();
      expect(filterExcludedElements([], null)).toEqual([]);
    });
  });

  describe('calculateTotalElements', () => {
    it('returns 0 for empty/null data', () => {
      expect(calculateTotalElements(null)).toBe(0);
      expect(calculateTotalElements({})).toBe(0);
    });

    it('returns max count across all element types', () => {
      const data = {
        elements: [1, 2, 3, 4, 5],
        textElements: [1, 2, 3],
        images: [1, 2]
      };
      expect(calculateTotalElements(data)).toBe(5);
    });
  });

  describe('groupIssuesByType', () => {
    it('groups issues by their type', () => {
      const issues = [
        { type: 'overlap', severity: 'warning' },
        { type: 'overlap', severity: 'warning' },
        { type: 'contrast', severity: 'warning' }
      ];
      const result = groupIssuesByType(issues);
      expect(result).toEqual({
        overlap: 2,
        contrast: 1
      });
    });

    it('returns empty object for empty array', () => {
      expect(groupIssuesByType([])).toEqual({});
    });
  });

  describe('groupIssuesBySeverity', () => {
    it('groups issues by their severity', () => {
      const issues = [
        { type: 'overlap', severity: 'warning' },
        { type: 'contrast', severity: 'critical' },
        { type: 'font-size', severity: 'warning' }
      ];
      const result = groupIssuesBySeverity(issues);
      expect(result).toEqual({
        warning: 2,
        critical: 1
      });
    });
  });

  describe('runCheck', () => {
    const viewport = { name: 'desktop', width: 1280, height: 800 };

    it('returns empty array for invalid check type', () => {
      const result = runCheck('invalid', {}, { viewport });
      expect(result).toEqual([]);
    });

    it('runs layout check and detects overlaps', () => {
      const data = {
        elements: [
          { selector: '.box1', boundingBox: { x: 0, y: 0, width: 100, height: 100 } },
          { selector: '.box2', boundingBox: { x: 50, y: 50, width: 100, height: 100 } }
        ]
      };
      const result = runCheck('layout', data, { viewport });
      expect(result.length).toBeGreaterThan(0);
      expect(result.some(issue => issue.type === 'overlap')).toBe(true);
    });

    it('runs typography check and detects small fonts', () => {
      const data = {
        textElements: [
          { selector: '.small', text: 'Hello', fontSize: 8, color: { r: 0, g: 0, b: 0, a: 1 }, backgroundColor: { r: 255, g: 255, b: 255, a: 1 } }
        ]
      };
      const result = runCheck('typography', data, { viewport, thresholds: { minFontSize: 12 } });
      expect(result.length).toBeGreaterThan(0);
      expect(result.some(issue => issue.type === 'font-size')).toBe(true);
    });

    it('runs interactive check and detects small touch targets', () => {
      const data = {
        interactiveElements: [
          { selector: '.btn', boundingBox: { x: 0, y: 0, width: 20, height: 20 } }
        ]
      };
      const result = runCheck('interactive', data, { viewport });
      expect(result.length).toBeGreaterThan(0);
      expect(result.some(issue => issue.type === 'touch-target')).toBe(true);
    });

    it('runs accessibility check and detects missing alt text', () => {
      const data = {
        images: [
          { selector: 'img', hasAlt: false }
        ]
      };
      const result = runCheck('accessibility', data, { viewport });
      expect(result.length).toBeGreaterThan(0);
      expect(result.some(issue => issue.type === 'alt-text')).toBe(true);
    });
  });

  describe('analyze', () => {
    const viewport = { name: 'desktop', width: 1280, height: 800 };

    it('returns valid analysis result structure', () => {
      const result = analyze({}, { viewport });
      
      expect(result).toHaveProperty('issues');
      expect(result).toHaveProperty('metrics');
      expect(result).toHaveProperty('timestamp');
      expect(result).toHaveProperty('viewport');
      expect(result.metrics).toHaveProperty('totalElements');
      expect(result.metrics).toHaveProperty('issueCount');
      expect(result.metrics).toHaveProperty('issuesByType');
      expect(result.metrics).toHaveProperty('issuesBySeverity');
    });

    it('runs all checks by default', () => {
      const data = {
        elements: [
          { selector: '.box1', boundingBox: { x: 0, y: 0, width: 100, height: 100 } },
          { selector: '.box2', boundingBox: { x: 50, y: 50, width: 100, height: 100 } }
        ],
        textElements: [
          { selector: '.small', text: 'Test', fontSize: 8 }
        ],
        images: [
          { selector: 'img', hasAlt: false }
        ]
      };
      
      const result = analyze(data, { viewport });
      
      // Should find issues from multiple check types
      const types = new Set(result.issues.map(i => i.type));
      expect(types.size).toBeGreaterThan(1);
    });

    it('respects disabled checks', () => {
      const data = {
        elements: [
          { selector: '.box1', boundingBox: { x: 0, y: 0, width: 100, height: 100 } },
          { selector: '.box2', boundingBox: { x: 50, y: 50, width: 100, height: 100 } }
        ],
        images: [
          { selector: 'img', hasAlt: false }
        ]
      };
      
      const result = analyze(data, { 
        viewport,
        checks: {
          layout: false,
          typography: false,
          interactive: false,
          accessibility: true
        }
      });
      
      // Should only find accessibility issues
      expect(result.issues.every(i => i.type === 'alt-text')).toBe(true);
    });

    it('applies exclusion selectors', () => {
      const data = {
        elements: [
          { selector: '.box1', boundingBox: { x: 0, y: 0, width: 100, height: 100 } },
          { selector: '.excluded', boundingBox: { x: 50, y: 50, width: 100, height: 100 } }
        ]
      };
      
      const resultWithExclusion = analyze(data, { 
        viewport,
        excludeSelectors: ['.excluded'],
        checks: { layout: true, typography: false, interactive: false, accessibility: false }
      });
      
      // Should not find overlaps because one element is excluded
      expect(resultWithExclusion.issues.filter(i => i.type === 'overlap')).toHaveLength(0);
    });

    it('includes timestamp in result', () => {
      const before = new Date();
      const result = analyze({}, { viewport });
      const after = new Date();
      
      expect(result.timestamp).toBeInstanceOf(Date);
      expect(result.timestamp >= before).toBe(true);
      expect(result.timestamp <= after).toBe(true);
    });

    it('includes viewport in result', () => {
      const result = analyze({}, { viewport });
      expect(result.viewport).toEqual(viewport);
    });

    it('uses default viewport when not specified', () => {
      const result = analyze({}, {});
      expect(result.viewport).toHaveProperty('width');
      expect(result.viewport).toHaveProperty('height');
    });
  });
});
