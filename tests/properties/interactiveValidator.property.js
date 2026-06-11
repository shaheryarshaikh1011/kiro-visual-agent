/**
 * Property-based tests for Interactive Element Validator
 * Tests touch target validation, form label association, and navigation link validation
 * 
 * **Feature: visual-ui-testing-agent, Property 8, 9, 10**
 * **Validates: Requirements 4.1, 4.2, 4.4**
 */

const fc = require('fast-check');
const { checkTouchTargets, checkFormLabels, checkNavigation, DEFAULT_MIN_TOUCH_TARGET } = require('../../src/checkers/interactiveValidator');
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
 * Generator for interactive element with configurable dimensions
 */
const fcInteractiveElement = (widthArb, heightArb) => fc.record({
  selector: fcSelector(),
  tagName: fc.constantFrom('button', 'a', 'input'),
  boundingBox: fc.record({
    x: fc.integer({ min: 0, max: 2000 }),
    y: fc.integer({ min: 0, max: 2000 }),
    width: widthArb,
    height: heightArb
  }),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(true)
});

/**
 * Generator for element that is TOO SMALL (below minimum touch target)
 * At least one dimension must be below the threshold
 */
const fcTooSmallElement = (minSize = DEFAULT_MIN_TOUCH_TARGET) => {
  return fc.oneof(
    // Width too small
    fcInteractiveElement(
      fc.integer({ min: 1, max: minSize - 1 }),
      fc.integer({ min: 1, max: 500 })
    ),
    // Height too small
    fcInteractiveElement(
      fc.integer({ min: 1, max: 500 }),
      fc.integer({ min: 1, max: minSize - 1 })
    ),
    // Both too small
    fcInteractiveElement(
      fc.integer({ min: 1, max: minSize - 1 }),
      fc.integer({ min: 1, max: minSize - 1 })
    )
  );
};

/**
 * Generator for element that meets minimum touch target size
 * Both dimensions must be >= threshold
 */
const fcAdequateSizeElement = (minSize = DEFAULT_MIN_TOUCH_TARGET) => {
  return fcInteractiveElement(
    fc.integer({ min: minSize, max: 500 }),
    fc.integer({ min: minSize, max: 500 })
  );
};

/**
 * Generator for form element without a label
 */
const fcFormElementWithoutLabel = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('input'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(true),
  type: fc.constantFrom('text', 'email', 'password', 'number', 'tel'),
  name: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/[^a-zA-Z0-9]/g, '')),
  id: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/[^a-zA-Z0-9]/g, '')),
  hasLabel: fc.constant(false)
});

/**
 * Generator for form element with a label
 */
const fcFormElementWithLabel = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('input'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(true),
  type: fc.constantFrom('text', 'email', 'password', 'number', 'tel'),
  name: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/[^a-zA-Z0-9]/g, '')),
  id: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/[^a-zA-Z0-9]/g, '')),
  hasLabel: fc.constant(true),
  labelText: fc.string({ minLength: 1, maxLength: 50 })
});


/**
 * Generator for navigation link with valid href
 */
const fcValidNavLink = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('a'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.record({
    href: fc.oneof(
      fc.webUrl(),
      fc.string({ minLength: 1, maxLength: 50 }).map(s => `/${s.replace(/[^a-zA-Z0-9/]/g, '')}`),
      fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, '')}`)
    ).filter(href => href && href.trim() !== '' && href !== '#')
  }),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(true)
});

/**
 * Generator for navigation link with invalid/missing href
 */
const fcInvalidNavLink = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('a'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.oneof(
    fc.constant({}), // No href
    fc.constant({ href: '' }), // Empty href
    fc.constant({ href: '#' }), // Just hash
    fc.constant({ href: '   ' }) // Whitespace only
  ),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(true)
});

/**
 * Generator for hidden navigation link
 */
const fcHiddenNavLink = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constant('a'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.record({
    href: fc.webUrl()
  }),
  isVisible: fc.constant(false), // Not visible
  isInteractive: fc.constant(true)
});

describe('Interactive Element Validator - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 8: Touch Target Size Validation**
   * **Validates: Requirements 4.1**
   * 
   * For any interactive element (button, link) with width < 44px OR height < 44px,
   * the interactive validator SHALL report a touch target issue.
   */
  describe('Property 8: Touch Target Size Validation', () => {
    test('elements smaller than 44x44 generate a touch target issue', () => {
      fc.assert(
        fc.property(
          fcTooSmallElement(),
          (element) => {
            const issues = checkTouchTargets([element]);

            // Should generate exactly one touch target issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('touch-target');
            expect(issues[0].severity).toBe('warning');
            expect(issues[0].selector).toBe(element.selector);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('elements meeting 44x44 minimum generate no touch target issues', () => {
      fc.assert(
        fc.property(
          fcAdequateSizeElement(),
          (element) => {
            const issues = checkTouchTargets([element]);

            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('custom threshold is respected', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 20, max: 100 }),
          (customMin) => {
            // Element with dimensions just below custom threshold
            const smallElement = {
              selector: '#small-btn',
              tagName: 'button',
              boundingBox: { x: 0, y: 0, width: customMin - 1, height: customMin - 1 },
              isVisible: true,
              isInteractive: true
            };

            // Element with dimensions meeting custom threshold
            const adequateElement = {
              selector: '#adequate-btn',
              tagName: 'button',
              boundingBox: { x: 0, y: 0, width: customMin, height: customMin },
              isVisible: true,
              isInteractive: true
            };

            const smallIssues = checkTouchTargets([smallElement], { minTouchTarget: customMin });
            const adequateIssues = checkTouchTargets([adequateElement], { minTouchTarget: customMin });

            expect(smallIssues.length).toBe(1);
            expect(adequateIssues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all touch target issues have valid location information', () => {
      fc.assert(
        fc.property(
          fcTooSmallElement(),
          (element) => {
            const issues = checkTouchTargets([element]);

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
   * **Feature: visual-ui-testing-agent, Property 9: Form Label Association**
   * **Validates: Requirements 4.2**
   * 
   * For any form input element, the interactive validator SHALL verify the presence
   * of an associated label. Missing labels SHALL generate an issue.
   */
  describe('Property 9: Form Label Association', () => {
    test('form inputs without labels generate a form-label issue', () => {
      fc.assert(
        fc.property(
          fcFormElementWithoutLabel(),
          (element) => {
            const issues = checkFormLabels([element]);

            // Should generate exactly one form-label issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('form-label');
            expect(issues[0].severity).toBe('warning');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('form inputs with labels generate no form-label issues', () => {
      fc.assert(
        fc.property(
          fcFormElementWithLabel(),
          (element) => {
            const issues = checkFormLabels([element]);

            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all form label issues have valid structure and recommendations', () => {
      fc.assert(
        fc.property(
          fcFormElementWithoutLabel(),
          (element) => {
            const issues = checkFormLabels([element]);

            issues.forEach(issue => {
              expect(isValidIssue(issue)).toBe(true);
              expect(issue.recommendation).toBeDefined();
              expect(issue.recommendation.length).toBeGreaterThan(0);
              expect(issue.recommendation.toLowerCase()).toContain('label');
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('mixed labeled and unlabeled inputs only flag unlabeled ones', () => {
      fc.assert(
        fc.property(
          fc.array(fcFormElementWithoutLabel(), { minLength: 1, maxLength: 5 }),
          fc.array(fcFormElementWithLabel(), { minLength: 1, maxLength: 5 }),
          (unlabeled, labeled) => {
            const allElements = [...unlabeled, ...labeled];
            const issues = checkFormLabels(allElements);

            // Should have exactly as many issues as unlabeled elements
            expect(issues.length).toBe(unlabeled.length);
            expect(issues.every(i => i.type === 'form-label')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: visual-ui-testing-agent, Property 10: Navigation Link Validation**
   * **Validates: Requirements 4.4**
   * 
   * For any navigation link element, the validator SHALL verify the element is
   * visible (isVisible === true) and has a non-empty href attribute.
   * Invalid links SHALL generate an issue.
   */
  describe('Property 10: Navigation Link Validation', () => {
    test('navigation links with invalid href generate an issue', () => {
      fc.assert(
        fc.property(
          fcInvalidNavLink(),
          (element) => {
            const issues = checkNavigation([element]);

            // Should generate at least one navigation issue for invalid href
            expect(issues.some(i => i.type === 'navigation')).toBe(true);
            expect(issues.some(i => i.message.toLowerCase().includes('href'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('hidden navigation links generate a visibility issue', () => {
      fc.assert(
        fc.property(
          fcHiddenNavLink(),
          (element) => {
            const issues = checkNavigation([element]);

            // Should generate at least one navigation issue for visibility
            expect(issues.some(i => i.type === 'navigation')).toBe(true);
            expect(issues.some(i => i.message.toLowerCase().includes('visible'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('valid visible navigation links generate no issues', () => {
      fc.assert(
        fc.property(
          fcValidNavLink(),
          (element) => {
            const issues = checkNavigation([element]);

            // Should generate no issues for valid, visible links
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all navigation issues have valid structure and recommendations', () => {
      fc.assert(
        fc.property(
          fcInvalidNavLink(),
          (element) => {
            const issues = checkNavigation([element]);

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

  // Edge case tests
  describe('Edge Cases', () => {
    test('empty arrays produce no issues', () => {
      expect(checkTouchTargets([])).toEqual([]);
      expect(checkFormLabels([])).toEqual([]);
      expect(checkNavigation([])).toEqual([]);
    });

    test('null/undefined inputs produce no issues', () => {
      expect(checkTouchTargets(null)).toEqual([]);
      expect(checkTouchTargets(undefined)).toEqual([]);
      expect(checkFormLabels(null)).toEqual([]);
      expect(checkFormLabels(undefined)).toEqual([]);
      expect(checkNavigation(null)).toEqual([]);
      expect(checkNavigation(undefined)).toEqual([]);
    });

    test('elements with missing bounding boxes are skipped in touch target check', () => {
      const elements = [
        { selector: '#elem1', tagName: 'button', isVisible: true }, // missing boundingBox
        { selector: '#elem2', tagName: 'button', boundingBox: { x: 0, y: 0, width: 20, height: 20 }, isVisible: true }
      ];
      const issues = checkTouchTargets(elements);
      // Only the second element should generate an issue
      expect(issues.length).toBe(1);
      expect(issues[0].selector).toBe('#elem2');
    });

    test('handles array with null elements gracefully', () => {
      const elements = [null, undefined, { selector: '#btn', tagName: 'button', boundingBox: { x: 0, y: 0, width: 20, height: 20 } }];
      const issues = checkTouchTargets(elements);
      expect(issues.length).toBe(1);
    });
  });
});
