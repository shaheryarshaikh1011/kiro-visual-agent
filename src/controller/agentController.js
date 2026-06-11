/**
 * Agent Controller Module
 * Main entry point that orchestrates the visual testing workflow
 * 
 * Implements:
 * - initialize() with configuration handling
 * - testPage() - orchestrate single page testing
 * - testPages() - batch page testing
 * - shutdown() for cleanup
 * 
 * Requirements: 8.1, 8.2, 8.3
 */

const { BrowserManager } = require('../browser/browserManager');
const { analyze, filterExcludedElements } = require('../analysis/analysisEngine');
const { generateReport, toMarkdown } = require('../report/reportGenerator');
const { createConfig, isValidConfig, DEFAULT_CONFIG, DEFAULT_VIEWPORTS } = require('../models/config');
const { executeFlow } = require('../checkers/flowSimulator');

/**
 * @typedef {Object} TestOptions
 * @property {string[]} [checks] - Specific checks to run
 * @property {Object[]} [userFlows] - User flows to simulate
 * @property {boolean} [captureBaseline] - Whether to capture baseline screenshots
 */

/**
 * @typedef {Object} TestReport
 * @property {Object} summary - Report summary
 * @property {Object[]} criticalIssues - Critical issues found
 * @property {Object[]} warnings - Warning issues found
 * @property {Object[]} info - Info issues found
 * @property {Object[]} screenshots - Captured screenshots
 * @property {Object[]} recommendations - Recommendations
 * @property {Date} generatedAt - Report generation timestamp
 */

/**
 * Agent Controller class
 * Orchestrates the visual UI testing workflow
 */
class AgentController {
  constructor() {
    this.config = null;
    this.browserManager = null;
    this.initialized = false;
  }

  /**
   * Initialize the agent with configuration
   * 
   * **Validates: Requirements 8.1**
   * Custom viewport configurations SHALL be used instead of defaults
   * 
   * @param {Object} [config] - Agent configuration
   * @returns {Promise<void>}
   */
  async initialize(config = {}) {
    // Merge user config with defaults
    this.config = createConfig(config);
    
    // Validate configuration
    if (!isValidConfig(this.config)) {
      throw new Error('Invalid configuration provided');
    }
    
    // Initialize browser manager
    this.browserManager = new BrowserManager();
    await this.browserManager.launch();
    
    this.initialized = true;
  }

  /**
   * Get the current configuration
   * @returns {Object} Current agent configuration
   */
  getConfig() {
    return this.config;
  }

  /**
   * Check if the agent is initialized
   * @returns {boolean}
   */
  isInitialized() {
    return this.initialized && this.browserManager?.isInitialized();
  }

  /**
   * Run visual tests on a single URL
   * 
   * **Validates: Requirements 8.2, 8.3**
   * - Wait for page-specific selectors before capturing
   * - Skip excluded elements during analysis
   * 
   * @param {string} url - Target URL to test
   * @param {TestOptions} [options={}] - Test options
   * @returns {Promise<TestReport>} Test report
   */
  async testPage(url, options = {}) {
    if (!this.initialized) {
      throw new Error('Agent not initialized. Call initialize() first.');
    }

    if (!url || typeof url !== 'string') {
      throw new Error('Valid URL is required');
    }

    const viewports = this.config.viewports || DEFAULT_VIEWPORTS;
    const analysisResults = [];
    const screenshots = [];

    // Test across all configured viewports
    for (const viewport of viewports) {
      // Navigate to the page
      const navigationOptions = {
        timeout: this.config.timeout,
        waitForSelector: this.config.waitForSelector,
        waitForNetworkIdle: true
      };

      const pageState = await this.browserManager.navigateTo(url, navigationOptions);

      if (pageState.status !== 'loaded') {
        // Add error result for this viewport
        analysisResults.push({
          issues: [{
            id: `error-${viewport.name}`,
            type: 'navigation',
            severity: 'critical',
            message: `Page failed to load: ${pageState.errorMessage || pageState.status}`,
            recommendation: 'Verify the URL is accessible and the page loads correctly'
          }],
          metrics: { totalElements: 0, issueCount: 1 },
          timestamp: new Date(),
          viewport
        });
        continue;
      }

      // Capture screenshot
      const screenshot = await this.browserManager.captureScreenshot(viewport);
      screenshots.push(screenshot);

      // Extract DOM information
      const domSnapshot = await this.browserManager.extractDOM();

      // Filter excluded elements if configured
      // **Validates: Requirements 8.3**
      const filteredData = this._filterExcludedData(domSnapshot);

      // Run analysis
      const analysisResult = analyze(filteredData, {
        viewport,
        thresholds: this.config.thresholds,
        checks: this.config.checks,
        excludeSelectors: this.config.excludeSelectors
      });

      analysisResults.push(analysisResult);
    }

    // Execute user flows if configured
    if (options.userFlows && this.config.checks.userFlows) {
      const flowResults = await this._executeUserFlows(options.userFlows);
      
      // Add flow issues to analysis results
      for (const flowResult of flowResults) {
        if (!flowResult.success) {
          const flowIssues = this._convertFlowResultToIssues(flowResult);
          analysisResults.push({
            issues: flowIssues,
            metrics: { totalElements: 0, issueCount: flowIssues.length },
            timestamp: new Date(),
            viewport: viewports[0]
          });
        }
      }
    }

    // Generate report
    const report = generateReport(analysisResults);
    report.screenshots = screenshots;

    return report;
  }

  /**
   * Run visual tests on multiple URLs
   * 
   * @param {string[]} urls - Array of URLs to test
   * @param {TestOptions} [options={}] - Test options
   * @returns {Promise<TestReport[]>} Array of test reports
   */
  async testPages(urls, options = {}) {
    if (!this.initialized) {
      throw new Error('Agent not initialized. Call initialize() first.');
    }

    if (!Array.isArray(urls) || urls.length === 0) {
      throw new Error('Array of URLs is required');
    }

    const reports = [];

    for (const url of urls) {
      try {
        const report = await this.testPage(url, options);
        reports.push(report);
      } catch (error) {
        // Create error report for failed page
        reports.push({
          summary: {
            totalIssues: 1,
            criticalCount: 1,
            warningCount: 0,
            infoCount: 0,
            pagesAnalyzed: 0,
            viewportsChecked: 0
          },
          criticalIssues: [{
            id: `error-${url}`,
            type: 'navigation',
            severity: 'critical',
            message: `Failed to test page: ${error.message}`,
            recommendation: 'Verify the URL is accessible and try again'
          }],
          warnings: [],
          info: [],
          screenshots: [],
          recommendations: [],
          generatedAt: new Date()
        });
      }
    }

    return reports;
  }


  /**
   * Filter excluded data from DOM snapshot based on exclude selectors
   * 
   * **Validates: Requirements 8.3**
   * Elements matching exclusion selectors SHALL NOT appear in analysis
   * 
   * @param {Object} domSnapshot - DOM snapshot to filter
   * @returns {Object} Filtered DOM snapshot
   */
  _filterExcludedData(domSnapshot) {
    if (!this.config.excludeSelectors || this.config.excludeSelectors.length === 0) {
      return domSnapshot;
    }

    const excludeSelectors = this.config.excludeSelectors;

    return {
      url: domSnapshot.url,
      elements: filterExcludedElements(domSnapshot.elements || [], excludeSelectors),
      textElements: filterExcludedElements(domSnapshot.textElements || [], excludeSelectors),
      interactiveElements: filterExcludedElements(domSnapshot.interactiveElements || [], excludeSelectors),
      images: filterExcludedElements(domSnapshot.images || [], excludeSelectors),
      headings: filterExcludedElements(domSnapshot.headings || [], excludeSelectors),
      forms: filterExcludedElements(domSnapshot.forms || [], excludeSelectors)
    };
  }

  /**
   * Execute user flows
   * 
   * @param {Object[]} userFlows - Array of user flow definitions
   * @returns {Promise<Object[]>} Array of flow results
   */
  async _executeUserFlows(userFlows) {
    const results = [];
    const page = this.browserManager.page;
    const viewport = this.config.viewports[0] || DEFAULT_VIEWPORTS[0];

    for (const flow of userFlows) {
      const result = await executeFlow(flow, page, {
        captureOnFailure: true,
        viewport
      });
      results.push(result);
    }

    return results;
  }

  /**
   * Convert flow result to issues
   * 
   * @param {Object} flowResult - Flow execution result
   * @returns {Object[]} Array of issues
   */
  _convertFlowResultToIssues(flowResult) {
    const issues = [];

    for (const stepResult of flowResult.steps) {
      if (!stepResult.result.success) {
        issues.push({
          id: `flow-${flowResult.flowName}-step-${stepResult.stepIndex}`,
          type: 'action-failure',
          severity: 'critical',
          message: `Flow "${flowResult.flowName}" failed at step ${stepResult.stepIndex + 1}: ${stepResult.result.error}`,
          selector: stepResult.action.selector,
          recommendation: 'Review the user flow definition and ensure all target elements exist and are interactable'
        });
      }
    }

    return issues;
  }

  /**
   * Generate a markdown report from test results
   * 
   * @param {TestReport} report - Test report
   * @returns {string} Markdown formatted report
   */
  generateMarkdownReport(report) {
    return toMarkdown(report);
  }

  /**
   * Cleanup browser resources
   * 
   * @returns {Promise<void>}
   */
  async shutdown() {
    if (this.browserManager) {
      await this.browserManager.close();
      this.browserManager = null;
    }
    this.initialized = false;
    this.config = null;
  }
}

/**
 * Create a new agent controller instance
 * @returns {AgentController}
 */
function createAgentController() {
  return new AgentController();
}

/**
 * Validate custom viewport configuration
 * 
 * **Validates: Requirements 8.1**
 * 
 * @param {Object[]} viewports - Array of viewport configurations
 * @returns {boolean} True if valid
 */
function isValidViewportConfig(viewports) {
  if (!Array.isArray(viewports) || viewports.length === 0) {
    return false;
  }

  return viewports.every(viewport => 
    viewport &&
    typeof viewport.name === 'string' &&
    typeof viewport.width === 'number' &&
    typeof viewport.height === 'number' &&
    viewport.width > 0 &&
    viewport.height > 0
  );
}

/**
 * Validate exclude selectors configuration
 * 
 * **Validates: Requirements 8.3**
 * 
 * @param {string[]} excludeSelectors - Array of CSS selectors
 * @returns {boolean} True if valid
 */
function isValidExcludeConfig(excludeSelectors) {
  if (!Array.isArray(excludeSelectors)) {
    return false;
  }

  return excludeSelectors.every(selector => 
    typeof selector === 'string' && selector.trim().length > 0
  );
}

module.exports = {
  AgentController,
  createAgentController,
  isValidViewportConfig,
  isValidExcludeConfig
};
