/**
 * Property-based tests for contrast ratio calculation
 * **Feature: visual-ui-testing-agent, Property 6: Contrast Ratio Calculation Accuracy**
 * **Validates: Requirements 3.2**
 */

const fc = require('fast-check');
const {
  createColor,
  calculateRelativeLuminance,
  calculateContrastRatio,
  meetsWcagAA
} = require('../../src/models/color');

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
 * Reference implementation of relative luminance calculation
 * Used to verify our implementation against the WCAG 2.1 spec
 */
function referenceRelativeLuminance(color) {
  const sR = color.r / 255;
  const sG = color.g / 255;
  const sB = color.b / 255;

  const linearize = (v) => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);

  return 0.2126 * linearize(sR) + 0.7152 * linearize(sG) + 0.0722 * linearize(sB);
}

/**
 * Reference implementation of contrast ratio
 */
function referenceContrastRatio(fg, bg) {
  const L1 = referenceRelativeLuminance(fg);
  const L2 = referenceRelativeLuminance(bg);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('Contrast Ratio Calculation - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 6: Contrast Ratio Calculation Accuracy**
   * **Validates: Requirements 3.2**
   * 
   * For any foreground color and background color pair, the calculated contrast ratio
   * SHALL match the WCAG 2.1 formula.
   */
  describe('Property 6: Contrast Ratio Calculation Accuracy', () => {
    test('contrast ratio matches WCAG 2.1 formula for any color pair', () => {
      fc.assert(
        fc.property(fcColor(), fcColor(), (foreground, background) => {
          const calculated = calculateContrastRatio(foreground, background);
          const reference = referenceContrastRatio(foreground, background);

          // Allow for small floating point differences
          expect(Math.abs(calculated - reference)).toBeLessThan(1e-10);
        }),
        { numRuns: 100 }
      );
    });

    test('contrast ratio is always between 1 and 21', () => {
      fc.assert(
        fc.property(fcColor(), fcColor(), (foreground, background) => {
          const ratio = calculateContrastRatio(foreground, background);
          
          expect(ratio).toBeGreaterThanOrEqual(1);
          expect(ratio).toBeLessThanOrEqual(21);
        }),
        { numRuns: 100 }
      );
    });

    test('contrast ratio is symmetric (order of colors does not matter)', () => {
      fc.assert(
        fc.property(fcColor(), fcColor(), (colorA, colorB) => {
          const ratioAB = calculateContrastRatio(colorA, colorB);
          const ratioBA = calculateContrastRatio(colorB, colorA);

          expect(ratioAB).toBeCloseTo(ratioBA, 10);
        }),
        { numRuns: 100 }
      );
    });

    test('same color always produces contrast ratio of 1', () => {
      fc.assert(
        fc.property(fcColor(), (color) => {
          const ratio = calculateContrastRatio(color, color);
          expect(ratio).toBeCloseTo(1, 10);
        }),
        { numRuns: 100 }
      );
    });

    test('relative luminance is always between 0 and 1', () => {
      fc.assert(
        fc.property(fcColor(), (color) => {
          const luminance = calculateRelativeLuminance(color);
          
          expect(luminance).toBeGreaterThanOrEqual(0);
          expect(luminance).toBeLessThanOrEqual(1);
        }),
        { numRuns: 100 }
      );
    });

    test('colors with contrast below 4.5:1 should fail WCAG AA for normal text', () => {
      fc.assert(
        fc.property(fcColor(), fcColor(), (foreground, background) => {
          const ratio = calculateContrastRatio(foreground, background);
          const passesAA = meetsWcagAA(ratio, false);

          if (ratio < 4.5) {
            expect(passesAA).toBe(false);
          } else {
            expect(passesAA).toBe(true);
          }
        }),
        { numRuns: 100 }
      );
    });
  });
});
