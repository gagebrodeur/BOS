/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - CORE CONFIGURATION & UTILITIES
 * ============================================================================
 *
 * This file contains all core configuration settings and utility functions
 * used throughout the BOS automation system.
 *
 * SETUP INSTRUCTIONS:
 * 1. Update all configuration values in the CONFIG object below
 * 2. Set your folder IDs, email addresses, and other settings
 * 3. Do not modify utility functions unless necessary
 *
 * @version 1.0.0
 * @author BOS Development Team
 */

// ============================================================================
// CORE CONFIGURATION
// ============================================================================

const CONFIG = {
  // Google Drive Folder IDs
  FOLDERS: {
    MASTER_JOBS_FOLDER_ID: 'YOUR_MASTER_JOBS_FOLDER_ID',  // Main folder for all job folders
    MASTER_TEMPLATES_FOLDER_ID: 'YOUR_TEMPLATES_FOLDER_ID',  // Folder containing templates
    JOB_SHEET_TEMPLATE_ID: 'YOUR_JOB_SHEET_TEMPLATE_ID',  // Template Google Sheet for jobs
    DOCUMENT_CONTROL_FOLDER_ID: 'YOUR_DOC_CONTROL_FOLDER_ID',  // SOPs and policies folder
  },

  // Sheet Names (within the main BOS spreadsheet)
  SHEETS: {
    JOB_HUB: 'Job Hub',
    INVOICES: 'Invoices',
    ALL_INVOICES: 'All Invoices',
    EXPENSES: 'Expenses',
    TIMESHEETS: 'Timesheets',
    PAYROLL: 'Payroll',
    MATERIALS: 'Materials',
    INVENTORY: 'Inventory',
    SAFETY_LOG: 'Safety Log',
    SCHEDULE: 'Schedule',
    REVENUE_DASHBOARD: 'Revenue Dashboard',
    EXPENSE_DASHBOARD: 'Expense Dashboard',
    JOB_COSTING_DASHBOARD: 'Job Costing Dashboard',
    LABOUR_DASHBOARD: 'Labour Dashboard',
    MATERIALS_DASHBOARD: 'Materials Dashboard',
    CASHFLOW_DASHBOARD: 'Cashflow Dashboard',
    KPI_DASHBOARD: 'KPI Dashboard',
    SAFETY_DASHBOARD: 'Safety Dashboard',
    DOCUMENT_CONTROL: 'Document Control',
  },

  // Email Configuration
  EMAIL: {
    ADMIN_EMAIL: 'admin@yourcompany.com',
    SAFETY_MANAGER_EMAIL: 'safety@yourcompany.com',
    FINANCE_EMAIL: 'finance@yourcompany.com',
    NOTIFICATION_FROM_NAME: 'BOS Automation System',
  },

  // Payroll Configuration
  PAYROLL: {
    DEFAULT_HOURLY_RATE: 35.00,  // Default hourly rate in dollars
    OVERTIME_MULTIPLIER: 1.5,
    OVERTIME_THRESHOLD: 40,  // Hours per week before overtime kicks in
  },

  // Inventory Configuration
  INVENTORY: {
    LOW_STOCK_THRESHOLD: 10,  // Minimum quantity before low stock alert
    AUTO_PURCHASE_THRESHOLD: 5,  // Quantity that triggers auto-purchase list
  },

  // Job Folder Structure
  JOB_SUBFOLDERS: [
    '01 Quotes',
    '02 Invoices',
    '03 Expenses & Receipts',
    '04 Photos',
    '05 Materials',
    '06 Safety Forms',
    '07 Reports',
    '08 Misc'
  ],

  // Safety Form Configuration
  SAFETY: {
    FORM_TYPES: ['JHA', 'FLHA', 'Incident Report', 'Near Miss', 'Safety Inspection'],
    AUTO_EMAIL_ON_INCIDENT: true,
  },

  // Document Control
  DOCUMENT_CONTROL: {
    NAMING_CONVENTION: '{DOC_TYPE} - {NAME} - v{VERSION}',
    ARCHIVE_FOLDER_NAME: 'Archive',
    VERSION_INCREMENT: 0.1,  // How much to increment version by
  },
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Gets the active BOS spreadsheet
 * @return {Spreadsheet} The active spreadsheet
 */
function getActiveSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Gets a specific sheet by name
 * @param {string} sheetName - Name of the sheet to retrieve
 * @return {Sheet} The requested sheet
 */
function getSheet(sheetName) {
  const ss = getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found. Please create this sheet first.`);
  }

  return sheet;
}

/**
 * Logs an event to the system log
 * @param {string} message - Message to log
 * @param {string} severity - Severity level: INFO, WARNING, ERROR
 */
function logEvent(message, severity = 'INFO') {
  const timestamp = new Date();
  console.log(`[${severity}] ${timestamp}: ${message}`);

  // Could be extended to write to a dedicated log sheet
  try {
    const logSheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('System Log');
    if (logSheet) {
      logSheet.appendRow([timestamp, severity, message]);
    }
  } catch (e) {
    // If System Log sheet doesn't exist, just console log
    console.log('System Log sheet not found - logging to console only');
  }
}

/**
 * Sends an email notification
 * @param {string} recipient - Email address of recipient
 * @param {string} subject - Email subject
 * @param {string} body - Email body
 * @param {Object} options - Additional email options
 */
function sendEmail(recipient, subject, body, options = {}) {
  try {
    const emailOptions = {
      name: CONFIG.EMAIL.NOTIFICATION_FROM_NAME,
      ...options
    };

    MailApp.sendEmail(recipient, subject, body, emailOptions);
    logEvent(`Email sent to ${recipient}: ${subject}`, 'INFO');
  } catch (e) {
    logEvent(`Failed to send email to ${recipient}: ${e.message}`, 'ERROR');
  }
}

/**
 * Gets the next available row in a sheet (first empty row)
 * @param {Sheet} sheet - The sheet to check
 * @return {number} The next available row number
 */
function getNextAvailableRow(sheet) {
  const lastRow = sheet.getLastRow();
  return lastRow + 1;
}

/**
 * Generates a unique job number
 * Format: JOB-YYYY-XXXX (e.g., JOB-2025-0001)
 * @return {string} The generated job number
 */
function generateJobNumber() {
  const year = new Date().getFullYear();
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);

  // Count existing jobs for this year
  const data = jobHubSheet.getDataRange().getValues();
  let maxJobNum = 0;

  for (let i = 1; i < data.length; i++) {
    const jobNum = data[i][0]; // Assuming job number is in first column
    if (jobNum && typeof jobNum === 'string' && jobNum.includes(year)) {
      const numPart = parseInt(jobNum.split('-')[2]);
      if (numPart > maxJobNum) {
        maxJobNum = numPart;
      }
    }
  }

  const newNum = (maxJobNum + 1).toString().padStart(4, '0');
  return `JOB-${year}-${newNum}`;
}

/**
 * Formats currency for display
 * @param {number} amount - Amount to format
 * @return {string} Formatted currency string
 */
function formatCurrency(amount) {
  return `$${parseFloat(amount).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,')}`;
}

/**
 * Formats date for display
 * @param {Date} date - Date to format
 * @return {string} Formatted date string
 */
function formatDate(date) {
  if (!(date instanceof Date)) {
    date = new Date(date);
  }
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

/**
 * Gets a folder by ID, creates it if it doesn't exist
 * @param {string} folderId - The folder ID
 * @return {Folder} The folder object
 */
function getFolder(folderId) {
  try {
    return DriveApp.getFolderById(folderId);
  } catch (e) {
    logEvent(`Failed to get folder ${folderId}: ${e.message}`, 'ERROR');
    throw new Error(`Folder not found: ${folderId}. Please check your configuration.`);
  }
}

/**
 * Creates a folder with a specific name in a parent folder
 * @param {string} folderName - Name of the folder to create
 * @param {Folder} parentFolder - Parent folder object
 * @return {Folder} The created folder
 */
function createFolder(folderName, parentFolder) {
  try {
    const folder = parentFolder.createFolder(folderName);
    logEvent(`Created folder: ${folderName}`, 'INFO');
    return folder;
  } catch (e) {
    logEvent(`Failed to create folder ${folderName}: ${e.message}`, 'ERROR');
    throw e;
  }
}

/**
 * Copies a Google Sheet template
 * @param {string} templateId - ID of the template sheet
 * @param {string} newName - Name for the new sheet
 * @param {Folder} destinationFolder - Folder to place the copy
 * @return {File} The copied file
 */
function copyTemplate(templateId, newName, destinationFolder) {
  try {
    const template = DriveApp.getFileById(templateId);
    const copy = template.makeCopy(newName, destinationFolder);
    logEvent(`Created copy of template: ${newName}`, 'INFO');
    return copy;
  } catch (e) {
    logEvent(`Failed to copy template ${templateId}: ${e.message}`, 'ERROR');
    throw e;
  }
}

/**
 * Finds a row in a sheet based on a search value in a specific column
 * @param {Sheet} sheet - The sheet to search
 * @param {number} column - The column number to search (1-indexed)
 * @param {*} searchValue - The value to search for
 * @return {number|null} The row number if found, null otherwise
 */
function findRowByValue(sheet, column, searchValue) {
  const data = sheet.getDataRange().getValues();

  for (let i = 0; i < data.length; i++) {
    if (data[i][column - 1] === searchValue) {
      return i + 1; // Return 1-indexed row number
    }
  }

  return null;
}

/**
 * Updates a cell value in a sheet
 * @param {Sheet} sheet - The sheet to update
 * @param {number} row - Row number (1-indexed)
 * @param {number} col - Column number (1-indexed)
 * @param {*} value - Value to set
 */
function updateCell(sheet, row, col, value) {
  sheet.getRange(row, col).setValue(value);
}

/**
 * Gets column letter from column number
 * @param {number} column - Column number (1-indexed)
 * @return {string} Column letter (e.g., 'A', 'B', 'AA')
 */
function getColumnLetter(column) {
  let temp;
  let letter = '';
  while (column > 0) {
    temp = (column - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    column = (column - temp - 1) / 26;
  }
  return letter;
}

/**
 * Validates email address format
 * @param {string} email - Email address to validate
 * @return {boolean} True if valid, false otherwise
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Gets current user's email
 * @return {string} User's email address
 */
function getCurrentUserEmail() {
  return Session.getActiveUser().getEmail();
}

/**
 * Pauses execution for a specified time (useful for avoiding rate limits)
 * @param {number} milliseconds - Time to pause in milliseconds
 */
function pause(milliseconds) {
  Utilities.sleep(milliseconds);
}

/**
 * Test function to verify configuration
 * Run this after setting up CONFIG to ensure everything is accessible
 */
function testConfiguration() {
  const results = [];

  // Test folder access
  try {
    getFolder(CONFIG.FOLDERS.MASTER_JOBS_FOLDER_ID);
    results.push('✓ Master Jobs Folder: OK');
  } catch (e) {
    results.push('✗ Master Jobs Folder: FAILED - ' + e.message);
  }

  // Test sheet access
  try {
    getSheet(CONFIG.SHEETS.JOB_HUB);
    results.push('✓ Job Hub Sheet: OK');
  } catch (e) {
    results.push('✗ Job Hub Sheet: FAILED - ' + e.message);
  }

  // Test email configuration
  if (isValidEmail(CONFIG.EMAIL.ADMIN_EMAIL)) {
    results.push('✓ Admin Email: OK');
  } else {
    results.push('✗ Admin Email: INVALID FORMAT');
  }

  // Display results
  const ui = SpreadsheetApp.getUi();
  ui.alert('Configuration Test Results', results.join('\n'), ui.ButtonSet.OK);

  return results;
}
