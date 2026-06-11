/**
 * User flow data models
 * Represents user interaction flows for simulation
 */

/**
 * @typedef {'click' | 'type' | 'navigate' | 'wait' | 'scroll'} ActionType
 */

/**
 * @typedef {Object} UserAction
 * @property {ActionType} type - Action type
 * @property {string} [selector] - CSS selector for target element
 * @property {string} [value] - Value to type or scroll amount
 * @property {string} [url] - URL for navigation
 * @property {number} [timeout] - Action timeout in ms
 */

/**
 * @typedef {Object} UserFlow
 * @property {string} name - Flow name
 * @property {UserAction[]} steps - Sequence of actions
 */

/**
 * @typedef {Object} ActionResult
 * @property {boolean} success - Whether action succeeded
 * @property {string} [error] - Error message if failed
 * @property {import('./screenshot').Screenshot} [screenshot] - Screenshot after action
 * @property {number} duration - Action duration in ms
 */

/**
 * @typedef {Object} StepResult
 * @property {UserAction} action - The executed action
 * @property {ActionResult} result - Action outcome
 * @property {number} stepIndex - Step index in flow
 */

/**
 * @typedef {Object} FlowResult
 * @property {string} flowName - Name of the flow
 * @property {boolean} success - Whether all steps succeeded
 * @property {StepResult[]} steps - Results of each step
 * @property {import('./screenshot').Screenshot[]} screenshots - Screenshots taken
 * @property {string[]} errors - Error messages
 */

const ACTION_TYPES = ['click', 'type', 'navigate', 'wait', 'scroll'];

/**
 * Creates a user action
 * @param {ActionType} type
 * @param {Object} [options]
 * @returns {UserAction}
 */
function createAction(type, options = {}) {
  const action = { type };

  if (options.selector) action.selector = options.selector;
  if (options.value) action.value = options.value;
  if (options.url) action.url = options.url;
  if (options.timeout) action.timeout = options.timeout;

  return action;
}

/**
 * Creates a user flow
 * @param {string} name
 * @param {UserAction[]} steps
 * @returns {UserFlow}
 */
function createFlow(name, steps) {
  return { name, steps };
}

/**
 * Creates an action result
 * @param {boolean} success
 * @param {number} duration
 * @param {Object} [options]
 * @returns {ActionResult}
 */
function createActionResult(success, duration, options = {}) {
  const result = { success, duration };
  
  if (options.error) result.error = options.error;
  if (options.screenshot) result.screenshot = options.screenshot;

  return result;
}

/**
 * Creates a flow result
 * @param {string} flowName
 * @param {StepResult[]} steps
 * @returns {FlowResult}
 */
function createFlowResult(flowName, steps) {
  const success = steps.every(s => s.result.success);
  const errors = steps
    .filter(s => s.result.error)
    .map(s => s.result.error);
  const screenshots = steps
    .filter(s => s.result.screenshot)
    .map(s => s.result.screenshot);

  return {
    flowName,
    success,
    steps,
    screenshots,
    errors
  };
}

/**
 * Validates a user action
 * @param {UserAction} action
 * @returns {boolean}
 */
function isValidAction(action) {
  if (!action || !ACTION_TYPES.includes(action.type)) return false;

  switch (action.type) {
    case 'click':
    case 'scroll':
      return typeof action.selector === 'string' && action.selector.length > 0;
    case 'type':
      return (
        typeof action.selector === 'string' &&
        action.selector.length > 0 &&
        typeof action.value === 'string'
      );
    case 'navigate':
      return typeof action.url === 'string' && action.url.length > 0;
    case 'wait':
      return typeof action.timeout === 'number' && action.timeout > 0;
    default:
      return false;
  }
}

/**
 * Validates a user flow
 * @param {UserFlow} flow
 * @returns {boolean}
 */
function isValidFlow(flow) {
  return (
    flow &&
    typeof flow.name === 'string' &&
    flow.name.length > 0 &&
    Array.isArray(flow.steps) &&
    flow.steps.length > 0 &&
    flow.steps.every(isValidAction)
  );
}

module.exports = {
  ACTION_TYPES,
  createAction,
  createFlow,
  createActionResult,
  createFlowResult,
  isValidAction,
  isValidFlow
};
