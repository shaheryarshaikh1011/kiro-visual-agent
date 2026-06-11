/**
 * Property-based tests for Accessibility Checker
 * Tests image alt text detection, heading hierarchy validation, and ARIA label validation
 * 
 * **Feature: visual-ui-testing-agent, Property 11, 12, 13**
 * **Validates: Requirements 5.1, 5.2, 5.4**
 */

const fc = require('fast-check');
const { 
  checkImageAltText, 
  checkHeadingHierarchy, 
  checkAriaLabels,
  ROLES_REQUIRING_LABELS
} = require('../../src/checkers/accessibilityChecker');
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
 * Generator for selector string
 */
const fcSelector = () => fc.string({ minLength: 1, maxLength: 50 })
  .map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`);

/**
 * Generator for non-empty string (for alt text)
 */
const fcNonEmptyString = () => fc.string({ minLength: 1, maxLength: 100 })
  .filter(s => s.trim().length > 0);

/**
 * Generator for empty or whitespace-only string
 */
const fcEmptyOrWhitespace = () => fc.oneof(
  fc.constant(''),
  fc.constant('   '),
  fc.constant('\t'),
  fc.constant('\n'),
  fc.constant('  \t\n  ')
);

/**
 * Generator for image element WITH valid alt text
 */
const fcImageWithAlt = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('img'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  src: fc.webUrl(),
  alt: fcNonEmptyString(),
  hasAlt: fc.constant(true)
});

/**
 * Generator for image element WITHOUT alt text (missing hasAlt)
 */
const fcImageWithoutAlt = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('img'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  src: fc.webUrl(),
  alt: fc.oneof(fc.constant(''), fc.constant(undefined)),
  hasAlt: fc.constant(false)
});

/**
 * Generator for image element with hasAlt=true but empty/whitespace alt
 */
const fcImageWithEmptyAlt = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('img'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  src: fc.webUrl(),
  alt: fcEmptyOrWhitespace(),
  hasAlt: fc.constant(true)
});

/**
 * Generator for valid heading element
 */
const fcHeadingElement = (levelArb) => fc.record({
  selector: fcSelector(),
  tagName: levelArb.map(l => `h${l}`),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  level: levelArb,
  text: fc.string({ minLength: 1, maxLength: 100 })
});

/**
 * Generator for element with ARIA role that requires a label
 */
const fcElementWithRole = (withLabel) => {
  const roleArb = fc.constantFrom(...ROLES_REQUIRING_LABELS);
  
  if (withLabel) {
    return fc.record({
      selector: fcSelector(),
      tagName: fc.constantFrom('div', 'span', 'button', 'a'),
      boundingBox: fcBoundingBox(),
      computedStyles: fc.constant({}),
      attributes: fc.oneof(
        // Has aria-label
        fc.record({
          role: roleArb,
          'aria-label': fcNonEmptyString()
        }),
        // Has aria-labelledby
        fc.record({
          role: roleArb,
          'aria-labelledby': fcNonEmptyString()
        }),
        // Has both
        fc.record({
          role: roleArb,
          'aria-label': fcNonEmptyString(),
          'aria-labelledby': fcNonEmptyString()
        })
      ),
      isVisible: fc.constant(true),
      isInteractive: fc.constant(true)
    });
  } else {
    return fc.record({
      selector: fcSelector(),
      tagName: fc.constantFrom('div', 'span', 'button', 'a'),
      boundingBox: fcBoundingBox(),
      computedStyles: fc.constant({}),
      attributes: fc.oneof(
        // No aria-label or aria-labelledby
        fc.record({
          role: roleArb
        }),
        // Empty aria-label
        fc.record({
          role: roleArb,
          'aria-label': fcEmptyOrWhitespace()
        }),
        // Empty aria-labelledby
        fc.record({
          role: roleArb,
          'aria-labelledby': fcEmptyOrWhitespace()
        })
      ),
      isVisible: fc.constant(true),
      isInteractive: fc.constant(true)
    });
  }
};

/**
 * Generator for element without ARIA role (should not be checked)
 */
const fcElementWithoutRole = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constantFrom('div', 'span', 'p'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false)
});

describe('Accessibility Checker - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 11: Image Alt Text Detection**
   * **Validates: Requirements 5.1**
   * 
   * For any image element without an `alt` attribute or with empty alt text,
   * the accessibility checker SHALL generate an alt text issue.
   */
  describe('Property 11: Image Alt Text Detection', () => {
    test('images without alt attribute generate an alt-text issue', () => {
      fc.assert(
        fc.property(
          fcImageWithoutAlt(),
          (image) => {
            const issues = checkImageAltText([image]);

            // Should generate exactly one alt-text issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('alt-text');
            expect(issues[0].severity).toBe('critical');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('images with empty/whitespace alt text generate an alt-text issue', () => {
      fc.assert(
        fc.property(
          fcImageWithEmptyAlt(),
          (image) => {
            const issues = checkImageAltText([image]);

            // Should generate exactly one alt-text issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('alt-text');
            expect(issues[0].severity).toBe('critical');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('images with valid alt text generate no issues', () => {
      fc.assert(
        fc.property(
          fcImageWithAlt(),
          (image) => {
            const issues = checkImageAltText([image]);

            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all alt-text issues have valid structure and recommendations', () => {
      fc.assert(
        fc.property(
          fcImageWithoutAlt(),
          (image) => {
            const issues = checkImageAltText([image]);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
              expect(issue.recommendation.toLowerCase()).toContain('alt');
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('mixed images with and without alt only flag missing ones', () => {
      fc.assert(
        fc.property(
          fc.array(fcImageWithoutAlt(), { minLength: 1, maxLength: 5 }),
          fc.array(fcImageWithAlt(), { minLength: 1, maxLength: 5 }),
          (withoutAlt, withAlt) => {
            const allImages = [...withoutAlt, ...withAlt];
            const issues = checkImageAltText(allImages);

            // Should have exactly as many issues as images without alt
            expect(issues.length).toBe(withoutAlt.length);
            expect(issues.every(i => i.type === 'alt-text')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  /**
   * **Feature: visual-ui-testing-agent, Property 12: Heading Hierarchy Validation**
   * **Validates: Requirements 5.2**
   * 
   * For any sequence of heading elements (h1-h6), the accessibility checker SHALL verify
   * that heading levels do not skip (e.g., h1 followed by h3 without h2).
   * Skipped levels SHALL generate a hierarchy issue.
   */
  describe('Property 12: Heading Hierarchy Validation', () => {
    test('heading sequences that skip levels generate hierarchy issues', () => {
      fc.assert(
        fc.property(
          // Generate a starting level 1-4 (to allow room for skipping)
          fc.integer({ min: 1, max: 4 }),
          // Generate amount to skip (2-3 levels)
          fc.integer({ min: 2, max: 3 }),
          (startLevel, skipAmount) => {
            const nextLevel = Math.min(startLevel + skipAmount, 6);
            
            // Only test if we actually skip levels
            if (nextLevel <= startLevel + 1) return;

            const firstHeading = {
              selector: '#heading1',
              tagName: `h${startLevel}`,
              boundingBox: { x: 0, y: 0, width: 100, height: 30 },
              level: startLevel,
              text: 'First Heading'
            };

            const secondHeading = {
              selector: '#heading2',
              tagName: `h${nextLevel}`,
              boundingBox: { x: 0, y: 50, width: 100, height: 30 },
              level: nextLevel,
              text: 'Second Heading'
            };

            const issues = checkHeadingHierarchy([firstHeading, secondHeading]);

            // Should generate exactly one hierarchy issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('heading-hierarchy');
            expect(issues[0].severity).toBe('warning');
            expect(issues[0].message).toContain(`h${startLevel}`);
            expect(issues[0].message).toContain(`h${nextLevel}`);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('consecutive heading levels generate no issues', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }),
          (startLevel) => {
            const headings = [
              {
                selector: '#h1',
                tagName: `h${startLevel}`,
                boundingBox: { x: 0, y: 0, width: 100, height: 30 },
                level: startLevel,
                text: 'Heading 1'
              },
              {
                selector: '#h2',
                tagName: `h${startLevel + 1}`,
                boundingBox: { x: 0, y: 50, width: 100, height: 30 },
                level: startLevel + 1,
                text: 'Heading 2'
              }
            ];

            const issues = checkHeadingHierarchy(headings);

            // Should generate no issues for consecutive levels
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('same heading levels generate no issues', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 6 }),
          fc.integer({ min: 2, max: 5 }),
          (level, count) => {
            const headings = Array.from({ length: count }, (_, i) => ({
              selector: `#heading${i}`,
              tagName: `h${level}`,
              boundingBox: { x: 0, y: i * 50, width: 100, height: 30 },
              level: level,
              text: `Heading ${i}`
            }));

            const issues = checkHeadingHierarchy(headings);

            // Same levels repeated should not generate issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('decreasing heading levels generate no issues', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 6 }),
          (startLevel) => {
            // h3 followed by h1 is valid (decreasing)
            const headings = [
              {
                selector: '#h1',
                tagName: `h${startLevel}`,
                boundingBox: { x: 0, y: 0, width: 100, height: 30 },
                level: startLevel,
                text: 'Heading 1'
              },
              {
                selector: '#h2',
                tagName: `h${startLevel - 2}`,
                boundingBox: { x: 0, y: 50, width: 100, height: 30 },
                level: startLevel - 2,
                text: 'Heading 2'
              }
            ];

            const issues = checkHeadingHierarchy(headings);

            // Decreasing levels should not generate issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all heading hierarchy issues have valid structure', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 3 }),
          (startLevel) => {
            const headings = [
              {
                selector: '#h1',
                tagName: `h${startLevel}`,
                boundingBox: { x: 0, y: 0, width: 100, height: 30 },
                level: startLevel,
                text: 'First'
              },
              {
                selector: '#h2',
                tagName: `h${startLevel + 3}`,
                boundingBox: { x: 0, y: 50, width: 100, height: 30 },
                level: startLevel + 3,
                text: 'Skipped'
              }
            ];

            const issues = checkHeadingHierarchy(headings);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: visual-ui-testing-agent, Property 13: ARIA Label Validation**
   * **Validates: Requirements 5.4**
   * 
   * For any element with an ARIA role that requires a label (button, link, img with role),
   * the accessibility checker SHALL verify presence of aria-label or aria-labelledby.
   * Missing labels SHALL generate an issue.
   */
  describe('Property 13: ARIA Label Validation', () => {
    test('elements with roles requiring labels but missing labels generate issues', () => {
      fc.assert(
        fc.property(
          fcElementWithRole(false),
          (element) => {
            const issues = checkAriaLabels([element]);

            // Should generate exactly one aria-label issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('aria-label');
            expect(issues[0].severity).toBe('warning');
            expect(issues[0].message).toContain('role');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('elements with roles requiring labels and having labels generate no issues', () => {
      fc.assert(
        fc.property(
          fcElementWithRole(true),
          (element) => {
            const issues = checkAriaLabels([element]);

            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('elements without ARIA roles generate no issues', () => {
      fc.assert(
        fc.property(
          fcElementWithoutRole(),
          (element) => {
            const issues = checkAriaLabels([element]);

            // Should generate no issues for elements without roles
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all aria-label issues have valid structure and recommendations', () => {
      fc.assert(
        fc.property(
          fcElementWithRole(false),
          (element) => {
            const issues = checkAriaLabels([element]);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
              expect(issue.recommendation.toLowerCase()).toContain('aria');
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('mixed elements with and without labels only flag missing ones', () => {
      fc.assert(
        fc.property(
          fc.array(fcElementWithRole(false), { minLength: 1, maxLength: 5 }),
          fc.array(fcElementWithRole(true), { minLength: 1, maxLength: 5 }),
          (withoutLabels, withLabels) => {
            const allElements = [...withoutLabels, ...withLabels];
            const issues = checkAriaLabels(allElements);

            // Should have exactly as many issues as elements without labels
            expect(issues.length).toBe(withoutLabels.length);
            expect(issues.every(i => i.type === 'aria-label')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Edge case tests
  describe('Edge Cases', () => {
    test('empty arrays produce no issues', () => {
      expect(checkImageAltText([])).toEqual([]);
      expect(checkHeadingHierarchy([])).toEqual([]);
      expect(checkAriaLabels([])).toEqual([]);
    });

    test('null/undefined inputs produce no issues', () => {
      expect(checkImageAltText(null)).toEqual([]);
      expect(checkImageAltText(undefined)).toEqual([]);
      expect(checkHeadingHierarchy(null)).toEqual([]);
      expect(checkHeadingHierarchy(undefined)).toEqual([]);
      expect(checkAriaLabels(null)).toEqual([]);
      expect(checkAriaLabels(undefined)).toEqual([]);
    });

    test('handles array with null elements gracefully', () => {
      const images = [null, undefined, { selector: '#img', hasAlt: false, boundingBox: { x: 0, y: 0, width: 100, height: 100 } }];
      const issues = checkImageAltText(images);
      expect(issues.length).toBe(1);
    });

    test('single heading generates no hierarchy issues', () => {
      const headings = [
        { selector: '#h1', level: 3, boundingBox: { x: 0, y: 0, width: 100, height: 30 }, text: 'Single' }
      ];
      const issues = checkHeadingHierarchy(headings);
      expect(issues.length).toBe(0);
    });

    test('elements with invalid heading levels are filtered out', () => {
      const headings = [
        { selector: '#h1', level: 0, boundingBox: { x: 0, y: 0, width: 100, height: 30 }, text: 'Invalid' },
        { selector: '#h2', level: 7, boundingBox: { x: 0, y: 50, width: 100, height: 30 }, text: 'Invalid' },
        { selector: '#h3', level: 1, boundingBox: { x: 0, y: 100, width: 100, height: 30 }, text: 'Valid' }
      ];
      const issues = checkHeadingHierarchy(headings);
      // Only one valid heading, so no hierarchy issues possible
      expect(issues.length).toBe(0);
    });
  });
});
