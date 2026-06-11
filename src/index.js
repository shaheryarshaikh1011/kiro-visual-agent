/**
 * Visual UI Testing Agent
 * Main entry point
 */

const models = require('./models');
const checkers = require('./checkers');
const browser = require('./browser');
const analysis = require('./analysis');
const report = require('./report');
const controller = require('./controller');

module.exports = {
  models,
  checkers,
  browser,
  analysis,
  report,
  controller,
  
  // Re-export commonly used items
  DEFAULT_VIEWPORTS: models.DEFAULT_VIEWPORTS,
  DEFAULT_CONFIG: models.DEFAULT_CONFIG,
  createConfig: models.createConfig,
  createIssue: models.createIssue,
  createReport: models.createReport,
  buildReport: models.buildReport,
  
  // Re-export typography checker functions
  checkFontSizes: checkers.checkFontSizes,
  checkContrast: checkers.checkContrast,
  checkLineLengths: checkers.checkLineLengths,
  checkTypography: checkers.checkTypography,
  
  // Re-export browser manager
  BrowserManager: browser.BrowserManager,
  
  // Re-export analysis engine
  analyze: analysis.analyze,
  runCheck: analysis.runCheck,
  CHECK_TYPES: analysis.CHECK_TYPES,
  
  // Re-export report generator
  generateReport: report.generateReport,
  toMarkdown: report.toMarkdown,
  
  // Re-export agent controller
  AgentController: controller.AgentController,
  createAgentController: controller.createAgentController,
  isValidViewportConfig: controller.isValidViewportConfig,
  isValidExcludeConfig: controller.isValidExcludeConfig
};
