/**
 * Property-based tests for font size threshold detection
 * **Feature: visual-ui-testing-agent, Property 5: Font Size Threshold Detection**
 * **Validates: Requirements 3.1**
 */

const fc = require('fast-check');
const { checkFontSizes, DEFAULT_MIN_FONT_SIZE } = require('../../src/checkers/typographyChecker');
const { createColor } = require('../../src/models/color');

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
 * Generator for valid Color objects
 */
const fcColor = () => fc.record({
  r: fc.integer({ min: 0, max: 255 }),
  g: fc.integer({ min: 0, max: 255 }),
  b: fc.integer({ min: 0, max: 255 }),
  a: fc.constant(1)
});

/**
 * Generator for valid TextElement objects with configurable fontSize
 */
const fcTextElement = (fontSizeArbitrary) => fc.record({
  selector: fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  tagName: fc.constantFrom('p', 'span', 'div', 'h1', 'h2', 'li'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  text: fc.string({ minLength: 1, maxLength: 100 }),
  fontSize: fontSizeArbitrary,
  fontFamily: fc.constantFrom('Arial', 'sans-serif', 'Helvetica', 'Georgia'),
  color: fcColor(),
  backgroundColor: fcColor(),
  lineHeight: fc.integer({ min: 12, max: 72 }),
  isTruncated: fc.boolean()
});

/**
 * Generator for text element with font size below threshold
 */
const fcTextElementBelowThreshold = (threshold = DEFAULT_MIN_FONT_SIZE) =>
  fcTextElement(fc.integer({ min: 1, max: threshold - 1 }));

/**
 * Generator for text element with font size at or above threshold
 */
const fcTextElementAtOrAboveThreshold = (threshold = DEFAULT_MIN_FONT_SIZE) =>
  fcTextElement(fc.integer({ min: threshold, max: 72 }));

describe('Font Size Threshold Detection - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 5: Font Size Threshold Detection**
   * **Validates: Requirements 3.1**
   * 
   * For any text element with computed fontSize less than the configured minimum (default 12px),
   * the typography checker SHALL generate a readability issue.
   * For any text element with fontSize >= minimum, no font size issue SHALL be generated.
   */
  describe('Property 5: Font Size Threshold Detection', () => {
    test('any text element with fontSize below threshold generates a font-size issue', () => {
      fc.assert(
        fc.property(
          fcTextElementBelowThreshold(),
          fc.integer({ min: 12, max: 24 }), // configurable threshold
          (textElement, threshold) => {
            // Ensure fontSize is below this specific threshold
            textElement.fontSize = Math.min(textElement.fontSize, threshold - 1);
            
            const issues = checkFontSizes([textElement], { minFontSize: threshold });
            
            // Should generate exactly one issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('font-size');
            expect(issues[0].severity).toBe('warning');
            expect(issues[0].selector).toBe(textElement.selector);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('any text element with fontSize at or above threshold generates no font-size issue', () => {
      fc.assert(
        fc.property(
          fcTextElementAtOrAboveThreshold(),
          fc.integer({ min: 8, max: 20 }), // configurable threshold
          (textElement, threshold) => {
            // Ensure fontSize is at or above this specific threshold
            textElement.fontSize = Math.max(textElement.fontSize, threshold);
            
            const issues = checkFontSizes([textElement], { minFontSize: threshold });
            
            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('font size exactly at threshold generates no issue', () => {
      fc.assert(
        fc.property(
          fcTextElement(fc.constant(12)),
          fc.integer({ min: 8, max: 24 }),
          (textElement, threshold) => {
            // Set font size exactly at threshold
            textElement.fontSize = threshold;
            
            const issues = checkFontSizes([textElement], { minFontSize: threshold });
            
            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('uses default threshold (12px) when no option specified', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 11 }), // below default threshold
          (fontSize) => {
            const textElement = {
              selector: '#test',
              fontSize,
              boundingBox: { x: 0, y: 0, width: 100, height: 20 }
            };
            
            const issues = checkFontSizes([textElement]);
            
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('font-size');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multiple text elements are all checked independently', () => {
      fc.assert(
        fc.property(
          fc.array(fcTextElement(fc.integer({ min: 1, max: 72 })), { minLength: 1, maxLength: 10 }),
          fc.integer({ min: 10, max: 20 }),
          (textElements, threshold) => {
            const issues = checkFontSizes(textElements, { minFontSize: threshold });
            
            // Count elements below threshold
            const elementsBelow = textElements.filter(el => el.fontSize < threshold);
            
            // Should generate exactly one issue per element below threshold
            expect(issues.length).toBe(elementsBelow.length);
            
            // All issues should be of type 'font-size'
            issues.forEach(issue => {
              expect(issue.type).toBe('font-size');
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    test('empty array produces no issues', () => {
      const issues = checkFontSizes([]);
      expect(issues.length).toBe(0);
    });

    test('handles invalid input gracefully', () => {
      expect(checkFontSizes(null)).toEqual([]);
      expect(checkFontSizes(undefined)).toEqual([]);
      expect(checkFontSizes([null, undefined])).toEqual([]);
      expect(checkFontSizes([{ selector: '#test' }])).toEqual([]); // missing fontSize
    });
  });
});
