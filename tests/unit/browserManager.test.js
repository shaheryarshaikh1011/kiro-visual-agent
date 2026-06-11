/**
 * Unit tests for Browser Manager
 * Tests timeout error reporting and navigation behavior
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
 */

const { BrowserManager, DEFAULT_NAVIGATION_OPTIONS } = require('../../src/browser/browserManager');
const { DEFAULT_VIEWPORTS } = require('../../src/models/viewport');

describe('Browser Manager - Unit Tests', () => {
  let browserManager;

  beforeEach(() => {
    browserManager = new BrowserManager();
  });

  afterEach(async () => {
    // Clean up browser if initialized
    if (browserManager.isInitialized()) {
      await browserManager.close();
    }
  });

  describe('Initialization', () => {
    test('browser manager starts uninitialized', () => {
      expect(browserManager.isInitialized()).toBe(false);
      expect(browserManager.browser).toBeNull();
      expect(browserManager.page).toBeNull();
    });

    test('getCurrentUrl returns null when not initialized', () => {
      expect(browserManager.getCurrentUrl()).toBeNull();
    });
  });

  describe('Navigation Options', () => {
    test('default navigation options have correct values', () => {
      expect(DEFAULT_NAVIGATION_OPTIONS.timeout).toBe(30000);
      expect(DEFAULT_NAVIGATION_OPTIONS.waitForNetworkIdle).toBe(true);
    });
  });

  describe('navigateTo without initialization', () => {
    test('returns error state when browser not initialized', async () => {
      const result = await browserManager.navigateTo('https://example.com');
      
      expect(result.status).toBe('error');
      expect(result.errorMessage).toContain('Browser not initialized');
      expect(result.url).toBe('https://example.com');
      expect(result.loadTime).toBe(0);
    });
  });

  describe('setViewport without initialization', () => {
    test('throws error when browser not initialized', async () => {
      await expect(browserManager.setViewport(DEFAULT_VIEWPORTS[0]))
        .rejects.toThrow('Browser not initialized');
    });
  });

  describe('captureScreenshot without initialization', () => {
    test('throws error when browser not initialized', async () => {
      await expect(browserManager.captureScreenshot(DEFAULT_VIEWPORTS[0]))
        .rejects.toThrow('Browser not initialized');
    });
  });

  describe('extractDOM without initialization', () => {
    test('throws error when browser not initialized', async () => {
      await expect(browserManager.extractDOM())
        .rejects.toThrow('Browser not initialized');
    });
  });

  describe('executeAction without initialization', () => {
    test('throws error when browser not initialized', async () => {
      await expect(browserManager.executeAction({ type: 'click', selector: '#btn' }))
        .rejects.toThrow('Browser not initialized');
    });
  });

  describe('close', () => {
    test('close handles uninitialized state gracefully', async () => {
      // Should not throw when closing uninitialized browser
      await expect(browserManager.close()).resolves.not.toThrow();
      expect(browserManager.isInitialized()).toBe(false);
    });

    test('close can be called multiple times safely', async () => {
      await browserManager.close();
      await browserManager.close();
      await browserManager.close();
      expect(browserManager.isInitialized()).toBe(false);
    });
  });

  describe('Error handling patterns', () => {
    test('navigation result includes URL on error', async () => {
      const url = 'https://nonexistent-domain-12345.invalid';
      const result = await browserManager.navigateTo(url);
      
      expect(result.url).toBe(url);
      expect(result.status).toBe('error');
    });

    test('navigation result includes title as empty string on error', async () => {
      const result = await browserManager.navigateTo('https://example.com');
      
      expect(result.title).toBe('');
    });
  });

  describe('PageState structure', () => {
    test('error page state has correct structure', async () => {
      const result = await browserManager.navigateTo('https://example.com');
      
      // Check all required properties exist
      expect(result).toHaveProperty('url');
      expect(result).toHaveProperty('title');
      expect(result).toHaveProperty('loadTime');
      expect(result).toHaveProperty('status');
      expect(result).toHaveProperty('errorMessage');
      
      // Check types
      expect(typeof result.url).toBe('string');
      expect(typeof result.title).toBe('string');
      expect(typeof result.loadTime).toBe('number');
      expect(['loaded', 'timeout', 'error']).toContain(result.status);
      expect(typeof result.errorMessage).toBe('string');
    });
  });

  describe('Viewport validation', () => {
    test('DEFAULT_VIEWPORTS contains mobile, tablet, desktop', () => {
      const names = DEFAULT_VIEWPORTS.map(v => v.name);
      
      expect(names).toContain('mobile');
      expect(names).toContain('tablet');
      expect(names).toContain('desktop');
    });

    test('mobile viewport has correct dimensions', () => {
      const mobile = DEFAULT_VIEWPORTS.find(v => v.name === 'mobile');
      
      expect(mobile.width).toBe(375);
      expect(mobile.height).toBe(667);
    });

    test('tablet viewport has correct dimensions', () => {
      const tablet = DEFAULT_VIEWPORTS.find(v => v.name === 'tablet');
      
      expect(tablet.width).toBe(768);
      expect(tablet.height).toBe(1024);
    });

    test('desktop viewport has correct dimensions', () => {
      const desktop = DEFAULT_VIEWPORTS.find(v => v.name === 'desktop');
      
      expect(desktop.width).toBe(1280);
      expect(desktop.height).toBe(800);
    });
  });
});

/**
 * Integration tests that require actual browser launch
 * These tests are marked with increased timeout and may be skipped in CI
 */
describe('Browser Manager - Integration Tests (Browser Required)', () => {
  // These tests require actual Puppeteer browser launch
  // They are more expensive and may be skipped in some environments
  
  const INTEGRATION_TIMEOUT = 60000; // 60 seconds for browser tests
  
  let browserManager;

  beforeEach(() => {
    browserManager = new BrowserManager();
  });

  afterEach(async () => {
    if (browserManager.isInitialized()) {
      await browserManager.close();
    }
  });

  describe('Browser Launch', () => {
    test('can launch browser successfully', async () => {
      await browserManager.launch();
      
      expect(browserManager.isInitialized()).toBe(true);
      expect(browserManager.browser).not.toBeNull();
      expect(browserManager.page).not.toBeNull();
    }, INTEGRATION_TIMEOUT);

    test('can close browser after launch', async () => {
      await browserManager.launch();
      expect(browserManager.isInitialized()).toBe(true);
      
      await browserManager.close();
      expect(browserManager.isInitialized()).toBe(false);
      expect(browserManager.browser).toBeNull();
      expect(browserManager.page).toBeNull();
    }, INTEGRATION_TIMEOUT);
  });

  describe('Navigation', () => {
    test('navigates to valid URL successfully', async () => {
      await browserManager.launch();
      
      // Use a reliable test URL
      const result = await browserManager.navigateTo('data:text/html,<html><head><title>Test</title></head><body>Hello</body></html>', {
        timeout: 10000,
        waitForNetworkIdle: false
      });
      
      expect(result.status).toBe('loaded');
      expect(result.title).toBe('Test');
      expect(result.loadTime).toBeGreaterThan(0);
    }, INTEGRATION_TIMEOUT);

    test('reports timeout for slow loading page', async () => {
      await browserManager.launch();
      
      // Navigation to invalid URL should timeout or error
      const result = await browserManager.navigateTo('https://nonexistent-domain-xyz-12345.invalid', {
        timeout: 1000
      });
      
      expect(['timeout', 'error']).toContain(result.status);
      expect(result.errorMessage).toBeDefined();
      expect(result.errorMessage.length).toBeGreaterThan(0);
    }, INTEGRATION_TIMEOUT);
  });

  describe('Screenshot Capture', () => {
    test('captures screenshot with correct viewport', async () => {
      await browserManager.launch();
      
      // Navigate to a simple page first
      await browserManager.navigateTo('data:text/html,<html><body style="background:blue;"></body></html>', {
        waitForNetworkIdle: false
      });
      
      const viewport = { name: 'test', width: 800, height: 600 };
      const screenshot = await browserManager.captureScreenshot(viewport);
      
      expect(screenshot).toBeDefined();
      expect(screenshot.viewport.width).toBe(800);
      expect(screenshot.viewport.height).toBe(600);
      expect(screenshot.buffer).toBeInstanceOf(Buffer);
      expect(screenshot.buffer.length).toBeGreaterThan(0);
    }, INTEGRATION_TIMEOUT);
  });

  describe('DOM Extraction', () => {
    test('extracts DOM elements from page', async () => {
      await browserManager.launch();
      
      // Create a page with various elements
      const html = `
        <html>
          <head><title>DOM Test</title></head>
          <body>
            <h1>Heading 1</h1>
            <p>Some text content</p>
            <img src="test.png" alt="Test image">
            <button>Click me</button>
            <form>
              <label for="input1">Name:</label>
              <input type="text" id="input1" name="name">
            </form>
          </body>
        </html>
      `;
      
      await browserManager.navigateTo(`data:text/html,${encodeURIComponent(html)}`, {
        waitForNetworkIdle: false
      });
      
      const dom = await browserManager.extractDOM();
      
      expect(dom.url).toContain('data:text/html');
      expect(dom.elements.length).toBeGreaterThan(0);
      expect(dom.headings.length).toBeGreaterThan(0);
      expect(dom.images.length).toBeGreaterThan(0);
      expect(dom.interactiveElements.length).toBeGreaterThan(0);
      expect(dom.forms.length).toBeGreaterThan(0);
      
      // Check heading
      const h1 = dom.headings.find(h => h.level === 1);
      expect(h1).toBeDefined();
      expect(h1.text).toBe('Heading 1');
      
      // Check image has alt text
      const img = dom.images[0];
      expect(img.hasAlt).toBe(true);
      expect(img.alt).toBe('Test image');
    }, INTEGRATION_TIMEOUT);
  });

  describe('User Actions', () => {
    test('executes click action', async () => {
      await browserManager.launch();
      
      const html = `
        <html>
          <body>
            <button id="btn" onclick="document.body.innerHTML='Clicked!'">Click</button>
          </body>
        </html>
      `;
      
      await browserManager.navigateTo(`data:text/html,${encodeURIComponent(html)}`, {
        waitForNetworkIdle: false
      });
      
      const result = await browserManager.executeAction({ type: 'click', selector: '#btn' });
      
      expect(result.success).toBe(true);
    }, INTEGRATION_TIMEOUT);

    test('reports error for non-existent element', async () => {
      await browserManager.launch();
      
      await browserManager.navigateTo('data:text/html,<html><body></body></html>', {
        waitForNetworkIdle: false
      });
      
      const result = await browserManager.executeAction({ 
        type: 'click', 
        selector: '#nonexistent',
        timeout: 1000
      });
      
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    }, INTEGRATION_TIMEOUT);

    test('executes type action', async () => {
      await browserManager.launch();
      
      const html = '<html><body><input type="text" id="input"></body></html>';
      
      await browserManager.navigateTo(`data:text/html,${encodeURIComponent(html)}`, {
        waitForNetworkIdle: false
      });
      
      const result = await browserManager.executeAction({ 
        type: 'type', 
        selector: '#input',
        value: 'Hello World'
      });
      
      expect(result.success).toBe(true);
    }, INTEGRATION_TIMEOUT);

    test('handles unknown action type', async () => {
      await browserManager.launch();
      
      await browserManager.navigateTo('data:text/html,<html></html>', {
        waitForNetworkIdle: false
      });
      
      const result = await browserManager.executeAction({ type: 'unknown' });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown action type');
    }, INTEGRATION_TIMEOUT);
  });
});
