/**
 * Flow Simulator Module
 * Simulates user interactions and flows
 * 
 * @module flowSimulator
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */

const { createActionResult, createFlowResult, isValidAction, isValidFlow } = require('../models/flow');
const { createScreenshot } = require('../models/screenshot');
const { createIssue } = require('../models/issue');

/**
 * Default action timeout in milliseconds
 */
const DEFAULT_ACTION_TIMEOUT = 5000;

/**
 * Execute a single user action on the page
 * Requirements: 6.1, 6.3
 * 
 * @param {Object} action - User action to execute
 * @param {Object} page - Puppeteer page instance
 * @param {Object} [options] - Execution options
 * @returns {Promise<Object>} Action result with success, duration, error, and screenshot
 */
async function executeAction(action, page, options = {}) {
  const startTime = Date.now();
  const { captureOnFailure = true, viewport } = options;
  
  // Validate action
  if (!isValidAction(action)) {
    const duration = Date.now() - startTime;
    const result = createActionResult(false, duration, {
      error: `Invalid action: ${JSON.stringify(action)}`
    });
    
    // Capture failure screenshot if requested
    if (captureOnFailure && page) {
      result.screenshot = await captureFailureScreenshot(page, viewport);
    }
    
    return result;
  }
  
  if (!page) {
    const duration = Date.now() - startTime;
    return createActionResult(false, duration, {
      error: 'Page instance is required'
    });
  }
  
  const { type, selector, value, url, timeout = DEFAULT_ACTION_TIMEOUT } = action;
  
  try {
    switch (type) {
      case 'click':
        await executeClickAction(page, selector, timeout);
        break;
        
      case 'type':
        await executeTypeAction(page, selector, value, timeout);
        break;
        
      case 'navigate':
        await executeNavigateAction(page, url, timeout);
        break;
        
      case 'wait':
        await executeWaitAction(page, selector, timeout);
        break;
        
      case 'scroll':
        await executeScrollAction(page, selector, value);
        break;
        
      default:
        throw new Error(`Unknown action type: ${type}`);
    }
    
    const duration = Date.now() - startTime;
    return createActionResult(true, duration);
    
  } catch (error) {
    const duration = Date.now() - startTime;
    const result = createActionResult(false, duration, {
      error: formatActionError(action, error)
    });
    
    // Capture failure screenshot if requested
    // Requirements: 6.4
    if (captureOnFailure) {
      result.screenshot = await captureFailureScreenshot(page, viewport);
    }
    
    return result;
  }
}

/**
 * Execute click action on an element
 * Requirements: 6.1
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {string} selector - CSS selector
 * @param {number} timeout - Timeout in ms
 */
async function executeClickAction(page, selector, timeout) {
  await page.waitForSelector(selector, { timeout, visible: true });
  await page.click(selector);
  // Small delay to allow for page reactions
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)));
}

/**
 * Execute type action on an element
 * Requirements: 6.2
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {string} selector - CSS selector
 * @param {string} value - Text to type
 * @param {number} timeout - Timeout in ms
 */
async function executeTypeAction(page, selector, value, timeout) {
  await page.waitForSelector(selector, { timeout, visible: true });
  // Clear existing content first
  await page.click(selector, { clickCount: 3 });
  await page.type(selector, value);
}

/**
 * Execute navigation action
 * Requirements: 6.3
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {string} url - URL to navigate to
 * @param {number} timeout - Timeout in ms
 */
async function executeNavigateAction(page, url, timeout) {
  await page.goto(url, { 
    timeout, 
    waitUntil: 'networkidle2' 
  });
}

/**
 * Execute wait action
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {string} selector - Optional CSS selector to wait for
 * @param {number} timeout - Wait duration or timeout in ms
 */
async function executeWaitAction(page, selector, timeout) {
  if (selector) {
    await page.waitForSelector(selector, { timeout, visible: true });
  } else {
    await page.evaluate(
      (ms) => new Promise(resolve => setTimeout(resolve, ms)),
      timeout
    );
  }
}

/**
 * Execute scroll action
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {string} selector - Optional CSS selector to scroll to
 * @param {string} value - Optional scroll amount (e.g., '500' for pixels)
 */
async function executeScrollAction(page, selector, value) {
  await page.evaluate((sel, amount) => {
    if (sel) {
      const element = document.querySelector(sel);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        throw new Error(`Element not found: ${sel}`);
      }
    } else if (amount) {
      window.scrollBy(0, parseInt(amount, 10));
    } else {
      window.scrollTo(0, document.body.scrollHeight);
    }
  }, selector, value);
  
  // Allow time for scroll animation
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300)));
}

/**
 * Fill a form with test data
 * Requirements: 6.2
 * 
 * @param {string} formSelector - CSS selector for the form
 * @param {Object} formData - Key-value pairs of field names/selectors and values
 * @param {Object} page - Puppeteer page instance
 * @param {Object} [options] - Fill options
 * @returns {Promise<Object>} Action result
 */
async function fillForm(formSelector, formData, page, options = {}) {
  const startTime = Date.now();
  const { timeout = DEFAULT_ACTION_TIMEOUT, captureOnFailure = true, viewport } = options;
  
  if (!formData || typeof formData !== 'object') {
    const duration = Date.now() - startTime;
    return createActionResult(false, duration, {
      error: 'Form data must be a non-null object'
    });
  }
  
  if (!page) {
    const duration = Date.now() - startTime;
    return createActionResult(false, duration, {
      error: 'Page instance is required'
    });
  }
  
  try {
    // Wait for form to be available if selector provided
    if (formSelector) {
      await page.waitForSelector(formSelector, { timeout, visible: true });
    }
    
    // Fill each field
    for (const [field, value] of Object.entries(formData)) {
      const fieldSelector = getFieldSelector(formSelector, field);
      
      // Wait for field
      await page.waitForSelector(fieldSelector, { timeout, visible: true });
      
      // Get field type to handle appropriately
      const fieldType = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        return {
          tagName: el.tagName.toLowerCase(),
          type: el.type || 'text'
        };
      }, fieldSelector);
      
      if (!fieldType) {
        throw new Error(`Field not found: ${fieldSelector}`);
      }
      
      // Handle different input types
      if (fieldType.tagName === 'select') {
        await page.select(fieldSelector, value);
      } else if (fieldType.type === 'checkbox' || fieldType.type === 'radio') {
        const isChecked = await page.$eval(fieldSelector, el => el.checked);
        const shouldBeChecked = value === true || value === 'true' || value === 'checked';
        if (isChecked !== shouldBeChecked) {
          await page.click(fieldSelector);
        }
      } else {
        // Text input, textarea, etc.
        await page.click(fieldSelector, { clickCount: 3 }); // Select all
        await page.type(fieldSelector, String(value));
      }
    }
    
    const duration = Date.now() - startTime;
    return createActionResult(true, duration);
    
  } catch (error) {
    const duration = Date.now() - startTime;
    const result = createActionResult(false, duration, {
      error: `Form fill failed: ${error.message}`
    });
    
    // Requirements: 6.4
    if (captureOnFailure) {
      result.screenshot = await captureFailureScreenshot(page, viewport);
    }
    
    return result;
  }
}


/**
 * Get the CSS selector for a form field
 * 
 * @param {string} formSelector - Form selector prefix
 * @param {string} field - Field identifier (name, id, or selector)
 * @returns {string} Full CSS selector
 */
function getFieldSelector(formSelector, field) {
  // If field starts with special characters, treat as selector
  if (field.startsWith('#') || field.startsWith('.') || field.startsWith('[')) {
    return formSelector ? `${formSelector} ${field}` : field;
  }
  
  // Try name or id attribute
  const prefix = formSelector ? `${formSelector} ` : '';
  return `${prefix}[name="${field}"], ${prefix}#${field}`;
}

/**
 * Execute a multi-step user flow
 * Requirements: 6.1, 6.2, 6.3, 6.4
 * 
 * @param {Object} flow - User flow definition
 * @param {Object} page - Puppeteer page instance
 * @param {Object} [options] - Flow execution options
 * @returns {Promise<Object>} Flow result with all step results
 */
async function executeFlow(flow, page, options = {}) {
  const { captureOnFailure = true, captureOnSuccess = false, viewport, stopOnFailure = true } = options;
  
  // Validate flow
  if (!isValidFlow(flow)) {
    return createFlowResult(flow?.name || 'unknown', [{
      action: { type: 'unknown' },
      result: createActionResult(false, 0, { 
        error: 'Invalid flow definition' 
      }),
      stepIndex: 0
    }]);
  }
  
  if (!page) {
    return createFlowResult(flow.name, [{
      action: flow.steps[0],
      result: createActionResult(false, 0, { 
        error: 'Page instance is required' 
      }),
      stepIndex: 0
    }]);
  }
  
  const stepResults = [];
  
  for (let i = 0; i < flow.steps.length; i++) {
    const action = flow.steps[i];
    
    // Execute the action
    const result = await executeAction(action, page, { 
      captureOnFailure, 
      viewport 
    });
    
    // Capture success screenshot if requested
    if (result.success && captureOnSuccess) {
      result.screenshot = await captureFailureScreenshot(page, viewport);
    }
    
    stepResults.push({
      action,
      result,
      stepIndex: i
    });
    
    // Stop on failure if configured
    if (!result.success && stopOnFailure) {
      break;
    }
  }
  
  return createFlowResult(flow.name, stepResults);
}

/**
 * Capture a screenshot on failure
 * Requirements: 6.4
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {Object} [viewport] - Viewport configuration
 * @returns {Promise<Object|null>} Screenshot object or null
 */
async function captureFailureScreenshot(page, viewport) {
  try {
    if (!page) return null;
    
    const currentViewport = viewport || {
      name: 'current',
      width: 1280,
      height: 800
    };
    
    const buffer = await page.screenshot({
      fullPage: true,
      type: 'png'
    });
    
    const url = page.url();
    return createScreenshot(url, currentViewport, buffer);
  } catch (error) {
    // Screenshot capture failed, return null
    return null;
  }
}

/**
 * Format action error message with context
 * Requirements: 6.4
 * 
 * @param {Object} action - The failed action
 * @param {Error} error - The error that occurred
 * @returns {string} Formatted error message
 */
function formatActionError(action, error) {
  const actionDesc = formatActionDescription(action);
  return `Action failed: ${actionDesc}. Error: ${error.message}`;
}

/**
 * Format action description for error messages
 * 
 * @param {Object} action - User action
 * @returns {string} Human-readable description
 */
function formatActionDescription(action) {
  switch (action.type) {
    case 'click':
      return `click on '${action.selector}'`;
    case 'type':
      return `type '${action.value}' into '${action.selector}'`;
    case 'navigate':
      return `navigate to '${action.url}'`;
    case 'wait':
      return action.selector 
        ? `wait for '${action.selector}'` 
        : `wait ${action.timeout}ms`;
    case 'scroll':
      return action.selector 
        ? `scroll to '${action.selector}'` 
        : 'scroll page';
    default:
      return `unknown action '${action.type}'`;
  }
}

/**
 * Create an action failure issue
 * Requirements: 6.4
 * 
 * @param {Object} action - The failed action
 * @param {string} errorMessage - Error description
 * @returns {Object} Issue object
 */
function createActionFailureIssue(action, errorMessage) {
  const actionDesc = formatActionDescription(action);
  
  return createIssue(
    'action-failure',
    'critical',
    `Flow action failed: ${actionDesc}`,
    `Review the action target and ensure the element exists and is interactable. Error: ${errorMessage}`,
    action.selector ? { selector: action.selector } : { 
      coordinates: { x: 0, y: 0, width: 0, height: 0 } 
    }
  );
}

/**
 * Verify form submission feedback
 * Requirements: 6.2
 * 
 * @param {Object} page - Puppeteer page instance
 * @param {Object} [expectations] - Expected feedback
 * @returns {Promise<Object>} Verification result
 */
async function verifySubmissionFeedback(page, expectations = {}) {
  const { 
    successSelector, 
    errorSelector, 
    urlChange, 
    timeout = DEFAULT_ACTION_TIMEOUT 
  } = expectations;
  
  const startTime = Date.now();
  
  try {
    // Check for URL change
    if (urlChange) {
      await page.waitForNavigation({ timeout });
    }
    
    // Check for success indicator
    if (successSelector) {
      await page.waitForSelector(successSelector, { timeout, visible: true });
      const duration = Date.now() - startTime;
      return createActionResult(true, duration);
    }
    
    // Check for error indicator
    if (errorSelector) {
      const hasError = await page.$(errorSelector);
      const duration = Date.now() - startTime;
      
      if (hasError) {
        const errorText = await page.$eval(errorSelector, el => el.textContent.trim());
        return createActionResult(false, duration, {
          error: `Form submission error: ${errorText}`
        });
      }
    }
    
    const duration = Date.now() - startTime;
    return createActionResult(true, duration);
    
  } catch (error) {
    const duration = Date.now() - startTime;
    return createActionResult(false, duration, {
      error: `Verification failed: ${error.message}`
    });
  }
}

module.exports = {
  DEFAULT_ACTION_TIMEOUT,
  executeAction,
  fillForm,
  executeFlow,
  captureFailureScreenshot,
  formatActionError,
  formatActionDescription,
  createActionFailureIssue,
  verifySubmissionFeedback,
  getFieldSelector
};
