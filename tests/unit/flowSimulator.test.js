/**
 * Unit tests for Flow Simulator Module
 * Tests click action execution, form filling, and navigation following
 * 
 * Requirements: 6.1, 6.2, 6.3
 */

const {
  executeAction,
  fillForm,
  executeFlow,
  formatActionDescription,
  formatActionError,
  createActionFailureIssue,
  getFieldSelector,
  DEFAULT_ACTION_TIMEOUT
} = require('../../src/checkers/flowSimulator');
const { createAction, createFlow } = require('../../src/models/flow');

/**
 * Create a mock Puppeteer page for success scenarios
 */
const createSuccessMockPage = () => ({
  waitForSelector: jest.fn().mockResolvedValue({}),
  click: jest.fn().mockResolvedValue(),
  type: jest.fn().mockResolvedValue(),
  goto: jest.fn().mockResolvedValue(),
  evaluate: jest.fn().mockResolvedValue(),
  screenshot: jest.fn().mockResolvedValue(Buffer.from('screenshot-data')),
  url: jest.fn().mockReturnValue('http://example.com'),
  select: jest.fn().mockResolvedValue(),
  $: jest.fn().mockResolvedValue({}),
  $eval: jest.fn().mockResolvedValue('value')
});

/**
 * Create a mock Puppeteer page for failure scenarios
 */
const createFailureMockPage = (errorMessage = 'Element not found') => ({
  waitForSelector: jest.fn().mockRejectedValue(new Error(errorMessage)),
  click: jest.fn().mockRejectedValue(new Error(errorMessage)),
  type: jest.fn().mockRejectedValue(new Error(errorMessage)),
  goto: jest.fn().mockRejectedValue(new Error(errorMessage)),
  evaluate: jest.fn().mockRejectedValue(new Error(errorMessage)),
  screenshot: jest.fn().mockResolvedValue(Buffer.from('screenshot-data')),
  url: jest.fn().mockReturnValue('http://example.com'),
  select: jest.fn().mockRejectedValue(new Error(errorMessage)),
  $: jest.fn().mockResolvedValue(null),
  $eval: jest.fn().mockRejectedValue(new Error(errorMessage))
});

describe('Flow Simulator - Unit Tests', () => {
  /**
   * Tests for click action execution
   * Requirements: 6.1
   */
  describe('Click Action Execution (Requirement 6.1)', () => {
    test('successful click action returns success result', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('click', { selector: '#submit-btn' });
      
      const result = await executeAction(action, mockPage);
      
      expect(result.success).toBe(true);
      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.error).toBeUndefined();
      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#submit-btn', expect.any(Object));
      expect(mockPage.click).toHaveBeenCalledWith('#submit-btn');
    });

    test('click on non-existent element fails with appropriate error', async () => {
      const mockPage = createFailureMockPage('No element found for selector: #non-existent');
      const action = createAction('click', { selector: '#non-existent' });
      
      const result = await executeAction(action, mockPage, { captureOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Action failed');
      expect(result.error).toContain("click on '#non-existent'");
      expect(result.screenshot).toBeDefined();
    });

    test('click with custom timeout uses specified value', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('click', { selector: '#btn', timeout: 10000 });
      
      await executeAction(action, mockPage);
      
      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#btn', { timeout: 10000, visible: true });
    });
  });

  /**
   * Tests for form filling
   * Requirements: 6.2
   */
  describe('Form Filling (Requirement 6.2)', () => {
    test('fillForm successfully populates text fields', async () => {
      const mockPage = createSuccessMockPage();
      mockPage.evaluate = jest.fn().mockResolvedValue({ tagName: 'input', type: 'text' });
      
      const formData = {
        username: 'testuser',
        email: 'test@example.com'
      };
      
      const result = await fillForm('#login-form', formData, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.waitForSelector).toHaveBeenCalled();
      expect(mockPage.type).toHaveBeenCalled();
    });

    test('fillForm handles select dropdowns', async () => {
      const mockPage = createSuccessMockPage();
      mockPage.evaluate = jest.fn().mockResolvedValue({ tagName: 'select', type: undefined });
      
      const formData = { country: 'US' };
      
      const result = await fillForm('#profile-form', formData, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.select).toHaveBeenCalled();
    });

    test('fillForm handles checkbox inputs', async () => {
      const mockPage = createSuccessMockPage();
      mockPage.evaluate = jest.fn().mockResolvedValue({ tagName: 'input', type: 'checkbox' });
      mockPage.$eval = jest.fn().mockResolvedValue(false); // Not checked
      
      const formData = { terms: true };
      
      const result = await fillForm('#signup-form', formData, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.click).toHaveBeenCalled(); // Should click to check
    });

    test('fillForm fails when form not found', async () => {
      const mockPage = createFailureMockPage('Form not found');
      
      const result = await fillForm('#non-existent-form', { field: 'value' }, mockPage, { captureOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Form fill failed');
    });

    test('fillForm with null formData returns error', async () => {
      const mockPage = createSuccessMockPage();
      
      const result = await fillForm('#form', null, mockPage);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Form data must be');
    });

    test('fillForm with empty formData succeeds', async () => {
      const mockPage = createSuccessMockPage();
      
      const result = await fillForm('#form', {}, mockPage);
      
      expect(result.success).toBe(true);
    });
  });

  /**
   * Tests for navigation following
   * Requirements: 6.3
   */
  describe('Navigation Following (Requirement 6.3)', () => {
    test('navigate action successfully loads page', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('navigate', { url: 'http://example.com/page2' });
      
      const result = await executeAction(action, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.goto).toHaveBeenCalledWith('http://example.com/page2', expect.objectContaining({
        waitUntil: 'networkidle2'
      }));
    });

    test('navigate to invalid URL fails with appropriate error', async () => {
      const mockPage = createFailureMockPage('net::ERR_NAME_NOT_RESOLVED');
      const action = createAction('navigate', { url: 'http://invalid-domain.example' });
      
      const result = await executeAction(action, mockPage, { captureOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Action failed');
      expect(result.error).toContain('navigate');
      expect(result.screenshot).toBeDefined();
    });

    test('navigate with timeout respects the specified value', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('navigate', { url: 'http://example.com', timeout: 60000 });
      
      await executeAction(action, mockPage);
      
      expect(mockPage.goto).toHaveBeenCalledWith('http://example.com', expect.objectContaining({
        timeout: 60000
      }));
    });
  });

  /**
   * Tests for type action
   */
  describe('Type Action', () => {
    test('type action successfully enters text', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('type', { selector: '#input', value: 'hello world' });
      
      const result = await executeAction(action, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.waitForSelector).toHaveBeenCalledWith('#input', expect.any(Object));
      expect(mockPage.type).toHaveBeenCalledWith('#input', 'hello world');
    });

    test('type action clears field before typing (triple-click)', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('type', { selector: '#input', value: 'new text' });
      
      await executeAction(action, mockPage);
      
      // Should triple-click to select all before typing
      expect(mockPage.click).toHaveBeenCalledWith('#input', { clickCount: 3 });
    });
  });

  /**
   * Tests for wait action
   */
  describe('Wait Action', () => {
    test('wait action with selector waits for element', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('wait', { selector: '#loading-complete', timeout: 5000 });
      
      // Wait action with selector validates but uses timeout differently
      // Need to set it up properly for the wait action
      const waitAction = { type: 'wait', selector: '#loading-complete', timeout: 5000 };
      
      const result = await executeAction(waitAction, mockPage);
      
      // Wait with selector should wait for selector
      expect(result.success).toBe(true);
      expect(mockPage.waitForSelector).toHaveBeenCalled();
    });

    test('wait action without selector waits for duration', async () => {
      const mockPage = createSuccessMockPage();
      const action = { type: 'wait', timeout: 1000 };
      
      const result = await executeAction(action, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.evaluate).toHaveBeenCalled();
    });
  });

  /**
   * Tests for scroll action
   */
  describe('Scroll Action', () => {
    test('scroll to element succeeds', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('scroll', { selector: '#footer' });
      
      const result = await executeAction(action, mockPage);
      
      expect(result.success).toBe(true);
      expect(mockPage.evaluate).toHaveBeenCalled();
    });

    test('scroll to non-existent element fails', async () => {
      const mockPage = createFailureMockPage('Element not found: #non-existent');
      const action = createAction('scroll', { selector: '#non-existent' });
      
      const result = await executeAction(action, mockPage, { captureOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Action failed');
    });
  });

  /**
   * Tests for executeFlow
   */
  describe('Execute Flow', () => {
    test('flow with all successful steps returns success', async () => {
      const mockPage = createSuccessMockPage();
      const flow = createFlow('login-flow', [
        createAction('navigate', { url: 'http://example.com/login' }),
        createAction('click', { selector: '#login-btn' })
      ]);
      
      const result = await executeFlow(flow, mockPage);
      
      expect(result.success).toBe(true);
      expect(result.flowName).toBe('login-flow');
      expect(result.steps.length).toBe(2);
      expect(result.errors.length).toBe(0);
    });

    test('flow stops on first failure when stopOnFailure is true', async () => {
      const mockPage = createFailureMockPage();
      const flow = createFlow('test-flow', [
        createAction('click', { selector: '#btn1' }),
        createAction('click', { selector: '#btn2' }),
        createAction('click', { selector: '#btn3' })
      ]);
      
      const result = await executeFlow(flow, mockPage, { stopOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.steps.length).toBe(1); // Stopped after first failure
      expect(result.errors.length).toBe(1);
    });

    test('flow continues on failure when stopOnFailure is false', async () => {
      const mockPage = createFailureMockPage();
      const flow = createFlow('test-flow', [
        createAction('click', { selector: '#btn1' }),
        createAction('click', { selector: '#btn2' })
      ]);
      
      const result = await executeFlow(flow, mockPage, { stopOnFailure: false });
      
      expect(result.success).toBe(false);
      expect(result.steps.length).toBe(2); // Continued through all steps
      expect(result.errors.length).toBe(2);
    });

    test('flow result includes screenshots from failed steps', async () => {
      const mockPage = createFailureMockPage();
      const flow = createFlow('test-flow', [
        createAction('click', { selector: '#btn' })
      ]);
      
      const result = await executeFlow(flow, mockPage, { captureOnFailure: true });
      
      expect(result.screenshots.length).toBeGreaterThan(0);
      expect(result.screenshots[0].buffer).toBeInstanceOf(Buffer);
    });

    test('invalid flow returns error result', async () => {
      const mockPage = createSuccessMockPage();
      
      const result = await executeFlow(null, mockPage);
      
      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    test('flow without page returns error', async () => {
      const flow = createFlow('test', [createAction('click', { selector: '#btn' })]);
      
      const result = await executeFlow(flow, null);
      
      expect(result.success).toBe(false);
      expect(result.errors[0]).toContain('Page instance');
    });
  });

  /**
   * Tests for helper functions
   */
  describe('Helper Functions', () => {
    describe('formatActionDescription', () => {
      test('formats click action', () => {
        const action = createAction('click', { selector: '#btn' });
        expect(formatActionDescription(action)).toBe("click on '#btn'");
      });

      test('formats type action', () => {
        const action = createAction('type', { selector: '#input', value: 'test' });
        expect(formatActionDescription(action)).toBe("type 'test' into '#input'");
      });

      test('formats navigate action', () => {
        const action = createAction('navigate', { url: 'http://example.com' });
        expect(formatActionDescription(action)).toBe("navigate to 'http://example.com'");
      });

      test('formats wait action with selector', () => {
        const action = { type: 'wait', selector: '#element', timeout: 5000 };
        expect(formatActionDescription(action)).toBe("wait for '#element'");
      });

      test('formats wait action without selector', () => {
        const action = { type: 'wait', timeout: 1000 };
        expect(formatActionDescription(action)).toBe('wait 1000ms');
      });

      test('formats scroll action', () => {
        const action = createAction('scroll', { selector: '#footer' });
        expect(formatActionDescription(action)).toBe("scroll to '#footer'");
      });

      test('handles unknown action type', () => {
        const action = { type: 'unknown' };
        expect(formatActionDescription(action)).toBe("unknown action 'unknown'");
      });
    });

    describe('formatActionError', () => {
      test('includes action description and error message', () => {
        const action = createAction('click', { selector: '#btn' });
        const error = new Error('Element not found');
        
        const formatted = formatActionError(action, error);
        
        expect(formatted).toContain('Action failed');
        expect(formatted).toContain("click on '#btn'");
        expect(formatted).toContain('Element not found');
      });
    });

    describe('createActionFailureIssue', () => {
      test('creates issue with correct type and severity', () => {
        const action = createAction('click', { selector: '#btn' });
        
        const issue = createActionFailureIssue(action, 'Element not found');
        
        expect(issue.type).toBe('action-failure');
        expect(issue.severity).toBe('critical');
        expect(issue.message).toContain('click');
        expect(issue.recommendation).toContain('element');
        expect(issue.selector).toBe('#btn');
      });

      test('creates issue with coordinates when no selector', () => {
        const action = { type: 'navigate', url: 'http://example.com' };
        
        const issue = createActionFailureIssue(action, 'Network error');
        
        expect(issue.type).toBe('action-failure');
        expect(issue.coordinates).toBeDefined();
      });
    });

    describe('getFieldSelector', () => {
      test('handles CSS selector fields (starting with #)', () => {
        expect(getFieldSelector('#form', '#username')).toBe('#form #username');
      });

      test('handles CSS selector fields (starting with .)', () => {
        expect(getFieldSelector('#form', '.email-input')).toBe('#form .email-input');
      });

      test('handles attribute selector fields', () => {
        expect(getFieldSelector('#form', '[data-field="email"]')).toBe('#form [data-field="email"]');
      });

      test('handles name attribute fields', () => {
        expect(getFieldSelector('#form', 'username')).toBe('#form [name="username"], #form #username');
      });

      test('works without form selector prefix', () => {
        expect(getFieldSelector(null, 'email')).toBe('[name="email"], #email');
      });
    });
  });

  /**
   * Edge cases
   */
  describe('Edge Cases', () => {
    test('executeAction with null page returns error', async () => {
      const action = createAction('click', { selector: '#btn' });
      
      const result = await executeAction(action, null);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Page instance');
    });

    test('executeAction with invalid action returns error', async () => {
      const mockPage = createSuccessMockPage();
      
      const result = await executeAction({ type: 'invalid' }, mockPage);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid action');
    });

    test('fillForm with null page returns error', async () => {
      const result = await fillForm('#form', { field: 'value' }, null);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Page instance');
    });

    test('duration is always non-negative', async () => {
      const mockPage = createSuccessMockPage();
      const action = createAction('click', { selector: '#btn' });
      
      const result = await executeAction(action, mockPage);
      
      expect(result.duration).toBeGreaterThanOrEqual(0);
    });
  });
});
