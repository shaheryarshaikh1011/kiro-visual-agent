/**
 * Data models index
 * Exports all data models for the Visual UI Testing Agent
 */

module.exports = {
  // Viewport
  ...require('./viewport'),

  // Screenshot
  ...require('./screenshot'),

  // Issue
  ...require('./issue'),

  // Color
  ...require('./color'),

  // Element
  ...require('./element'),

  // Configuration
  ...require('./config'),

  // Report
  ...require('./report'),

  // Flow
  ...require('./flow')
};
