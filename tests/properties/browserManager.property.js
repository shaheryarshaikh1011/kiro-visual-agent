/**
 * Property-based tests for Browser Manager
 * Tests viewport consistency for screenshot capture
 * 
 * **Feature: visual-ui-testing-agent, Property 1**
 * **Validates: Requirements 1.2**
 */

const fc = require('fast-check');
const { createViewport, isValidViewport } = require('../../src/models/viewport');
const { createScreenshot, isValidScreenshot } = require('../../src/models/screenshot');

/**
 * Generator for valid viewport dimensions
 * Viewport widths range from mobile (320) to large desktop (2560)
 * Viewport heights range from typical mobile (480) to large monitors (1440)
 */
const fcViewport = () => fc.record({
  name: fc.constantFrom('mobile', 'tablet', 'desktop', 'custom'),
  width: fc.integer({ min: 320, max: 2560 }),
  height: fc.integer({ min: 480, max: 1440 })
});

/**
 * Generator for PNG image dimensions
 * Creates a buffer that when interpreted as a PNG, would have specific dimensions
 * For testing purposes, we verify the screenshot object correctly stores viewport info
 */
const fcScreenshotBuffer = () => fc.constant(Buffer.from([
  0x89, 0x50, 0x4e, 0x47, // PNG signature
  0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, // IHDR chunk length
  0x49, 0x48, 0x44, 0x52  // IHDR chunk type
]));

/**
 * Generator for valid URL
 */
const fcUrl = () => fc.webUrl();

describe('Browser Manager - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 1: Screenshot Viewport Consistency**
   * **Validates: Requirements 1.2**
   * 
   * For any viewport configuration (width, height), when a screenshot is captured,
   * the resulting screenshot object SHALL contain the specified viewport dimensions.
   * 
   * Note: This property test verifies the data model consistency. Full browser
   * integration testing would require actual Puppeteer execution against real pages.
   */
  describe('Property 1: Screenshot Viewport Consistency', () => {
    test('screenshot object preserves viewport configuration', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          fcUrl(),
          fcScreenshotBuffer(),
          (viewport, url, buffer) => {
            const screenshot = createScreenshot(url, viewport, buffer);

            // Screenshot should preserve viewport configuration exactly
            expect(screenshot.viewport.width).toBe(viewport.width);
            expect(screenshot.viewport.height).toBe(viewport.height);
            expect(screenshot.viewport.name).toBe(viewport.name);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('all viewports produce valid screenshot objects', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          fcUrl(),
          fcScreenshotBuffer(),
          (viewport, url, buffer) => {
            const screenshot = createScreenshot(url, viewport, buffer);

            // Screenshot object must be valid
            expect(isValidScreenshot(screenshot)).toBe(true);
            
            // Must have URL
            expect(screenshot.url).toBe(url);
            
            // Must have timestamp
            expect(screenshot.timestamp).toBeInstanceOf(Date);
            
            // Must have buffer
            expect(screenshot.buffer).toBeInstanceOf(Buffer);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('viewport dimensions are positive integers', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          (viewport) => {
            // Verify viewport is valid
            expect(isValidViewport(viewport)).toBe(true);
            
            // Width must be positive
            expect(viewport.width).toBeGreaterThan(0);
            expect(Number.isInteger(viewport.width)).toBe(true);
            
            // Height must be positive
            expect(viewport.height).toBeGreaterThan(0);
            expect(Number.isInteger(viewport.height)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('custom viewport configurations are preserved', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 320, max: 2560 }),
          fc.integer({ min: 480, max: 1440 }),
          fc.string({ minLength: 1, maxLength: 20 }),
          (width, height, name) => {
            const customViewport = createViewport(name, width, height);
            
            expect(customViewport.width).toBe(width);
            expect(customViewport.height).toBe(height);
            expect(customViewport.name).toBe(name);
            expect(isValidViewport(customViewport)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('screenshot ID is unique for each creation', () => {
      fc.assert(
        fc.property(
          fcViewport(),
          fcUrl(),
          fcScreenshotBuffer(),
          fc.integer({ min: 2, max: 10 }),
          (viewport, url, buffer, count) => {
            const screenshots = [];
            for (let i = 0; i < count; i++) {
              screenshots.push(createScreenshot(url, viewport, buffer));
            }
            
            const ids = screenshots.map(s => s.id);
            const uniqueIds = new Set(ids);
            
            // All IDs should be unique
            expect(uniqueIds.size).toBe(count);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('viewport width and height relationship with common aspect ratios', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.constantFrom('mobile', 'tablet', 'desktop'),
            width: fc.integer({ min: 320, max: 2560 }),
            aspectRatio: fc.constantFrom(16/9, 4/3, 16/10, 9/16) // Common ratios
          }),
          ({ name, width, aspectRatio }) => {
            const height = Math.round(width / aspectRatio);
            
            // Ensure height is within valid range
            if (height < 480 || height > 1440) return true; // Skip invalid combinations
            
            const viewport = createViewport(name, width, height);
            
            expect(isValidViewport(viewport)).toBe(true);
            expect(viewport.width).toBe(width);
            expect(viewport.height).toBe(height);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Edge cases
  describe('Edge Cases', () => {
    test('minimum valid viewport dimensions', () => {
      const minViewport = createViewport('tiny', 320, 480);
      expect(isValidViewport(minViewport)).toBe(true);
    });

    test('maximum valid viewport dimensions', () => {
      const maxViewport = createViewport('huge', 2560, 1440);
      expect(isValidViewport(maxViewport)).toBe(true);
    });

    test('invalid viewport with zero width', () => {
      const invalidViewport = { name: 'invalid', width: 0, height: 480 };
      expect(isValidViewport(invalidViewport)).toBe(false);
    });

    test('invalid viewport with zero height', () => {
      const invalidViewport = { name: 'invalid', width: 320, height: 0 };
      expect(isValidViewport(invalidViewport)).toBe(false);
    });

    test('invalid viewport with negative dimensions', () => {
      const invalidViewport1 = { name: 'invalid', width: -100, height: 480 };
      const invalidViewport2 = { name: 'invalid', width: 320, height: -100 };
      expect(isValidViewport(invalidViewport1)).toBe(false);
      expect(isValidViewport(invalidViewport2)).toBe(false);
    });

    test('invalid viewport with empty name', () => {
      const invalidViewport = { name: '', width: 320, height: 480 };
      expect(isValidViewport(invalidViewport)).toBe(false);
    });

    test('null viewport is invalid', () => {
      expect(isValidViewport(null)).toBe(false);
      expect(isValidViewport(undefined)).toBe(false);
    });
  });
});
