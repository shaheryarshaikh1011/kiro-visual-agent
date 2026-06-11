/**
 * Property-based tests for Flow Simulator
 * Tests action failure reporting
 * 
 * **Feature: visual-ui-testing-agent, Property 14**
 * **Validates: Requirements 6.4**
 */

const fc = require('fast-check');
const { 
  executeAction, 
  executeFlow, 
  fillForm,
  createActionFailureIssue,
  formatActionDescription,
  formatActionError
} = require('../../src/checkers/flowSimulator');
const { createActionResult, createFlowResult, isValidAction, isValidFlow } = require('../../src/models/flow');

/**
 * Generator for valid click action
 */
const fcClickAction = () => fc.record({
  type: fc.constant('click'),
  selector: fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => s.trim().length > 0)
    .map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  timeout: fc.integer({ min: 100, max: 5000 })
});

/**
 * Generator for valid type action
 */
const fcTypeAction = () => fc.record({
  type: fc.constant('type'),
  selector: fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => s.trim().length > 0)
    .map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`),
  value: fc.string({ minLength: 1, maxLength: 100 }),
  timeout: fc.integer({ min: 100, max: 5000 })
});

/**
 * Generator for valid navigate action
 */
const fcNavigateAction = () => fc.record({
  type: fc.constant('navigate'),
  url: fc.webUrl(),
  timeout: fc.integer({ min: 100, max: 5000 })
});

/**
 * Generator for valid wait action
 */
const fcWaitAction = () => fc.record({
  type: fc.constant('wait'),
  timeout: fc.integer({ min: 100, max: 5000 })
});

/**
 * Generator for valid scroll action
 */
const fcScrollAction = () => fc.record({
  type: fc.constant('scroll'),
  selector: fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => s.trim().length > 0)
    .map(s => `#${s.replace(/[^a-zA-Z0-9]/g, 'x')}`)
});

/**
 * Generator for any valid action
 */
const fcValidAction = () => fc.oneof(
  fcClickAction(),
  fcTypeAction(),
  fcNavigateAction(),
  fcWaitAction(),
  fcScrollAction()
);

/**
 * Generator for invalid actions
 */
const fcInvalidAction = () => fc.oneof(
  fc.constant(null),
  fc.constant(undefined),
  fc.constant({}),
  fc.record({ type: fc.constant('unknown-action') }),
  fc.record({ type: fc.constant('click') }), // Missing selector
  fc.record({ type: fc.constant('type'), selector: fc.constant('#input') }), // Missing value
  fc.record({ type: fc.constant('navigate') }), // Missing url
  fc.record({ type: fc.constant('wait') }) // Missing timeout (for wait without selector)
);

/**
 * Generator for a valid user flow
 */
const fcValidFlow = () => fc.record({
  name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
  steps: fc.array(fcValidAction(), { minLength: 1, maxLength: 5 })
});

/**
 * Mock page object that simulates Puppeteer page failures
 * All actions will fail with the provided error message
 */
const createMockFailingPage = (errorMessage = 'Element not found') => ({
  waitForSelector: jest.fn().mockRejectedValue(new Error(errorMessage)),
  click: jest.fn().mockRejectedValue(new Error(errorMessage)),
  type: jest.fn().mockRejectedValue(new Error(errorMessage)),
  goto: jest.fn().mockRejectedValue(new Error(errorMessage)),
  // Make evaluate also reject to simulate scroll/wait failures
  evaluate: jest.fn().mockRejectedValue(new Error(errorMessage)),
  screenshot: jest.fn().mockResolvedValue(Buffer.from('mock-screenshot')),
  url: jest.fn().mockReturnValue('http://test.example.com'),
  select: jest.fn().mockRejectedValue(new Error(errorMessage)),
  $: jest.fn().mockResolvedValue(null),
  $eval: jest.fn().mockRejectedValue(new Error(errorMessage))
});

/**
 * Mock page object that simulates Puppeteer page success
 */
const createMockSuccessPage = () => ({
  waitForSelector: jest.fn().mockResolvedValue(),
  click: jest.fn().mockResolvedValue(),
  type: jest.fn().mockResolvedValue(),
  goto: jest.fn().mockResolvedValue(),
  evaluate: jest.fn().mockResolvedValue(),
  screenshot: jest.fn().mockResolvedValue(Buffer.from('mock-screenshot')),
  url: jest.fn().mockReturnValue('http://test.example.com'),
  select: jest.fn().mockResolvedValue(),
  $: jest.fn().mockResolvedValue({}),
  $eval: jest.fn().mockResolvedValue('test')
});

describe('Flow Simulator - Property Tests', () => {
  /**
   * **Feature: visual-ui-testing-agent, Property 14: Action Failure Reporting**
   * **Validates: Requirements 6.4**
   * 
   * For any simulated user action that fails, the flow simulator result SHALL 
   * include a screenshot buffer and an error message describing the failure context.
   */
  describe('Property 14: Action Failure Reporting', () => {
    test('failed actions include error message describing failure context', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          fc.string({ minLength: 5, maxLength: 100 }).filter(s => s.trim().length > 0),
          async (action, errorMsg) => {
            const mockPage = createMockFailingPage(errorMsg);
            
            const result = await executeAction(action, mockPage, { captureOnFailure: true });
            
            // Result should indicate failure
            expect(result.success).toBe(false);
            
            // Error message should be present and descriptive
            expect(result.error).toBeDefined();
            expect(typeof result.error).toBe('string');
            expect(result.error.length).toBeGreaterThan(0);
            
            // Error should contain context about what failed
            expect(result.error.toLowerCase()).toContain('action');
            expect(result.error.toLowerCase()).toContain('failed');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('failed actions include screenshot when captureOnFailure is true', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          async (action) => {
            const mockPage = createMockFailingPage();
            
            const result = await executeAction(action, mockPage, { captureOnFailure: true });
            
            // Result should indicate failure
            expect(result.success).toBe(false);
            
            // Screenshot should be captured on failure
            expect(result.screenshot).toBeDefined();
            expect(result.screenshot.buffer).toBeInstanceOf(Buffer);
            expect(result.screenshot.url).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('failed flow steps include screenshot and error context', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidFlow(),
          async (flow) => {
            const mockPage = createMockFailingPage('Simulated failure');
            
            const result = await executeFlow(flow, mockPage, { captureOnFailure: true });
            
            // Flow should fail since all actions fail
            expect(result.success).toBe(false);
            
            // Should have at least one step result
            expect(result.steps.length).toBeGreaterThan(0);
            
            // First failed step should have error
            const failedStep = result.steps.find(s => !s.result.success);
            expect(failedStep).toBeDefined();
            expect(failedStep.result.error).toBeDefined();
            expect(failedStep.result.error.length).toBeGreaterThan(0);
            
            // Failed step should have screenshot
            expect(failedStep.result.screenshot).toBeDefined();
            expect(failedStep.result.screenshot.buffer).toBeInstanceOf(Buffer);
            
            // Errors array should contain the error
            expect(result.errors.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('error messages contain action type information', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          async (action) => {
            const mockPage = createMockFailingPage();
            
            const result = await executeAction(action, mockPage, { captureOnFailure: true });
            
            expect(result.success).toBe(false);
            expect(result.error).toBeDefined();
            
            // Error should reference the action in some descriptive way
            const actionDesc = formatActionDescription(action);
            expect(result.error.toLowerCase()).toContain(actionDesc.toLowerCase().substring(0, 5));
          }
        ),
        { numRuns: 100 }
      );
    });

    test('action failure issues are correctly created', () => {
      fc.assert(
        fc.property(
          fcValidAction(),
          fc.string({ minLength: 1, maxLength: 100 }),
          (action, errorMsg) => {
            const issue = createActionFailureIssue(action, errorMsg);
            
            // Issue should be of type action-failure
            expect(issue.type).toBe('action-failure');
            expect(issue.severity).toBe('critical');
            
            // Issue should have message and recommendation
            expect(issue.message).toBeDefined();
            expect(issue.message.length).toBeGreaterThan(0);
            expect(issue.recommendation).toBeDefined();
            expect(issue.recommendation.length).toBeGreaterThan(0);
            
            // Issue should have location (selector or coordinates)
            const hasSelector = issue.selector && issue.selector.length > 0;
            const hasCoordinates = issue.coordinates != null;
            expect(hasSelector || hasCoordinates).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Action Validation', () => {
    test('invalid actions result in failure with appropriate error', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcInvalidAction(),
          async (action) => {
            const mockPage = createMockSuccessPage();
            
            const result = await executeAction(action, mockPage, { captureOnFailure: true });
            
            // Invalid actions should fail
            expect(result.success).toBe(false);
            expect(result.error).toBeDefined();
            expect(result.error.toLowerCase()).toContain('invalid');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('null page instance results in failure', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          async (action) => {
            const result = await executeAction(action, null);
            
            expect(result.success).toBe(false);
            expect(result.error).toBeDefined();
            expect(result.error.toLowerCase()).toContain('page');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Flow Execution', () => {
    test('successful actions do not capture screenshots by default', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          async (action) => {
            const mockPage = createMockSuccessPage();
            
            const result = await executeAction(action, mockPage, { captureOnFailure: true });
            
            // Successful actions should not have screenshot (unless captureOnSuccess is true)
            expect(result.success).toBe(true);
            expect(result.screenshot).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    test('flow stopOnFailure prevents further step execution', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fcValidAction(), { minLength: 3, maxLength: 5 }),
          async (steps) => {
            const flow = { name: 'test-flow', steps };
            const mockPage = createMockFailingPage();
            
            const result = await executeFlow(flow, mockPage, { 
              stopOnFailure: true, 
              captureOnFailure: true 
            });
            
            // With stopOnFailure, should stop at first failure
            expect(result.steps.length).toBe(1);
            expect(result.success).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('invalid flow returns error result', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant(null),
            fc.constant(undefined),
            fc.constant({}),
            fc.record({ name: fc.constant('') }), // Empty name
            fc.record({ name: fc.constant('test'), steps: fc.constant([]) }) // Empty steps
          ),
          async (invalidFlow) => {
            const mockPage = createMockSuccessPage();
            
            const result = await executeFlow(invalidFlow, mockPage);
            
            expect(result.success).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Format Functions', () => {
    test('formatActionDescription produces non-empty description for all action types', () => {
      fc.assert(
        fc.property(
          fcValidAction(),
          (action) => {
            const desc = formatActionDescription(action);
            
            expect(typeof desc).toBe('string');
            expect(desc.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('formatActionError includes both action description and error message', () => {
      fc.assert(
        fc.property(
          fcValidAction(),
          fc.string({ minLength: 5, maxLength: 100 }),
          (action, errorMsg) => {
            const error = new Error(errorMsg);
            const formatted = formatActionError(action, error);
            
            expect(formatted.toLowerCase()).toContain('action');
            expect(formatted.toLowerCase()).toContain('failed');
            expect(formatted.toLowerCase()).toContain('error');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Edge Cases', () => {
    test('duration is always recorded even on failure', async () => {
      await fc.assert(
        fc.asyncProperty(
          fcValidAction(),
          async (action) => {
            const mockPage = createMockFailingPage();
            
            const result = await executeAction(action, mockPage);
            
            expect(typeof result.duration).toBe('number');
            expect(result.duration).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('screenshot capture failure does not break action result', async () => {
      const mockPage = {
        ...createMockFailingPage(),
        screenshot: jest.fn().mockRejectedValue(new Error('Screenshot failed'))
      };

      const action = { type: 'click', selector: '#btn' };
      const result = await executeAction(action, mockPage, { captureOnFailure: true });
      
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      // Screenshot should be null if capture failed
      expect(result.screenshot).toBeNull();
    });

    test('handles page with missing url() method', async () => {
      const mockPage = {
        ...createMockFailingPage(),
        url: undefined
      };

      const action = { type: 'click', selector: '#btn' };
      // Should not throw, even if page.url() is not available
      await expect(executeAction(action, mockPage)).resolves.toBeDefined();
    });
  });
});
