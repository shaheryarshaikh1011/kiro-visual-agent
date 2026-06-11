/**
 * Checkers index
 * Exports all checker modules for the Visual UI Testing Agent
 */

module.exports = {
  // Typography Checker
  ...require('./typographyChecker'),
  
  // Layout Analyzer
  ...require('./layoutAnalyzer'),
  
  // Interactive Validator
  ...require('./interactiveValidator'),
  
  // Accessibility Checker
  ...require('./accessibilityChecker'),
  
  // Flow Simulator
  ...require('./flowSimulator')
};
