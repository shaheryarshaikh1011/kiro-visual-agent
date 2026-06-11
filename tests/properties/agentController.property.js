/**
 * Property-based tests for Agent Controller
 * Tests custom viewport configuration and element exclusion filtering
 * 
 * **Feature: visual-ui-testing-agent, Property 18, 19**
 * **Validates: Requirements 8.1, 8.3**
 */

const fc = require('fast-check');
const { 
  AgentController,
  createAgentController,
  isValidViewportConfig,
  isValidExcludeConfig
} = require('../../src/controller/agentController');
const { DEFAULT_VIEWPORTS, createConfig } = require('../../src/models/config');
const { filterExcludedElements } = require('../../src/analysis/analysisEngine');

/**
 * Generator for a valid viewport configuration
 */
const fcViewport = () => fc.record({
  name: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.replace(/[^a-zA-Z0-9-_]/g, 'x') || 'custom'),
  width: fc.integer({ min: 320, max: 4096 }),
  height: fc.integer({ min: 240, max: 4096 })
});

/**
 * Generator for an array of valid viewports
 */
const fcViewports = () => fc.array(fcViewport(), { minLength: 1, maxLength: 5 });

/**
 * Generator for a valid CSS selector
 */
const fcSelector = () => fc.oneof(
  fc.string({ minLength: 1, maxLength: 20 }).map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  fc.string({ minLength: 1, maxLength: 20 }).map(s => `.${s.replace(/[^a-zA-Z0-9-]/g, 'x')}`),
  fc.constantFrom('div', 'span', 'button', 'a', 'input', 'form', 'header', 'footer', 'nav', 'main')
);

/**
 * Generator for an array of exclude selectors
 */
const fcExcludeSelectors = () => fc.array(fcSelector(), { minLength: 0, maxLength: 10 });

/**
 * Generator for a bounding box
 */
const fcBoundingBox = () => fc.record({
  x: fc.integer({ min: 0, max: 2000 }),
  y: fc.integer({ min: 0, max: 2000 }),
  width: fc.integer({ min: 1, max: 500 }),
  height: fc.integer({ min: 1, max: 500 })
});

/**
 * Generator for an element with a selector
 */
const fcElement = () => fc.record({
  selector: fcSelector(),
  tagName: fc.constantFrom('div', 'span', 'button', 'a', 'input', 'img', 'p', 'h1'),
  boundingBox: fcBoundingBox(),
  isVisible: fc.boolean(),
  isInteractive: fc.boolean(),
  attributes: fc.constant({})
});

/**
 * Generator for agent configuration with custom viewports
 */
const fcAgentConfig = () => fc.record({
  viewports: fcViewports(),
  timeout: fc.integer({ min: 1000, max: 60000 }),
  excludeSelectors: fcExcludeSelectors(),
  checks: fc.constant({
    layout: true,
    typography: true,
    interactive: true,
    accessibility: true,
    userFlows: false
  }),
  thresholds: fc.constant({
    minFontSize: 12,
    minContrastRatio: 4.5,
    maxLineLength: 80,
    minTouchTarget: 44
  })
});

describe('Agent Controller - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 18: Custom Viewport Configuration**
   * **Validates: Requirements 8.1**
   * 
   * For any custom viewport configuration provided, the agent SHALL use those 
   * viewport dimensions for screenshot capture instead of defaults.
   */
  describe('Property 18: Custom Viewport Configuration', () => {
    test('agent uses custom viewports instead of defaults when provided', () => {
      fc.assert(
        fc.property(
          fcViewports(),
          (customViewports) => {
            const config = createConfig({ viewports: customViewports });
            
            // Custom viewports should be used, not defaults
            expect(config.viewports).toEqual(customViewports);
            expect(config.viewports).not.toEqual(DEFAULT_VIEWPORTS);
            expect(config.viewports.length).toBe(customViewports.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('agent controller initializes with custom viewports', () => {
      fc.assert(
        fc.property(
          fcViewports(),
          (customViewports) => {
            const controller = new AgentController();
            // Note: We're testing configuration handling without launching browser
            controller.config = createConfig({ viewports: customViewports });
            
            const config = controller.getConfig();
            expect(config.viewports).toEqual(customViewports);
            
            for (let i = 0; i < customViewports.length; i++) {
              expect(config.viewports[i].width).toBe(customViewports[i].width);
              expect(config.viewports[i].height).toBe(customViewports[i].height);
              expect(config.viewports[i].name).toBe(customViewports[i].name);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('isValidViewportConfig correctly validates viewport arrays', () => {
      fc.assert(
        fc.property(
          fcViewports(),
          (viewports) => {
            // Valid viewports should pass validation
            expect(isValidViewportConfig(viewports)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('isValidViewportConfig rejects empty viewport arrays', () => {
      expect(isValidViewportConfig([])).toBe(false);
    });

    test('isValidViewportConfig rejects null and undefined', () => {
      expect(isValidViewportConfig(null)).toBe(false);
      expect(isValidViewportConfig(undefined)).toBe(false);
    });

    test('isValidViewportConfig rejects viewports with invalid dimensions', () => {
      fc.assert(
        fc.property(
          fc.record({
            name: fc.string({ minLength: 1 }),
            width: fc.oneof(fc.constant(0), fc.constant(-1), fc.constant(-100)),
            height: fc.integer({ min: 1, max: 1000 })
          }),
          (invalidViewport) => {
            expect(isValidViewportConfig([invalidViewport])).toBe(false);
          }
        ),
        { numRuns: 50 }
      );
    });

    test('custom viewport dimensions are preserved exactly', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 320, max: 4096 }),
          fc.integer({ min: 240, max: 4096 }),
          fc.string({ minLength: 1, maxLength: 20 }),
          (width, height, name) => {
            const customViewport = { name: name || 'custom', width, height };
            const config = createConfig({ viewports: [customViewport] });
            
            expect(config.viewports[0].width).toBe(width);
            expect(config.viewports[0].height).toBe(height);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('multiple custom viewports are all preserved in order', () => {
      fc.assert(
        fc.property(
          fcViewports(),
          (viewports) => {
            const config = createConfig({ viewports });
            
            expect(config.viewports.length).toBe(viewports.length);
            
            for (let i = 0; i < viewports.length; i++) {
              expect(config.viewports[i]).toEqual(viewports[i]);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('default viewports are used when no custom viewports provided', () => {
      const config = createConfig({});
      
      expect(config.viewports).toEqual(DEFAULT_VIEWPORTS);
      expect(config.viewports.length).toBe(DEFAULT_VIEWPORTS.length);
    });
  });


  /**
   * **Feature: visual-ui-testing-agent, Property 19: Element Exclusion Filtering**
   * **Validates: Requirements 8.3**
   * 
   * For any configured exclusion selector, elements matching that selector 
   * SHALL NOT appear in the analysis results or generate issues.
   */
  describe('Property 19: Element Exclusion Filtering', () => {
    test('elements matching exclusion selectors are filtered out', () => {
      fc.assert(
        fc.property(
          fc.array(fcElement(), { minLength: 1, maxLength: 20 }),
          (elements) => {
            // Get all unique selectors from elements
            const allSelectors = [...new Set(elements.map(e => e.selector))];
            
            if (allSelectors.length === 0) return true;
            
            // Pick some selectors to exclude
            const excludeCount = Math.min(Math.floor(allSelectors.length / 2) + 1, allSelectors.length);
            const excludeSelectors = allSelectors.slice(0, excludeCount);
            
            // Filter elements
            const filtered = filterExcludedElements(elements, excludeSelectors);
            
            // Verify no excluded elements remain
            for (const element of filtered) {
              expect(excludeSelectors).not.toContain(element.selector);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('non-excluded elements are preserved', () => {
      fc.assert(
        fc.property(
          fc.array(fcElement(), { minLength: 2, maxLength: 20 }),
          (elements) => {
            const allSelectors = [...new Set(elements.map(e => e.selector))];
            
            if (allSelectors.length < 2) return true;
            
            // Exclude only some selectors
            const excludeSelectors = [allSelectors[0]];
            const preservedSelectors = allSelectors.slice(1);
            
            // Filter elements
            const filtered = filterExcludedElements(elements, excludeSelectors);
            
            // Elements with non-excluded selectors should remain
            const filteredSelectors = filtered.map(e => e.selector);
            
            for (const selector of preservedSelectors) {
              // At least one element with this selector should be present
              const originalWithSelector = elements.filter(e => e.selector === selector);
              const filteredWithSelector = filtered.filter(e => e.selector === selector);
              
              expect(filteredWithSelector.length).toBe(originalWithSelector.length);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('empty exclude list preserves all elements', () => {
      fc.assert(
        fc.property(
          fc.array(fcElement(), { minLength: 0, maxLength: 20 }),
          (elements) => {
            const filtered = filterExcludedElements(elements, []);
            
            expect(filtered.length).toBe(elements.length);
            expect(filtered).toEqual(elements);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('isValidExcludeConfig validates exclude selector arrays', () => {
      fc.assert(
        fc.property(
          fcExcludeSelectors().filter(selectors => 
            selectors.every(s => typeof s === 'string' && s.trim().length > 0)
          ),
          (excludeSelectors) => {
            expect(isValidExcludeConfig(excludeSelectors)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('isValidExcludeConfig rejects non-array inputs', () => {
      expect(isValidExcludeConfig(null)).toBe(false);
      expect(isValidExcludeConfig(undefined)).toBe(false);
      expect(isValidExcludeConfig('string')).toBe(false);
      expect(isValidExcludeConfig(123)).toBe(false);
      expect(isValidExcludeConfig({})).toBe(false);
    });

    test('isValidExcludeConfig rejects arrays with empty strings', () => {
      expect(isValidExcludeConfig(['#valid', ''])).toBe(false);
      expect(isValidExcludeConfig(['', '.class'])).toBe(false);
      expect(isValidExcludeConfig(['   '])).toBe(false);
    });

    test('filtering preserves element structure', () => {
      fc.assert(
        fc.property(
          fc.array(fcElement(), { minLength: 1, maxLength: 10 }),
          fcExcludeSelectors(),
          (elements, excludeSelectors) => {
            const filtered = filterExcludedElements(elements, excludeSelectors);
            
            // Each filtered element should have the same structure as the original
            for (const element of filtered) {
              expect(element).toHaveProperty('selector');
              expect(element).toHaveProperty('tagName');
              expect(element).toHaveProperty('boundingBox');
              expect(element).toHaveProperty('isVisible');
              expect(element).toHaveProperty('isInteractive');
              
              // The filtered element should exist in the original array (identity check)
              expect(elements).toContain(element);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('agent controller applies exclusion filters correctly', () => {
      fc.assert(
        fc.property(
          fc.array(fcElement(), { minLength: 1, maxLength: 10 }),
          (elements) => {
            const allSelectors = [...new Set(elements.map(e => e.selector))];
            
            if (allSelectors.length === 0) return true;
            
            const excludeSelectors = [allSelectors[0]];
            
            const controller = new AgentController();
            controller.config = createConfig({ excludeSelectors });
            
            // Mock DOM snapshot
            const domSnapshot = {
              url: 'http://test.com',
              elements,
              textElements: [],
              interactiveElements: [],
              images: [],
              headings: [],
              forms: []
            };
            
            const filtered = controller._filterExcludedData(domSnapshot);
            
            // Verify excluded elements are filtered
            for (const element of filtered.elements) {
              expect(excludeSelectors).not.toContain(element.selector);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('filtering removes all occurrences of excluded selector', () => {
      fc.assert(
        fc.property(
          fcSelector(),
          fc.integer({ min: 2, max: 5 }),
          (selector, count) => {
            // Create multiple elements with the same selector
            const elements = [];
            for (let i = 0; i < count; i++) {
              elements.push({
                selector,
                tagName: 'div',
                boundingBox: { x: i * 10, y: i * 10, width: 100, height: 100 },
                isVisible: true,
                isInteractive: false,
                attributes: {}
              });
            }
            
            // Add some elements with different selectors
            elements.push({
              selector: '#other-element',
              tagName: 'span',
              boundingBox: { x: 0, y: 0, width: 50, height: 50 },
              isVisible: true,
              isInteractive: false,
              attributes: {}
            });
            
            const filtered = filterExcludedElements(elements, [selector]);
            
            // All occurrences of the excluded selector should be removed
            expect(filtered.filter(e => e.selector === selector).length).toBe(0);
            // The other element should remain
            expect(filtered.filter(e => e.selector === '#other-element').length).toBe(1);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Edge case tests
  describe('Edge Cases', () => {
    test('createAgentController returns new instance', () => {
      const controller1 = createAgentController();
      const controller2 = createAgentController();
      
      expect(controller1).toBeInstanceOf(AgentController);
      expect(controller2).toBeInstanceOf(AgentController);
      expect(controller1).not.toBe(controller2);
    });

    test('agent controller initializes with default config when none provided', () => {
      const controller = new AgentController();
      controller.config = createConfig();
      
      const config = controller.getConfig();
      expect(config.viewports).toEqual(DEFAULT_VIEWPORTS);
      expect(config.excludeSelectors).toEqual([]);
      expect(config.timeout).toBe(30000);
    });

    test('isInitialized returns false before initialization', () => {
      const controller = new AgentController();
      expect(controller.isInitialized()).toBe(false);
    });

    test('filterExcludedElements handles null/undefined gracefully', () => {
      expect(filterExcludedElements(null, ['#test'])).toBe(null);
      expect(filterExcludedElements(undefined, ['#test'])).toBe(undefined);
      expect(filterExcludedElements([], null)).toEqual([]);
      expect(filterExcludedElements([], undefined)).toEqual([]);
    });

    test('controller handles empty exclude selectors array', () => {
      const controller = new AgentController();
      controller.config = createConfig({ excludeSelectors: [] });
      
      const domSnapshot = {
        url: 'http://test.com',
        elements: [{ selector: '#test', tagName: 'div' }],
        textElements: [],
        interactiveElements: [],
        images: [],
        headings: [],
        forms: []
      };
      
      const filtered = controller._filterExcludedData(domSnapshot);
      expect(filtered.elements.length).toBe(1);
    });

    test('viewport configuration with various screen sizes', () => {
      const testCases = [
        { name: 'small-mobile', width: 320, height: 480 },
        { name: 'mobile', width: 375, height: 667 },
        { name: 'tablet', width: 768, height: 1024 },
        { name: 'desktop', width: 1280, height: 800 },
        { name: 'large-desktop', width: 1920, height: 1080 },
        { name: '4k', width: 3840, height: 2160 }
      ];
      
      for (const viewport of testCases) {
        expect(isValidViewportConfig([viewport])).toBe(true);
        
        const config = createConfig({ viewports: [viewport] });
        expect(config.viewports[0]).toEqual(viewport);
      }
    });

    test('exclude selectors with various CSS selector formats', () => {
      const validSelectors = [
        '#element-id',
        '.class-name',
        'div',
        'button.primary',
        '#container .child',
        '[data-testid="test"]',
        'nav > ul > li',
        '.class1.class2'
      ];
      
      expect(isValidExcludeConfig(validSelectors)).toBe(true);
    });
  });
});
