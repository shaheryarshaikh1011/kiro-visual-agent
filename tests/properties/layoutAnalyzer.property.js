/**
 * Property-based tests for Layout Analyzer
 * Tests overlap detection, overflow detection, and issue location completeness
 * 
 * **Feature: visual-ui-testing-agent, Property 2, 3, 4**
 * **Validates: Requirements 2.1, 2.2, 2.4**
 */

const fc = require('fast-check');
const { detectOverlaps, detectOverflows, boxesIntersect } = require('../../src/checkers/layoutAnalyzer');
const { isValidIssue } = require('../../src/models/issue');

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
 * Generator for viewport
 */
const fcViewport = () => fc.record({
  name: fc.constantFrom('mobile', 'tablet', 'desktop', 'custom'),
  width: fc.integer({ min: 320, max: 2560 }),
  height: fc.integer({ min: 480, max: 1440 })
});

/**
 * Generator for valid ElementInfo objects
 */
const fcElementInfo = (boundingBoxArbitrary = fcBoundingBox()) => fc.record({
  selector: fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  tagName: fc.constantFrom('div', 'span', 'p', 'section', 'article', 'button'),
  boundingBox: boundingBoxArbitrary,
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.boolean()
});

/**
 * Generator for two overlapping bounding boxes
 * Creates boxes that are guaranteed to overlap
 */
const fcOverlappingBoxPair = () => {
  return fc.record({
    x1: fc.integer({ min: 0, max: 1000 }),
    y1: fc.integer({ min: 0, max: 1000 }),
    width1: fc.integer({ min: 50, max: 200 }),
    height1: fc.integer({ min: 50, max: 200 }),
    overlapX: fc.integer({ min: 1, max: 49 }), // How much they overlap in X
    overlapY: fc.integer({ min: 1, max: 49 })  // How much they overlap in Y
  }).map(({ x1, y1, width1, height1, overlapX, overlapY }) => {
    // Box2 starts before box1 ends, creating overlap
    const box1 = { x: x1, y: y1, width: width1, height: height1 };
    const box2 = {
      x: x1 + width1 - overlapX,
      y: y1 + height1 - overlapY,
      width: 100,
      height: 100
    };
    return { box1, box2 };
  });
};

/**
 * Generator for two non-overlapping bounding boxes
 * Creates boxes that are guaranteed not to overlap
 */
const fcNonOverlappingBoxPair = () => {
  return fc.record({
    x1: fc.integer({ min: 0, max: 500 }),
    y1: fc.integer({ min: 0, max: 500 }),
    width1: fc.integer({ min: 50, max: 100 }),
    height1: fc.integer({ min: 50, max: 100 }),
    gap: fc.integer({ min: 1, max: 100 })
  }).map(({ x1, y1, width1, height1, gap }) => {
    // Box2 starts after box1 ends with a gap
    const box1 = { x: x1, y: y1, width: width1, height: height1 };
    const box2 = {
      x: x1 + width1 + gap,
      y: y1,
      width: 100,
      height: 100
    };
    return { box1, box2 };
  });
};

/**
 * Generator for element that overflows viewport
 */
const fcOverflowingElement = (viewport) => {
  return fc.record({
    selector: fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
    tagName: fc.constantFrom('div', 'span', 'p'),
    computedStyles: fc.constant({}),
    attributes: fc.constant({}),
    isVisible: fc.constant(true),
    isInteractive: fc.boolean(),
    overflowDirection: fc.constantFrom('right', 'bottom', 'both')
  }).map(data => {
    let boundingBox;
    if (data.overflowDirection === 'right') {
      boundingBox = {
        x: viewport.width - 50,
        y: 100,
        width: 100, // Extends past viewport.width
        height: 50
      };
    } else if (data.overflowDirection === 'bottom') {
      boundingBox = {
        x: 100,
        y: viewport.height - 50,
        width: 50,
        height: 100 // Extends past viewport.height
      };
    } else { // both
      boundingBox = {
        x: viewport.width - 50,
        y: viewport.height - 50,
        width: 100,
        height: 100
      };
    }
    return {
      selector: data.selector,
      tagName: data.tagName,
      boundingBox,
      computedStyles: data.computedStyles,
      attributes: data.attributes,
      isVisible: data.isVisible,
      isInteractive: data.isInteractive
    };
  });
};

/**
 * Generator for element that does not overflow viewport
 */
const fcNonOverflowingElement = (viewport) => {
  return fc.record({
    selector: fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
    tagName: fc.constantFrom('div', 'span', 'p'),
    x: fc.integer({ min: 0, max: Math.max(0, viewport.width - 100) }),
    y: fc.integer({ min: 0, max: Math.max(0, viewport.height - 100) }),
    computedStyles: fc.constant({}),
    attributes: fc.constant({}),
    isVisible: fc.constant(true),
    isInteractive: fc.boolean()
  }).map(data => ({
    selector: data.selector,
    tagName: data.tagName,
    boundingBox: {
      x: data.x,
      y: data.y,
      width: Math.min(50, viewport.width - data.x),
      height: Math.min(50, viewport.height - data.y)
    },
    computedStyles: data.computedStyles,
    attributes: data.attributes,
    isVisible: data.isVisible,
    isInteractive: data.isInteractive
  }));
};

describe('Layout Analyzer - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 2: Overlap Detection Accuracy**
   * **Validates: Requirements 2.1**
   * 
   * For any two element bounding boxes where the boxes geometrically intersect,
   * the layout analyzer SHALL report an overlap issue containing both element selectors.
   */
  describe('Property 2: Overlap Detection Accuracy', () => {
    test('overlapping elements generate an overlap issue with both selectors', () => {
      fc.assert(
        fc.property(
          fcOverlappingBoxPair(),
          fc.string({ minLength: 1, maxLength: 20 }).map(s => `#elem1_${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
          fc.string({ minLength: 1, maxLength: 20 }).map(s => `#elem2_${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
          ({ box1, box2 }, selector1, selector2) => {
            const elements = [
              { selector: selector1, tagName: 'div', boundingBox: box1, isVisible: true },
              { selector: selector2, tagName: 'div', boundingBox: box2, isVisible: true }
            ];

            const issues = detectOverlaps(elements);

            // Should generate exactly one overlap issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('overlap');
            
            // Issue selector should contain both element selectors
            expect(issues[0].selector).toContain(selector1);
            expect(issues[0].selector).toContain(selector2);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('non-overlapping elements generate no overlap issues', () => {
      fc.assert(
        fc.property(
          fcNonOverlappingBoxPair(),
          ({ box1, box2 }) => {
            const elements = [
              { selector: '#elem1', tagName: 'div', boundingBox: box1, isVisible: true },
              { selector: '#elem2', tagName: 'div', boundingBox: box2, isVisible: true }
            ];

            const issues = detectOverlaps(elements);

            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('boxes touching at edge only do not overlap', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 500 }),
          fc.integer({ min: 0, max: 500 }),
          fc.integer({ min: 50, max: 200 }),
          fc.integer({ min: 50, max: 200 }),
          (x, y, width, height) => {
            // Box2 starts exactly where box1 ends (touching edge)
            const box1 = { x, y, width, height };
            const box2 = { x: x + width, y, width: 100, height: 100 };

            const elements = [
              { selector: '#elem1', tagName: 'div', boundingBox: box1, isVisible: true },
              { selector: '#elem2', tagName: 'div', boundingBox: box2, isVisible: true }
            ];

            const issues = detectOverlaps(elements);

            // Touching edges should not be considered overlap
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: visual-ui-testing-agent, Property 3: Overflow Detection Accuracy**
   * **Validates: Requirements 2.2**
   * 
   * For any element bounding box that extends beyond the viewport boundaries
   * (x + width > viewport.width OR y + height > viewport.height),
   * the layout analyzer SHALL report an overflow issue.
   */
  describe('Property 3: Overflow Detection Accuracy', () => {
    test('elements extending beyond viewport generate overflow issues', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          (viewport) => {
            // Create element that overflows to the right
            const element = {
              selector: '#overflow-elem',
              tagName: 'div',
              boundingBox: {
                x: viewport.width - 50,
                y: 100,
                width: 100, // x + width > viewport.width
                height: 50
              },
              isVisible: true
            };

            const issues = detectOverflows([element], viewport);

            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('overflow');
            expect(issues[0].selector).toBe('#overflow-elem');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('elements within viewport generate no overflow issues', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          (viewport) => {
            // Create element fully within viewport
            const element = {
              selector: '#normal-elem',
              tagName: 'div',
              boundingBox: {
                x: 10,
                y: 10,
                width: Math.min(100, viewport.width - 20),
                height: Math.min(100, viewport.height - 20)
              },
              isVisible: true
            };

            const issues = detectOverflows([element], viewport);

            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('element at exact viewport boundary does not overflow', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          (viewport) => {
            // Element that ends exactly at viewport boundary
            const element = {
              selector: '#boundary-elem',
              tagName: 'div',
              boundingBox: {
                x: viewport.width - 100,
                y: viewport.height - 100,
                width: 100, // x + width === viewport.width
                height: 100 // y + height === viewport.height
              },
              isVisible: true
            };

            const issues = detectOverflows([element], viewport);

            // Exactly at boundary is not overflow
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('overflow detected in either direction (right or bottom)', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          fc.constantFrom('right', 'bottom'),
          (viewport, direction) => {
            let boundingBox;
            if (direction === 'right') {
              boundingBox = {
                x: viewport.width - 50,
                y: 0,
                width: 100, // Overflows right
                height: 50
              };
            } else {
              boundingBox = {
                x: 0,
                y: viewport.height - 50,
                width: 50,
                height: 100 // Overflows bottom
              };
            }

            const element = {
              selector: '#overflow-elem',
              tagName: 'div',
              boundingBox,
              isVisible: true
            };

            const issues = detectOverflows([element], viewport);

            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('overflow');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: visual-ui-testing-agent, Property 4: Issue Location Completeness**
   * **Validates: Requirements 2.4**
   * 
   * For any issue detected by the analysis engine, the issue object SHALL contain
   * either a non-empty selector string OR valid coordinates (bounding box with
   * non-negative x, y, width, height).
   */
  describe('Property 4: Issue Location Completeness', () => {
    test('all overlap issues have valid location (selector or coordinates)', () => {
      fc.assert(
        fc.property(
          fcOverlappingBoxPair(),
          ({ box1, box2 }) => {
            const elements = [
              { selector: '#elem1', tagName: 'div', boundingBox: box1, isVisible: true },
              { selector: '#elem2', tagName: 'div', boundingBox: box2, isVisible: true }
            ];

            const issues = detectOverlaps(elements);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              
              // Must have either selector or coordinates
              const hasSelector = typeof issue.selector === 'string' && issue.selector.length > 0;
              const hasCoordinates = issue.coordinates != null &&
                typeof issue.coordinates.x === 'number' && issue.coordinates.x >= 0 &&
                typeof issue.coordinates.y === 'number' && issue.coordinates.y >= 0 &&
                typeof issue.coordinates.width === 'number' && issue.coordinates.width >= 0 &&
                typeof issue.coordinates.height === 'number' && issue.coordinates.height >= 0;

              expect(hasSelector || hasCoordinates).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all overflow issues have valid location (selector or coordinates)', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          (viewport) => {
            const element = {
              selector: '#overflow-elem',
              tagName: 'div',
              boundingBox: {
                x: viewport.width - 50,
                y: viewport.height - 50,
                width: 100,
                height: 100
              },
              isVisible: true
            };

            const issues = detectOverflows([element], viewport);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              
              // Must have either selector or coordinates
              const hasSelector = typeof issue.selector === 'string' && issue.selector.length > 0;
              const hasCoordinates = issue.coordinates != null &&
                typeof issue.coordinates.x === 'number' && issue.coordinates.x >= 0 &&
                typeof issue.coordinates.y === 'number' && issue.coordinates.y >= 0 &&
                typeof issue.coordinates.width === 'number' && issue.coordinates.width >= 0 &&
                typeof issue.coordinates.height === 'number' && issue.coordinates.height >= 0;

              expect(hasSelector || hasCoordinates).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('issues always have non-empty recommendation', () => {
      fc.assert(
        fc.property(
          fcOverlappingBoxPair(),
          fcViewport(),
          ({ box1, box2 }, viewport) => {
            // Test overlap issues
            const overlapElements = [
              { selector: '#elem1', tagName: 'div', boundingBox: box1, isVisible: true },
              { selector: '#elem2', tagName: 'div', boundingBox: box2, isVisible: true }
            ];
            const overlapIssues = detectOverlaps(overlapElements);

            overlapIssues.forEach(issue => {
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
            });

            // Test overflow issues
            const overflowElement = {
              selector: '#overflow-elem',
              tagName: 'div',
              boundingBox: {
                x: viewport.width - 50,
                y: 100,
                width: 100,
                height: 50
              },
              isVisible: true
            };
            const overflowIssues = detectOverflows([overflowElement], viewport);

            overflowIssues.forEach(issue => {
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Edge case tests
  describe('Edge Cases', () => {
    test('empty array produces no issues', () => {
      expect(detectOverlaps([])).toEqual([]);
      expect(detectOverflows([], { name: 'test', width: 1280, height: 800 })).toEqual([]);
    });

    test('single element produces no overlap issues', () => {
      const element = {
        selector: '#single',
        tagName: 'div',
        boundingBox: { x: 0, y: 0, width: 100, height: 100 },
        isVisible: true
      };
      expect(detectOverlaps([element])).toEqual([]);
    });

    test('handles invalid input gracefully', () => {
      expect(detectOverlaps(null)).toEqual([]);
      expect(detectOverlaps(undefined)).toEqual([]);
      expect(detectOverflows(null, { name: 'test', width: 1280, height: 800 })).toEqual([]);
      expect(detectOverflows([], null)).toEqual([]);
      expect(detectOverflows([], undefined)).toEqual([]);
    });

    test('handles elements with missing bounding boxes', () => {
      const elements = [
        { selector: '#elem1', tagName: 'div' }, // missing boundingBox
        { selector: '#elem2', tagName: 'div', boundingBox: { x: 0, y: 0, width: 100, height: 100 } }
      ];
      expect(detectOverlaps(elements)).toEqual([]);
    });
  });
});
