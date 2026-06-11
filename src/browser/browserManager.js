/**
 * Browser Manager Module
 * Manages Puppeteer browser instance and page interactions
 * 
 * @module browserManager
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */

const puppeteer = require('puppeteer');
const { createScreenshot } = require('../models/screenshot');
const { DEFAULT_VIEWPORTS } = require('../models/viewport');

/**
 * @typedef {Object} NavigationOptions
 * @property {number} timeout - Maximum time to wait in ms
 * @property {string} [waitForSelector] - Optional selector to wait for
 * @property {boolean} waitForNetworkIdle - Wait for network to be idle
 */

/**
 * @typedef {Object} PageState
 * @property {string} url - Final URL after navigation
 * @property {string} title - Page title
 * @property {number} loadTime - Time taken to load in ms
 * @property {'loaded'|'timeout'|'error'} status - Load status
 * @property {string} [errorMessage] - Error message if status is 'error' or 'timeout'
 */

/**
 * @typedef {Object} DOMSnapshot
 * @property {string} url - Page URL
 * @property {Array} elements - All element information
 * @property {Array} textElements - Text elements for typography analysis
 * @property {Array} interactiveElements - Buttons, links, etc.
 * @property {Array} images - Image elements
 * @property {Array} headings - Heading elements (h1-h6)
 * @property {Array} forms - Form input elements
 */

/**
 * Default navigation options
 */
const DEFAULT_NAVIGATION_OPTIONS = {
  timeout: 30000,
  waitForNetworkIdle: true
};

/**
 * Browser Manager class
 * Handles all Puppeteer browser interactions
 */
class BrowserManager {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  /**
   * Launch browser instance
   * @param {Object} [options] - Puppeteer launch options
   * @returns {Promise<void>}
   */
  async launch(options = {}) {
    try {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        ...options
      });
      this.page = await this.browser.newPage();
    } catch (error) {
      // Retry once on launch failure
      try {
        this.browser = await puppeteer.launch({
          headless: 'new',
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
          ...options
        });
        this.page = await this.browser.newPage();
      } catch (retryError) {
        throw new Error(`Browser launch failed: ${retryError.message}. System may be missing required dependencies.`);
      }
    }
  }

  /**
   * Navigate to URL and wait for page to reach stable state
   * Requirements: 1.1, 1.3, 1.4
   * 
   * @param {string} url - Target URL
   * @param {NavigationOptions} [options] - Navigation options
   * @returns {Promise<PageState>}
   */
  async navigateTo(url, options = {}) {
    const opts = { ...DEFAULT_NAVIGATION_OPTIONS, ...options };
    const startTime = Date.now();

    if (!this.page) {
      return {
        url,
        title: '',
        loadTime: 0,
        status: 'error',
        errorMessage: 'Browser not initialized. Call launch() first.'
      };
    }

    try {
      // Navigate to the URL
      const waitUntil = opts.waitForNetworkIdle ? 'networkidle2' : 'load';
      
      await this.page.goto(url, {
        timeout: opts.timeout,
        waitUntil
      });

      // Wait for optional selector if provided
      if (opts.waitForSelector) {
        await this.page.waitForSelector(opts.waitForSelector, {
          timeout: opts.timeout
        });
      }

      // Additional wait for stability (no pending network requests for 2 seconds)
      // This is implemented via networkidle2 which waits for no more than 2 connections for 500ms
      // For extra stability, we add a small delay
      await this.page.evaluate(() => new Promise(resolve => setTimeout(resolve, 500)));

      const loadTime = Date.now() - startTime;
      const title = await this.page.title();
      const finalUrl = this.page.url();

      return {
        url: finalUrl,
        title,
        loadTime,
        status: 'loaded'
      };
    } catch (error) {
      const loadTime = Date.now() - startTime;
      
      // Determine if it's a timeout error
      const isTimeout = error.name === 'TimeoutError' || 
                        error.message.includes('timeout') ||
                        error.message.includes('Timeout');

      return {
        url,
        title: '',
        loadTime,
        status: isTimeout ? 'timeout' : 'error',
        errorMessage: isTimeout 
          ? `Page failed to load within ${opts.timeout}ms` 
          : error.message
      };
    }
  }

  /**
   * Set viewport dimensions
   * Requirements: 1.2
   * 
   * @param {import('../models/viewport').Viewport} viewport - Viewport dimensions
   * @returns {Promise<void>}
   */
  async setViewport(viewport) {
    if (!this.page) {
      throw new Error('Browser not initialized. Call launch() first.');
    }
    
    await this.page.setViewport({
      width: viewport.width,
      height: viewport.height
    });
  }

  /**
   * Capture full-page screenshot
   * Requirements: 1.1, 1.2
   * 
   * @param {import('../models/viewport').Viewport} viewport - Viewport for capture
   * @returns {Promise<import('../models/screenshot').Screenshot>}
   */
  async captureScreenshot(viewport) {
    if (!this.page) {
      throw new Error('Browser not initialized. Call launch() first.');
    }

    // Set viewport before capture
    await this.setViewport(viewport);

    // Capture screenshot
    const buffer = await this.page.screenshot({
      fullPage: true,
      type: 'png'
    });

    const url = this.page.url();
    return createScreenshot(url, viewport, buffer);
  }

  /**
   * Extract DOM information for analysis
   * Requirements: 1.1
   * 
   * @returns {Promise<DOMSnapshot>}
   */
  async extractDOM() {
    if (!this.page) {
      throw new Error('Browser not initialized. Call launch() first.');
    }

    const url = this.page.url();

    // Extract all relevant DOM information in a single evaluate call
    const domData = await this.page.evaluate(() => {
      const elements = [];
      const textElements = [];
      const interactiveElements = [];
      const images = [];
      const headings = [];
      const forms = [];

      // Helper to get computed styles
      const getComputedStyles = (el) => {
        const styles = window.getComputedStyle(el);
        return {
          display: styles.display,
          visibility: styles.visibility,
          position: styles.position,
          overflow: styles.overflow
        };
      };

      // Helper to get bounding box
      const getBoundingBox = (el) => {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height
        };
      };

      // Helper to check if element is visible
      const isVisible = (el) => {
        const styles = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return (
          styles.display !== 'none' &&
          styles.visibility !== 'hidden' &&
          rect.width > 0 &&
          rect.height > 0
        );
      };

      // Helper to get unique selector
      const getSelector = (el) => {
        if (el.id) return `#${el.id}`;
        if (el.className && typeof el.className === 'string') {
          const classes = el.className.split(' ').filter(c => c).join('.');
          if (classes) return `${el.tagName.toLowerCase()}.${classes}`;
        }
        return el.tagName.toLowerCase();
      };

      // Helper to get attributes
      const getAttributes = (el) => {
        const attrs = {};
        for (const attr of el.attributes) {
          attrs[attr.name] = attr.value;
        }
        return attrs;
      };

      // Helper to parse color to RGB
      const parseColor = (colorStr) => {
        const temp = document.createElement('div');
        temp.style.color = colorStr;
        document.body.appendChild(temp);
        const computed = window.getComputedStyle(temp).color;
        document.body.removeChild(temp);
        
        const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (match) {
          return {
            r: parseInt(match[1]),
            g: parseInt(match[2]),
            b: parseInt(match[3]),
            a: match[4] ? parseFloat(match[4]) : 1
          };
        }
        return { r: 0, g: 0, b: 0, a: 1 };
      };

      // Process all elements
      const allElements = document.querySelectorAll('*');
      
      for (const el of allElements) {
        const visible = isVisible(el);
        const box = getBoundingBox(el);
        const selector = getSelector(el);
        const tagName = el.tagName.toLowerCase();
        const attributes = getAttributes(el);
        const computedStyles = getComputedStyles(el);

        // Check if interactive
        const interactiveTags = ['a', 'button', 'input', 'select', 'textarea'];
        const hasClickHandler = el.onclick !== null || attributes.onclick;
        const hasRole = ['button', 'link', 'checkbox', 'radio'].includes(attributes.role);
        const isInteractive = interactiveTags.includes(tagName) || hasClickHandler || hasRole;

        const baseElement = {
          selector,
          tagName,
          boundingBox: box,
          computedStyles,
          attributes,
          isVisible: visible,
          isInteractive
        };

        elements.push(baseElement);

        // Interactive elements
        if (isInteractive && visible) {
          interactiveElements.push(baseElement);
        }

        // Process images
        if (tagName === 'img') {
          images.push({
            ...baseElement,
            src: el.src || '',
            alt: el.alt || '',
            hasAlt: el.hasAttribute('alt')
          });
        }

        // Process headings
        if (/^h[1-6]$/.test(tagName)) {
          headings.push({
            ...baseElement,
            level: parseInt(tagName.charAt(1)),
            text: el.textContent.trim()
          });
        }

        // Process form inputs
        if (['input', 'select', 'textarea'].includes(tagName)) {
          const id = el.id;
          let hasLabel = false;
          let labelText = '';

          if (id) {
            const label = document.querySelector(`label[for="${id}"]`);
            if (label) {
              hasLabel = true;
              labelText = label.textContent.trim();
            }
          }
          // Check for wrapping label
          if (!hasLabel && el.closest('label')) {
            hasLabel = true;
            labelText = el.closest('label').textContent.trim();
          }

          forms.push({
            ...baseElement,
            type: el.type || 'text',
            name: el.name || '',
            id: id || '',
            hasLabel,
            labelText
          });
        }
      }

      // Process text elements (elements with direct text content)
      const textNodes = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
        { acceptNode: (node) => node.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT }
      );

      const processedParents = new Set();
      
      while (textNodes.nextNode()) {
        const textNode = textNodes.currentNode;
        const parent = textNode.parentElement;
        
        if (!parent || processedParents.has(parent)) continue;
        processedParents.add(parent);

        if (!isVisible(parent)) continue;

        const styles = window.getComputedStyle(parent);
        const box = getBoundingBox(parent);
        const selector = getSelector(parent);
        const tagName = parent.tagName.toLowerCase();

        // Check for text truncation
        const isTruncated = parent.scrollWidth > parent.clientWidth ||
                          styles.textOverflow === 'ellipsis' ||
                          styles.overflow === 'hidden';

        textElements.push({
          selector,
          tagName,
          boundingBox: box,
          computedStyles: getComputedStyles(parent),
          attributes: getAttributes(parent),
          isVisible: true,
          isInteractive: false,
          text: parent.textContent.trim(),
          fontSize: parseFloat(styles.fontSize),
          fontFamily: styles.fontFamily,
          color: parseColor(styles.color),
          backgroundColor: parseColor(styles.backgroundColor),
          lineHeight: parseFloat(styles.lineHeight) || parseFloat(styles.fontSize) * 1.2,
          isTruncated
        });
      }

      return {
        elements,
        textElements,
        interactiveElements,
        images,
        headings,
        forms
      };
    });

    return {
      url,
      ...domData
    };
  }

  /**
   * Execute a user action on the page
   * @param {Object} action - User action to execute
   * @returns {Promise<Object>} Action result
   */
  async executeAction(action) {
    if (!this.page) {
      throw new Error('Browser not initialized. Call launch() first.');
    }

    const { type, selector, value, url, timeout = 5000 } = action;

    try {
      switch (type) {
        case 'click':
          await this.page.waitForSelector(selector, { timeout });
          await this.page.click(selector);
          break;
        
        case 'type':
          await this.page.waitForSelector(selector, { timeout });
          await this.page.type(selector, value);
          break;
        
        case 'navigate':
          await this.page.goto(url, { timeout, waitUntil: 'networkidle2' });
          break;
        
        case 'wait':
          if (selector) {
            await this.page.waitForSelector(selector, { timeout });
          } else {
            await this.page.evaluate(
              (ms) => new Promise(resolve => setTimeout(resolve, ms)),
              timeout
            );
          }
          break;
        
        case 'scroll':
          await this.page.evaluate((sel) => {
            if (sel) {
              document.querySelector(sel)?.scrollIntoView();
            } else {
              window.scrollTo(0, document.body.scrollHeight);
            }
          }, selector);
          break;
        
        default:
          return { success: false, error: `Unknown action type: ${type}` };
      }

      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error.message 
      };
    }
  }

  /**
   * Close browser instance and clean up resources
   * @returns {Promise<void>}
   */
  async close() {
    if (this.page) {
      try {
        await this.page.close();
      } catch (e) {
        // Page may already be closed
      }
      this.page = null;
    }
    
    if (this.browser) {
      try {
        await this.browser.close();
      } catch (e) {
        // Browser may already be closed
      }
      this.browser = null;
    }
  }

  /**
   * Check if browser is initialized
   * @returns {boolean}
   */
  isInitialized() {
    return this.browser !== null && this.page !== null;
  }

  /**
   * Get current page URL
   * @returns {string|null}
   */
  getCurrentUrl() {
    return this.page ? this.page.url() : null;
  }
}

module.exports = {
  BrowserManager,
  DEFAULT_NAVIGATION_OPTIONS
};
