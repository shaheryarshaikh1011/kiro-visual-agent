#!/usr/bin/env node

/**
 * Visual UI Testing Script
 * 
 * This script can be run via Kiro hooks or directly from the command line
 * to perform visual testing on web pages.
 * 
 * Usage:
 *   node scripts/run-visual-test.js [url] [options]
 * 
 * Examples:
 *   node scripts/run-visual-test.js http://localhost:3000
 *   node scripts/run-visual-test.js http://localhost:3000 --viewport=mobile
 *   node scripts/run-visual-test.js http://localhost:3000 --exclude=.ad-banner
 */

// Parse command line arguments
function parseArgs(args) {
  const options = {
    url: null,
    viewports: null,
    excludeSelectors: [],
    timeout: 30000,
    waitForSelector: null,
    checks: {
      layout: true,
      typography: true,
      interactive: true,
      accessibility: true,
      userFlows: false
    }
  };

  for (const arg of args) {
    if (arg.startsWith('--viewport=')) {
      const viewport = arg.replace('--viewport=', '');
      options.viewports = [viewport];
    } else if (arg.startsWith('--exclude=')) {
      const selector = arg.replace('--exclude=', '');
      options.excludeSelectors.push(selector);
    } else if (arg.startsWith('--timeout=')) {
      options.timeout = parseInt(arg.replace('--timeout=', ''), 10);
    } else if (arg.startsWith('--wait-for=')) {
      options.waitForSelector = arg.replace('--wait-for=', '');
    } else if (arg.startsWith('--skip-')) {
      const check = arg.replace('--skip-', '');
      if (options.checks.hasOwnProperty(check)) {
        options.checks[check] = false;
      }
    } else if (!arg.startsWith('--') && !options.url) {
      options.url = arg;
    }
  }

  return options;
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
Visual UI Testing Agent - Command Line Interface

Usage:
  node scripts/run-visual-test.js <url> [options]

Options:
  --viewport=<name>      Test only specific viewport (mobile, tablet, desktop)
  --exclude=<selector>   Exclude elements matching selector from analysis
  --timeout=<ms>         Page load timeout in milliseconds (default: 30000)
  --wait-for=<selector>  Wait for element before capturing screenshot
  --skip-layout          Skip layout analysis
  --skip-typography      Skip typography checks
  --skip-interactive     Skip interactive element validation
  --skip-accessibility   Skip accessibility checks
  --help, -h             Show this help message

Examples:
  node scripts/run-visual-test.js http://localhost:3000
  node scripts/run-visual-test.js http://localhost:3000 --viewport=mobile
  node scripts/run-visual-test.js http://localhost:3000 --exclude=.cookie-banner --exclude=#ads
`);
    process.exit(0);
  }

  const options = parseArgs(args);

  if (!options.url) {
    console.error('Error: URL is required');
    console.error('Usage: node scripts/run-visual-test.js <url> [options]');
    process.exit(1);
  }

  try {
    // Import the agent controller
    const { createAgentController } = require('../src/controller/agentController');
    
    console.log(`\n🔍 Visual UI Testing Agent`);
    console.log(`═══════════════════════════════════════════════════════════════\n`);
    console.log(`Testing URL: ${options.url}\n`);

    const agent = createAgentController();
    
    // Build configuration
    const config = {
      timeout: options.timeout,
      excludeSelectors: options.excludeSelectors,
      checks: options.checks
    };

    if (options.waitForSelector) {
      config.waitForSelector = options.waitForSelector;
    }

    if (options.viewports) {
      const viewportMap = {
        mobile: { name: 'mobile', width: 375, height: 667 },
        tablet: { name: 'tablet', width: 768, height: 1024 },
        desktop: { name: 'desktop', width: 1280, height: 800 }
      };
      config.viewports = options.viewports.map(v => viewportMap[v] || viewportMap.desktop);
    }

    await agent.initialize(config);
    
    console.log('Capturing and analyzing page...\n');
    const report = await agent.testPage(options.url);
    
    // Generate and output markdown report
    const markdown = agent.generateMarkdownReport(report);
    console.log(markdown);

    await agent.shutdown();
    
    // Exit with error code if critical issues found
    const criticalCount = report.issues.filter(i => i.severity === 'critical').length;
    if (criticalCount > 0) {
      console.log(`\n⚠️  Found ${criticalCount} critical issue(s)`);
      process.exit(1);
    }
    
    console.log('\n✅ Visual testing complete');
    process.exit(0);

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
