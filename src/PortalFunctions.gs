/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - PORTAL INTEGRATION FUNCTIONS
 * ============================================================================
 *
 * This module provides functions for integrating BOS data with Google Sites
 * and other portal/dashboard platforms.
 *
 * Features:
 * - Live data range exports for Sites embedding
 * - Auto-updating job lists
 * - Auto-updating inventory lists
 * - Auto-updating schedules
 * - Auto-updating policy library
 * - JSON data feeds for custom integrations
 *
 * USAGE:
 * - Deploy as web app to enable HTTP endpoints
 * - Embed sheet ranges directly in Google Sites
 * - Use doGet() for JSON API endpoints
 *
 * @version 1.0.0
 */

// ============================================================================
// WEB APP ENDPOINT
// ============================================================================

/**
 * Handles GET requests to the web app
 * Provides JSON data feeds for portal integration
 *
 * @param {Object} e - Request event object
 * @return {ContentService.TextOutput} JSON response
 */
function doGet(e) {
  try {
    const endpoint = e.parameter.endpoint || 'status';

    let response;

    switch (endpoint) {
      case 'jobs':
        response = getJobsList();
        break;

      case 'job':
        response = getJobDetails(e.parameter.jobNumber);
        break;

      case 'schedule':
        response = getScheduleData();
        break;

      case 'inventory':
        response = getInventoryData();
        break;

      case 'documents':
        response = getDocumentsList();
        break;

      case 'safety':
        response = getSafetyData();
        break;

      case 'kpis':
        response = getKPIData();
        break;

      case 'status':
      default:
        response = getSystemStatus();
        break;
    }

    return ContentService.createTextOutput(JSON.stringify(response))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    const errorResponse = {
      success: false,
      error: error.message
    };

    return ContentService.createTextOutput(JSON.stringify(errorResponse))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ============================================================================
// JOBS DATA FEEDS
// ============================================================================

/**
 * Gets list of all jobs for portal display
 *
 * @return {Object} Jobs data object
 */
function getJobsList() {
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);
  const data = jobHubSheet.getDataRange().getValues();

  const jobs = [];

  for (let i = 1; i < data.length; i++) {
    jobs.push({
      jobNumber: data[i][0],
      customer: data[i][1],
      address: data[i][2],
      startDate: formatDate(data[i][3]),
      description: data[i][4],
      status: data[i][5],
      folderUrl: extractUrlFromFormula(data[i][6]),
      sheetUrl: extractUrlFromFormula(data[i][7])
    });
  }

  return {
    success: true,
    count: jobs.length,
    jobs: jobs,
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Gets detailed information for a specific job
 *
 * @param {string} jobNumber - Job number
 * @return {Object} Job details object
 */
function getJobDetails(jobNumber) {
  if (!jobNumber) {
    return {success: false, error: 'Job number required'};
  }

  const jobSheetId = findJobSheetId(jobNumber);

  if (!jobSheetId) {
    return {success: false, error: 'Job not found'};
  }

  try {
    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const summarySheet = jobSheet.getSheetByName('Summary');

    const jobDetails = {
      jobNumber: jobNumber,
      revenue: parseFloat(summarySheet.getRange('C2').getValue()) || 0,
      labour: parseFloat(summarySheet.getRange('C3').getValue()) || 0,
      materials: parseFloat(summarySheet.getRange('C4').getValue()) || 0,
      expenses: parseFloat(summarySheet.getRange('C5').getValue()) || 0,
      netProfit: parseFloat(summarySheet.getRange('C6').getValue()) || 0
    };

    return {
      success: true,
      job: jobDetails,
      lastUpdated: new Date().toISOString()
    };

  } catch (e) {
    return {success: false, error: e.message};
  }
}

// ============================================================================
// SCHEDULE DATA FEED
// ============================================================================

/**
 * Gets schedule data for portal calendar
 *
 * @return {Object} Schedule data object
 */
function getScheduleData() {
  const scheduleSheet = getSheet(CONFIG.SHEETS.SCHEDULE);
  const data = scheduleSheet.getDataRange().getValues();

  const scheduleItems = [];

  for (let i = 1; i < data.length; i++) {
    scheduleItems.push({
      jobNumber: data[i][0],
      customer: data[i][1],
      location: data[i][2],
      startDate: formatDate(data[i][3]),
      status: data[i][4],
      assignedCrew: data[i][5] || 'Unassigned',
      endDate: data[i][6] ? formatDate(data[i][6]) : null,
      notes: data[i][7] || ''
    });
  }

  return {
    success: true,
    count: scheduleItems.length,
    schedule: scheduleItems,
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// INVENTORY DATA FEED
// ============================================================================

/**
 * Gets inventory data for portal display
 *
 * @return {Object} Inventory data object
 */
function getInventoryData() {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const data = inventorySheet.getDataRange().getValues();

  const inventory = [];
  let lowStockCount = 0;
  let totalValue = 0;

  for (let i = 1; i < data.length; i++) {
    const qty = parseFloat(data[i][2]) || 0;
    const unitCost = parseFloat(data[i][3]) || 0;
    const reorderPoint = parseFloat(data[i][6]) || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD;
    const value = qty * unitCost;

    totalValue += value;

    const isLowStock = qty <= reorderPoint;
    if (isLowStock) lowStockCount++;

    inventory.push({
      name: data[i][0],
      description: data[i][1] || '',
      quantity: qty,
      unitCost: unitCost,
      supplier: data[i][4] || '',
      reorderPoint: reorderPoint,
      category: data[i][7] || 'General',
      lowStock: isLowStock,
      value: value
    });
  }

  return {
    success: true,
    count: inventory.length,
    lowStockCount: lowStockCount,
    totalValue: totalValue,
    inventory: inventory,
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// DOCUMENTS DATA FEED
// ============================================================================

/**
 * Gets document library data for portal
 *
 * @return {Object} Documents data object
 */
function getDocumentsList() {
  const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);
  const data = docControlSheet.getDataRange().getValues();

  const documents = [];
  const byType = {};

  for (let i = 1; i < data.length; i++) {
    const docType = data[i][0];

    documents.push({
      type: docType,
      name: data[i][1],
      version: data[i][2],
      lastUpdated: formatDate(data[i][3]),
      updatedBy: data[i][4],
      url: data[i][5],
      status: data[i][6]
    });

    byType[docType] = (byType[docType] || 0) + 1;
  }

  return {
    success: true,
    count: documents.length,
    byType: byType,
    documents: documents,
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// SAFETY DATA FEED
// ============================================================================

/**
 * Gets safety data for portal
 *
 * @return {Object} Safety data object
 */
function getSafetyData() {
  const safetyLogSheet = getSheet(CONFIG.SHEETS.SAFETY_LOG);
  const data = safetyLogSheet.getDataRange().getValues();

  const incidents = [];
  let openIncidents = 0;
  let highSeverityCount = 0;

  for (let i = 1; i < data.length; i++) {
    const severity = data[i][6];
    const status = data[i][9];

    if (status === 'Open') openIncidents++;
    if (severity === 'High') highSeverityCount++;

    incidents.push({
      safetyId: data[i][0],
      date: formatDate(data[i][1]),
      type: data[i][2],
      jobNumber: data[i][3],
      location: data[i][4],
      description: data[i][5],
      severity: severity,
      status: status
    });
  }

  return {
    success: true,
    totalIncidents: incidents.length,
    openIncidents: openIncidents,
    highSeverityCount: highSeverityCount,
    incidents: incidents.slice(-20), // Last 20 incidents
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// KPI DATA FEED
// ============================================================================

/**
 * Gets KPI data for portal dashboard
 *
 * @return {Object} KPI data object
 */
function getKPIData() {
  // Update all dashboards first to ensure fresh data
  updateKPIDashboard();

  const kpiDashboard = getSheet(CONFIG.SHEETS.KPI_DASHBOARD);

  const kpis = {
    jobs: {
      total: parseFloat(kpiDashboard.getRange('B2').getValue()) || 0,
      open: parseFloat(kpiDashboard.getRange('B3').getValue()) || 0,
      closed: parseFloat(kpiDashboard.getRange('B4').getValue()) || 0
    },
    financial: {
      revenue: parseFloat(kpiDashboard.getRange('B5').getValue()) || 0,
      profit: parseFloat(kpiDashboard.getRange('B6').getValue()) || 0,
      profitMargin: parseFloat(kpiDashboard.getRange('B7').getValue()) || 0
    },
    lastUpdated: formatDate(kpiDashboard.getRange('B8').getValue())
  };

  return {
    success: true,
    kpis: kpis,
    lastUpdated: new Date().toISOString()
  };
}

// ============================================================================
// SYSTEM STATUS
// ============================================================================

/**
 * Gets overall system status
 *
 * @return {Object} System status object
 */
function getSystemStatus() {
  return {
    success: true,
    status: 'operational',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    endpoints: [
      '/exec?endpoint=jobs',
      '/exec?endpoint=job&jobNumber=JOB-2025-0001',
      '/exec?endpoint=schedule',
      '/exec?endpoint=inventory',
      '/exec?endpoint=documents',
      '/exec?endpoint=safety',
      '/exec?endpoint=kpis',
      '/exec?endpoint=status'
    ]
  };
}

// ============================================================================
// GOOGLE SITES EMBED FUNCTIONS
// ============================================================================

/**
 * Prepares a data range for Google Sites embedding
 * Returns the sheet URL and range reference
 *
 * @param {string} sheetName - Name of the sheet
 * @param {string} range - Range to embed (e.g., 'A1:E50')
 * @return {Object} Embed information
 */
function prepareSheetEmbed(sheetName, range) {
  const ss = getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    return {success: false, error: 'Sheet not found'};
  }

  const sheetId = sheet.getSheetId();
  const spreadsheetUrl = ss.getUrl();

  return {
    success: true,
    spreadsheetUrl: spreadsheetUrl,
    sheetId: sheetId,
    range: range,
    embedUrl: `${spreadsheetUrl}#gid=${sheetId}&range=${range}`
  };
}

/**
 * Gets embed URLs for common portal views
 *
 * @return {Object} Embed URLs object
 */
function getPortalEmbedUrls() {
  return {
    jobList: prepareSheetEmbed(CONFIG.SHEETS.JOB_HUB, 'A1:H100'),
    schedule: prepareSheetEmbed(CONFIG.SHEETS.SCHEDULE, 'A1:H100'),
    inventory: prepareSheetEmbed(CONFIG.SHEETS.INVENTORY, 'A1:I100'),
    documents: prepareSheetEmbed(CONFIG.SHEETS.DOCUMENT_CONTROL, 'A1:I100'),
    kpiDashboard: prepareSheetEmbed(CONFIG.SHEETS.KPI_DASHBOARD, 'A1:B10'),
    safetyLog: prepareSheetEmbed(CONFIG.SHEETS.SAFETY_LOG, 'A1:L50')
  };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Extracts URL from HYPERLINK formula
 *
 * @param {string} formulaOrUrl - Formula or direct URL
 * @return {string} Extracted URL
 */
function extractUrlFromFormula(formulaOrUrl) {
  if (!formulaOrUrl) return '';

  const urlMatch = formulaOrUrl.toString().match(/https?:\/\/[^\s"]+/);
  return urlMatch ? urlMatch[0] : '';
}

/**
 * Filters data by date range
 *
 * @param {Array} data - Data array
 * @param {number} dateColumn - Column index containing date
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @return {Array} Filtered data
 */
function filterByDateRange(data, dateColumn, startDate, endDate) {
  return data.filter(function(row) {
    const rowDate = new Date(row[dateColumn]);
    return rowDate >= startDate && rowDate <= endDate;
  });
}

// ============================================================================
// PORTAL REFRESH FUNCTIONS
// ============================================================================

/**
 * Refreshes all portal data
 * Run this on a schedule to keep portal data current
 */
function refreshPortalData() {
  logEvent('Refreshing portal data', 'INFO');

  // Update all dashboards
  updateAllDashboards();

  // Could trigger any additional portal-specific updates here

  logEvent('Portal data refresh complete', 'INFO');
}

/**
 * Creates a custom menu in the spreadsheet for portal functions
 */
function createPortalMenu() {
  const ui = SpreadsheetApp.getUi();

  ui.createMenu('🌐 Portal')
    .addItem('Refresh Portal Data', 'refreshPortalData')
    .addItem('Get Embed URLs', 'showEmbedUrls')
    .addItem('Test API Endpoint', 'testApiEndpoint')
    .addToUi();
}

/**
 * Shows embed URLs in a dialog
 */
function showEmbedUrls() {
  const embedUrls = getPortalEmbedUrls();

  let html = '<h3>Google Sites Embed URLs</h3>';

  Object.keys(embedUrls).forEach(function(key) {
    const embed = embedUrls[key];
    if (embed.success) {
      html += `<p><strong>${key}:</strong><br>`;
      html += `<input type="text" value="${embed.embedUrl}" style="width:100%" readonly></p>`;
    }
  });

  const htmlOutput = HtmlService.createHtmlOutput(html)
    .setWidth(600)
    .setHeight(400);

  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Portal Embed URLs');
}

/**
 * Tests API endpoint
 */
function testApiEndpoint() {
  const ui = SpreadsheetApp.getUi();

  const webAppUrl = ScriptApp.getService().getUrl();

  ui.alert('API Endpoint URL', `Your API endpoint:\n\n${webAppUrl}\n\nExample:\n${webAppUrl}?endpoint=jobs`, ui.ButtonSet.OK);
}

// ============================================================================
// ON OPEN TRIGGER
// ============================================================================

/**
 * Creates custom menu when spreadsheet opens
 */
function onOpen() {
  createPortalMenu();
}
