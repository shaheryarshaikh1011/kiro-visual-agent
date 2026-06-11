/**
 * Unit tests for data models
 */

const {
  // Viewport
  DEFAULT_VIEWPORTS,
  createViewport,
  isValidViewport,

  // Screenshot
  createScreenshot,
  isValidScreenshot,

  // Issue
  ISSUE_TYPES,
  SEVERITIES,
  createIssue,
  isValidIssue,

  // Color
  createColor,
  isValidColor,
  parseColor,
  calculateRelativeLuminance,
  calculateContrastRatio,
  meetsWcagAA,
  meetsWcagAAA,

  // Config
  DEFAULT_CONFIG,
  createConfig,
  isValidConfig,

  // Report
  createReport,
  categorizeIssues,
  buildReport,
  isValidReport
} = require('../../src/models');

describe('Viewport Model', () => {
  test('DEFAULT_VIEWPORTS contains mobile, tablet, desktop', () => {
    expect(DEFAULT_VIEWPORTS).toHaveLength(3);
    expect(DEFAULT_VIEWPORTS.map(v => v.name)).toEqual(['mobile', 'tablet', 'desktop']);
  });

  test('createViewport creates valid viewport', () => {
    const viewport = createViewport('custom', 1920, 1080);
    expect(viewport).toEqual({ name: 'custom', width: 1920, height: 1080 });
  });

  test('isValidViewport validates correctly', () => {
    expect(isValidViewport({ name: 'test', width: 100, height: 100 })).toBe(true);
    expect(isValidViewport({ name: '', width: 100, height: 100 })).toBe(false);
    expect(isValidViewport({ name: 'test', width: 0, height: 100 })).toBe(false);
    expect(isValidViewport(null)).toBe(false);
  });
});

describe('Screenshot Model', () => {
  test('createScreenshot creates valid screenshot', () => {
    const viewport = { name: 'test', width: 100, height: 100 };
    const buffer = Buffer.from('test');
    const screenshot = createScreenshot('http://example.com', viewport, buffer);

    expect(screenshot.url).toBe('http://example.com');
    expect(screenshot.viewport).toEqual(viewport);
    expect(screenshot.buffer).toEqual(buffer);
    expect(screenshot.id).toMatch(/^screenshot-/);
    expect(screenshot.timestamp).toBeInstanceOf(Date);
  });

  test('isValidScreenshot validates correctly', () => {
    const viewport = { name: 'test', width: 100, height: 100 };
    const validScreenshot = createScreenshot('http://example.com', viewport, Buffer.from('test'));
    expect(isValidScreenshot(validScreenshot)).toBe(true);
    expect(isValidScreenshot(null)).toBe(false);
  });
});

describe('Issue Model', () => {
  test('ISSUE_TYPES contains expected types', () => {
    expect(ISSUE_TYPES).toContain('overlap');
    expect(ISSUE_TYPES).toContain('contrast');
    expect(ISSUE_TYPES).toContain('alt-text');
  });

  test('SEVERITIES contains expected values', () => {
    expect(SEVERITIES).toEqual(['critical', 'warning', 'info']);
  });

  test('createIssue creates valid issue with selector', () => {
    const issue = createIssue(
      'contrast',
      'warning',
      'Low contrast detected',
      'Increase contrast ratio to at least 4.5:1',
      { selector: '.my-element' }
    );

    expect(issue.type).toBe('contrast');
    expect(issue.severity).toBe('warning');
    expect(issue.message).toBe('Low contrast detected');
    expect(issue.recommendation).toBe('Increase contrast ratio to at least 4.5:1');
    expect(issue.selector).toBe('.my-element');
    expect(issue.id).toMatch(/^issue-/);
  });

  test('createIssue creates valid issue with coordinates', () => {
    const issue = createIssue(
      'overlap',
      'critical',
      'Elements overlap',
      'Adjust element positioning',
      { coordinates: { x: 10, y: 20, width: 100, height: 50 } }
    );

    expect(issue.coordinates).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  });

  test('isValidIssue requires selector or coordinates', () => {
    const issueWithSelector = createIssue('contrast', 'warning', 'msg', 'rec', { selector: '.test' });
    const issueWithCoords = createIssue('overlap', 'critical', 'msg', 'rec', { 
      coordinates: { x: 0, y: 0, width: 10, height: 10 } 
    });
    const issueWithNeither = createIssue('overlap', 'critical', 'msg', 'rec', {});

    expect(isValidIssue(issueWithSelector)).toBe(true);
    expect(isValidIssue(issueWithCoords)).toBe(true);
    expect(isValidIssue(issueWithNeither)).toBe(false);
  });
});

describe('Color Model', () => {
  test('createColor clamps values', () => {
    const color = createColor(300, -10, 128, 1.5);
    expect(color).toEqual({ r: 255, g: 0, b: 128, a: 1 });
  });

  test('isValidColor validates correctly', () => {
    expect(isValidColor({ r: 255, g: 128, b: 0, a: 1 })).toBe(true);
    expect(isValidColor({ r: 256, g: 128, b: 0, a: 1 })).toBe(false);
    expect(isValidColor({ r: 255, g: 128, b: 0, a: 2 })).toBe(false);
    expect(isValidColor(null)).toBe(false);
  });

  test('parseColor parses hex colors', () => {
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('#000000')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(parseColor('#ff5500')).toEqual({ r: 255, g: 85, b: 0, a: 1 });
  });

  test('parseColor parses rgb/rgba colors', () => {
    expect(parseColor('rgb(255, 128, 64)')).toEqual({ r: 255, g: 128, b: 64, a: 1 });
    expect(parseColor('rgba(100, 100, 100, 0.5)')).toEqual({ r: 100, g: 100, b: 100, a: 0.5 });
  });

  test('parseColor returns null for invalid colors', () => {
    expect(parseColor('invalid')).toBeNull();
    expect(parseColor('')).toBeNull();
    expect(parseColor(null)).toBeNull();
  });
});

describe('Contrast Ratio Edge Cases', () => {
  /**
   * Edge case tests for contrast ratio calculation
   * _Requirements: 3.2_
   */

  test('black/white contrast should be approximately 21:1', () => {
    const black = createColor(0, 0, 0);
    const white = createColor(255, 255, 255);
    
    const ratio = calculateContrastRatio(black, white);
    
    // WCAG specifies maximum contrast ratio is 21:1
    expect(ratio).toBeCloseTo(21, 0);
  });

  test('white/black contrast should be approximately 21:1 (order independent)', () => {
    const black = createColor(0, 0, 0);
    const white = createColor(255, 255, 255);
    
    const ratio = calculateContrastRatio(white, black);
    
    expect(ratio).toBeCloseTo(21, 0);
  });

  test('same color contrast should be exactly 1:1', () => {
    const color = createColor(128, 128, 128);
    
    const ratio = calculateContrastRatio(color, color);
    
    expect(ratio).toBeCloseTo(1, 10);
  });

  test('black on black should have contrast ratio of 1', () => {
    const black = createColor(0, 0, 0);
    
    const ratio = calculateContrastRatio(black, black);
    
    expect(ratio).toBe(1);
  });

  test('white on white should have contrast ratio of 1', () => {
    const white = createColor(255, 255, 255);
    
    const ratio = calculateContrastRatio(white, white);
    
    expect(ratio).toBe(1);
  });

  test('WCAG example: #777777 on white should be approximately 4.48:1', () => {
    // This is a known WCAG example - #777777 on white is just below AA threshold
    const gray = parseColor('#777777');
    const white = createColor(255, 255, 255);
    
    const ratio = calculateContrastRatio(gray, white);
    
    // WCAG specifies this as approximately 4.48:1
    expect(ratio).toBeCloseTo(4.48, 1);
  });

  test('WCAG example: #767676 on white should be approximately 4.54:1 (passes AA)', () => {
    // This is the minimum gray that passes WCAG AA on white
    const gray = parseColor('#767676');
    const white = createColor(255, 255, 255);
    
    const ratio = calculateContrastRatio(gray, white);
    
    // Should be just above 4.5
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(meetsWcagAA(ratio, false)).toBe(true);
  });

  test('relative luminance of black should be 0', () => {
    const black = createColor(0, 0, 0);
    
    const luminance = calculateRelativeLuminance(black);
    
    expect(luminance).toBe(0);
  });

  test('relative luminance of white should be 1', () => {
    const white = createColor(255, 255, 255);
    
    const luminance = calculateRelativeLuminance(white);
    
    expect(luminance).toBe(1);
  });

  test('relative luminance of pure red should be approximately 0.2126', () => {
    const red = createColor(255, 0, 0);
    
    const luminance = calculateRelativeLuminance(red);
    
    // Pure red coefficient in WCAG formula
    expect(luminance).toBeCloseTo(0.2126, 4);
  });

  test('relative luminance of pure green should be approximately 0.7152', () => {
    const green = createColor(0, 255, 0);
    
    const luminance = calculateRelativeLuminance(green);
    
    // Pure green coefficient in WCAG formula
    expect(luminance).toBeCloseTo(0.7152, 4);
  });

  test('relative luminance of pure blue should be approximately 0.0722', () => {
    const blue = createColor(0, 0, 255);
    
    const luminance = calculateRelativeLuminance(blue);
    
    // Pure blue coefficient in WCAG formula
    expect(luminance).toBeCloseTo(0.0722, 4);
  });

  test('meetsWcagAA returns false for ratio below 4.5 on normal text', () => {
    expect(meetsWcagAA(4.4, false)).toBe(false);
    expect(meetsWcagAA(3.0, false)).toBe(false);
    expect(meetsWcagAA(1.0, false)).toBe(false);
  });

  test('meetsWcagAA returns true for ratio >= 4.5 on normal text', () => {
    expect(meetsWcagAA(4.5, false)).toBe(true);
    expect(meetsWcagAA(5.0, false)).toBe(true);
    expect(meetsWcagAA(21.0, false)).toBe(true);
  });

  test('meetsWcagAA returns true for ratio >= 3.0 on large text', () => {
    expect(meetsWcagAA(3.0, true)).toBe(true);
    expect(meetsWcagAA(4.0, true)).toBe(true);
  });

  test('meetsWcagAA returns false for ratio below 3.0 on large text', () => {
    expect(meetsWcagAA(2.9, true)).toBe(false);
  });

  test('meetsWcagAAA requires ratio >= 7.0 for normal text', () => {
    expect(meetsWcagAAA(6.9, false)).toBe(false);
    expect(meetsWcagAAA(7.0, false)).toBe(true);
    expect(meetsWcagAAA(21.0, false)).toBe(true);
  });

  test('meetsWcagAAA requires ratio >= 4.5 for large text', () => {
    expect(meetsWcagAAA(4.4, true)).toBe(false);
    expect(meetsWcagAAA(4.5, true)).toBe(true);
    expect(meetsWcagAAA(7.0, true)).toBe(true);
  });
});

describe('Config Model', () => {
  test('DEFAULT_CONFIG has expected structure', () => {
    expect(DEFAULT_CONFIG.viewports).toEqual(DEFAULT_VIEWPORTS);
    expect(DEFAULT_CONFIG.timeout).toBe(30000);
    expect(DEFAULT_CONFIG.thresholds.minFontSize).toBe(12);
    expect(DEFAULT_CONFIG.thresholds.minContrastRatio).toBe(4.5);
  });

  test('createConfig applies defaults', () => {
    const config = createConfig();
    expect(config.timeout).toBe(30000);
    expect(config.checks.layout).toBe(true);
  });

  test('createConfig merges overrides', () => {
    const config = createConfig({
      timeout: 60000,
      thresholds: { minFontSize: 14 }
    });
    expect(config.timeout).toBe(60000);
    expect(config.thresholds.minFontSize).toBe(14);
    expect(config.thresholds.minContrastRatio).toBe(4.5); // Default preserved
  });

  test('isValidConfig validates correctly', () => {
    expect(isValidConfig(DEFAULT_CONFIG)).toBe(true);
    expect(isValidConfig(createConfig())).toBe(true);
    expect(isValidConfig({ viewports: [], timeout: 1000 })).toBe(false);
    expect(isValidConfig(null)).toBe(false);
  });
});

describe('Report Model', () => {
  test('createReport creates empty report', () => {
    const report = createReport();
    expect(report.summary.totalIssues).toBe(0);
    expect(report.criticalIssues).toEqual([]);
    expect(report.generatedAt).toBeInstanceOf(Date);
  });

  test('categorizeIssues separates by severity', () => {
    const issues = [
      { severity: 'critical', type: 'overlap' },
      { severity: 'warning', type: 'contrast' },
      { severity: 'info', type: 'font-size' },
      { severity: 'critical', type: 'overflow' }
    ];

    const categorized = categorizeIssues(issues);
    expect(categorized.critical).toHaveLength(2);
    expect(categorized.warning).toHaveLength(1);
    expect(categorized.info).toHaveLength(1);
  });

  test('buildReport constructs full report', () => {
    const issues = [
      createIssue('overlap', 'critical', 'Overlap detected', 'Fix overlap', { selector: '.a' }),
      createIssue('contrast', 'warning', 'Low contrast', 'Increase contrast', { selector: '.b' })
    ];
    const screenshots = [];

    const report = buildReport(issues, screenshots, 1, 3);

    expect(report.summary.totalIssues).toBe(2);
    expect(report.summary.criticalCount).toBe(1);
    expect(report.summary.warningCount).toBe(1);
    expect(report.summary.pagesAnalyzed).toBe(1);
    expect(report.summary.viewportsChecked).toBe(3);
    expect(report.criticalIssues).toHaveLength(1);
    expect(report.warnings).toHaveLength(1);
  });

  test('isValidReport validates correctly', () => {
    const validReport = createReport();
    expect(isValidReport(validReport)).toBe(true);
    expect(isValidReport(null)).toBe(false);
    expect(isValidReport({})).toBe(false);
  });
});
