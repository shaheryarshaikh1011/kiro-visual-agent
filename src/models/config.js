/**
 * Configuration data models
 * Agent configuration and defaults
 */

const { DEFAULT_VIEWPORTS } = require('./viewport');

/**
 * @typedef {Object} Thresholds
 * @property {number} minFontSize - Minimum font size in pixels
 * @property {number} minContrastRatio - Minimum contrast ratio (WCAG)
 * @property {number} maxLineLength - Maximum characters per line
 * @property {number} minTouchTarget - Minimum touch target size in pixels
 */

/**
 * @typedef {Object} ChecksConfig
 * @property {boolean} layout - Enable layout checks
 * @property {boolean} typography - Enable typography checks
 * @property {boolean} interactive - Enable interactive element checks
 * @property {boolean} accessibility - Enable accessibility checks
 * @property {boolean} userFlows - Enable user flow simulation
 */

/**
 * @typedef {Object} AuthConfig
 * @property {'basic' | 'cookie' | 'bearer'} type - Authentication type
 * @property {Object<string, string>} credentials - Auth credentials
 */

/**
 * @typedef {Object} AgentConfig
 * @property {import('./viewport').Viewport[]} viewports - Viewports to test
 * @property {number} timeout - Page load timeout in ms
 * @property {string} [waitForSelector] - Selector to wait for before capture
 * @property {string[]} excludeSelectors - Selectors to exclude from analysis
 * @property {ChecksConfig} checks - Which checks to run
 * @property {Thresholds} thresholds - Threshold values for checks
 * @property {AuthConfig} [authConfig] - Optional auth configuration
 */

const DEFAULT_THRESHOLDS = {
  minFontSize: 12,
  minContrastRatio: 4.5,
  maxLineLength: 80,
  minTouchTarget: 44
};

const DEFAULT_CHECKS = {
  layout: true,
  typography: true,
  interactive: true,
  accessibility: true,
  userFlows: false
};

const DEFAULT_CONFIG = {
  viewports: DEFAULT_VIEWPORTS,
  timeout: 30000,
  excludeSelectors: [],
  checks: DEFAULT_CHECKS,
  thresholds: DEFAULT_THRESHOLDS
};

/**
 * Creates a configuration with defaults
 * @param {Partial<AgentConfig>} [overrides]
 * @returns {AgentConfig}
 */
function createConfig(overrides = {}) {
  return {
    viewports: overrides.viewports || [...DEFAULT_VIEWPORTS],
    timeout: overrides.timeout || DEFAULT_CONFIG.timeout,
    waitForSelector: overrides.waitForSelector,
    excludeSelectors: overrides.excludeSelectors || [],
    checks: {
      ...DEFAULT_CHECKS,
      ...(overrides.checks || {})
    },
    thresholds: {
      ...DEFAULT_THRESHOLDS,
      ...(overrides.thresholds || {})
    },
    authConfig: overrides.authConfig
  };
}

/**
 * Validates a configuration object
 * @param {AgentConfig} config
 * @returns {boolean}
 */
function isValidConfig(config) {
  if (!config) return false;

  // Validate viewports
  if (!Array.isArray(config.viewports) || config.viewports.length === 0) {
    return false;
  }

  // Validate timeout
  if (typeof config.timeout !== 'number' || config.timeout <= 0) {
    return false;
  }

  // Validate thresholds
  if (!config.thresholds) return false;
  
  const thresholds = config.thresholds;
  if (
    typeof thresholds.minFontSize !== 'number' ||
    typeof thresholds.minContrastRatio !== 'number' ||
    typeof thresholds.maxLineLength !== 'number' ||
    typeof thresholds.minTouchTarget !== 'number'
  ) {
    return false;
  }

  return true;
}

/**
 * Merges user config with defaults
 * @param {Partial<AgentConfig>} userConfig
 * @returns {AgentConfig}
 */
function mergeConfig(userConfig) {
  return createConfig(userConfig);
}

module.exports = {
  DEFAULT_VIEWPORTS,
  DEFAULT_THRESHOLDS,
  DEFAULT_CHECKS,
  DEFAULT_CONFIG,
  createConfig,
  isValidConfig,
  mergeConfig
};
