/**
 * Controller Module exports
 */

const { 
  AgentController, 
  createAgentController,
  isValidViewportConfig,
  isValidExcludeConfig
} = require('./agentController');

module.exports = {
  AgentController,
  createAgentController,
  isValidViewportConfig,
  isValidExcludeConfig
};
