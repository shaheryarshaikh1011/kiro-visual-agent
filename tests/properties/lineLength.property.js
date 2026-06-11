/**
 * Property-based tests for line length detection
 * **Feature: visual-ui-testing-agent, Property 7: Line Length Detection**
 * **Validates: Requirements 3.3**
 */

const fc = require('fast-check');
const { checkLineLengths, DEFAULT_MAX_LINE_LENGTH } = require('../../src/checkers/typographyChecker');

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
 * Generator for text with line exceeding max length
 * @param {number} maxLength - Maximum line length threshold
 */
const fcTextExceedingMaxLength = (maxLength = DEFAULT_MAX_LINE_LENGTH) =>
  fc.integer({ min: maxLength + 1, max: maxLength + 200 }).map(length =>
    'x'.repeat(length)
  );

/**
 * Generator for text with line at or below max length
 * @param {number} maxLength - Maximum line length threshold
 */
const fcTextWithinMaxLength = (maxLength = DEFAULT_MAX_LINE_LENGTH) =>
  fc.integer({ min: 1, max: maxLength }).map(length =>
    'x'.repeat(length)
  );

/**
 * Generator for basic text element with specified text
 */
const fcTextElement = (textArbitrary) => fc.record({
  selector: fc.string({ minLength: 1, maxLength: 50 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  tagName: fc.constantFrom('p', 'span', 'div', 'article', 'section'),
  boundingBox: fcBoundingBox(),
  computedStyles: fc.constant({}),
  attributes: fc.constant({}),
  isVisible: fc.constant(true),
  isInteractive: fc.constant(false),
  text: textArbitrary,
  fontSize: fc.integer({ min: 12, max: 24 }),
  fontFamily: fc.constantFrom('Arial', 'sans-serif'),
  color: fcColor(),
  backgroundColor: fcColor(),
  lineHeight: fc.integer({ min: 16, max: 32 }),
  isTruncated: fc.boolean()
});

describe('Line Length Detection - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 7: Line Length Detection**
   * **Validates: Requirements 3.3**
   * 
   * For any text block with character count per line exceeding the configured maximum (default 80),
   * the typography checker SHALL generate a line length issue.
   */
  describe('Property 7: Line Length Detection', () => {
    test('any text element with line exceeding max length generates a line-length issue', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 120 }), // configurable threshold
          (threshold) => {
            const longText = 'x'.repeat(threshold + 1);
            const textElement = {
              selector: '#test',
              text: longText,
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement], { maxLineLength: threshold });
            
            // Should generate exactly one issue
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('line-length');
            expect(issues[0].severity).toBe('info');
            expect(issues[0].selector).toBe('#test');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('any text element with all lines at or below max length generates no issue', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 120 }), // configurable threshold
          fc.integer({ min: 1, max: 40 }).chain(len => fc.constant('x'.repeat(len))),
          (threshold, shortText) => {
            // Ensure text is within threshold
            const text = shortText.substring(0, threshold);
            const textElement = {
              selector: '#test',
              text,
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement], { maxLineLength: threshold });
            
            // Should generate no issues
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('line length exactly at threshold generates no issue', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 120 }),
          (threshold) => {
            const textElement = {
              selector: '#test',
              text: 'x'.repeat(threshold), // exactly at threshold
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement], { maxLineLength: threshold });
            
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('uses default threshold (80 chars) when no option specified', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 81, max: 200 }),
          (lineLength) => {
            const textElement = {
              selector: '#test',
              text: 'x'.repeat(lineLength),
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement]);
            
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('line-length');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multi-line text where only one line exceeds threshold generates one issue', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 100 }),
          (threshold) => {
            // Create text with short line, then long line
            const shortLine = 'x'.repeat(threshold);
            const longLine = 'x'.repeat(threshold + 10);
            const textElement = {
              selector: '#test',
              text: `${shortLine}\n${longLine}`,
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement], { maxLineLength: threshold });
            
            // Should generate exactly one issue (we report one per element)
            expect(issues.length).toBe(1);
            expect(issues[0].type).toBe('line-length');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multi-line text where all lines are within threshold generates no issue', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 100 }),
          fc.integer({ min: 2, max: 5 }),
          (threshold, numLines) => {
            const lines = Array(numLines).fill('x'.repeat(threshold));
            const textElement = {
              selector: '#test',
              text: lines.join('\n'),
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            };
            
            const issues = checkLineLengths([textElement], { maxLineLength: threshold });
            
            expect(issues.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multiple text elements are checked independently', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 40, max: 100 }),
          fc.array(fc.boolean(), { minLength: 1, maxLength: 10 }),
          (threshold, exceedsFlags) => {
            const textElements = exceedsFlags.map((exceeds, i) => ({
              selector: `#element-${i}`,
              text: 'x'.repeat(exceeds ? threshold + 1 : threshold),
              boundingBox: { x: 0, y: 0, width: 500, height: 100 }
            }));
            
            const issues = checkLineLengths(textElements, { maxLineLength: threshold });
            
            // Should generate one issue per element that exceeds
            const expectedCount = exceedsFlags.filter(f => f).length;
            expect(issues.length).toBe(expectedCount);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('empty array produces no issues', () => {
      const issues = checkLineLengths([]);
      expect(issues.length).toBe(0);
    });

    test('handles invalid input gracefully', () => {
      expect(checkLineLengths(null)).toEqual([]);
      expect(checkLineLengths(undefined)).toEqual([]);
      expect(checkLineLengths([null, undefined])).toEqual([]);
      expect(checkLineLengths([{ selector: '#test' }])).toEqual([]); // missing text
    });
  });
});
