/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - INVOICE AUTOMATION
 * ============================================================================
 *
 * This module handles all invoice automation including:
 * - Processing new invoices from the Invoices sheet
 * - Pushing to All Invoices master log
 * - Auto-logging revenue to job sheets
 * - Updating revenue dashboards
 * - Updating job costing summary
 * - Managing accounts receivable
 * - Moving invoice PDFs to job folders
 *
 * TRIGGER REQUIRED:
 * - onEdit trigger for Invoices sheet
 * - OR manual execution of processInvoice() function
 *
 * @version 1.0.0
 */

// ============================================================================
// MAIN INVOICE PROCESSING FUNCTION
// ============================================================================

/**
 * Processes a new invoice entry
 * Main entry point for invoice automation
 *
 * @param {number} row - Row number in Invoices sheet where invoice was added
 */
function processInvoice(row) {
  try {
    logEvent('Processing invoice from row ' + row, 'INFO');

    const invoiceSheet = getSheet(CONFIG.SHEETS.INVOICES);
    const rowData = invoiceSheet.getRange(row, 1, 1, invoiceSheet.getLastColumn()).getValues()[0];

    // Extract invoice data (adjust indices based on your sheet structure)
    const invoiceData = {
      invoiceNumber: rowData[0] || generateInvoiceNumber(),
      jobNumber: rowData[1] || '',
      date: rowData[2] || new Date(),
      customerName: rowData[3] || '',
      description: rowData[4] || '',
      amount: parseFloat(rowData[5]) || 0,
      status: rowData[6] || 'Sent',
      dueDate: rowData[7] || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      pdfFileId: rowData[8] || '',
      row: row
    };

    // Validate required fields
    if (!invoiceData.jobNumber || !invoiceData.amount) {
      throw new Error('Job Number and Amount are required fields');
    }

    // Update invoice number if auto-generated
    if (!rowData[0]) {
      updateCell(invoiceSheet, row, 1, invoiceData.invoiceNumber);
    }

    // Push to All Invoices sheet
    addToAllInvoices(invoiceData);

    // Update job sheet with revenue
    updateJobRevenue(invoiceData);

    // Update dashboards
    updateRevenueDashboard();
    updateJobCostingDashboard(invoiceData.jobNumber);
    updateAccountsReceivable();

    // Move PDF to job folder if provided
    if (invoiceData.pdfFileId) {
      moveInvoicePdfToJobFolder(invoiceData);
    }

    // Mark as processed
    const processedColumn = invoiceSheet.getLastColumn() + 1;
    updateCell(invoiceSheet, row, processedColumn, 'Processed');
    updateCell(invoiceSheet, row, processedColumn + 1, new Date());

    logEvent(`Invoice processed successfully: ${invoiceData.invoiceNumber}`, 'INFO');

    return {
      success: true,
      invoiceNumber: invoiceData.invoiceNumber
    };

  } catch (e) {
    logEvent(`Error processing invoice: ${e.message}`, 'ERROR');
    SpreadsheetApp.getUi().alert('Error processing invoice: ' + e.message);
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// INVOICE NUMBER GENERATION
// ============================================================================

/**
 * Generates a unique invoice number
 * Format: INV-YYYY-XXXX (e.g., INV-2025-0001)
 *
 * @return {string} Generated invoice number
 */
function generateInvoiceNumber() {
  const year = new Date().getFullYear();
  const allInvoicesSheet = getSheet(CONFIG.SHEETS.ALL_INVOICES);

  // Count existing invoices for this year
  const data = allInvoicesSheet.getDataRange().getValues();
  let maxInvNum = 0;

  for (let i = 1; i < data.length; i++) {
    const invNum = data[i][0];
    if (invNum && typeof invNum === 'string' && invNum.includes(year)) {
      const numPart = parseInt(invNum.split('-')[2]);
      if (numPart > maxInvNum) {
        maxInvNum = numPart;
      }
    }
  }

  const newNum = (maxInvNum + 1).toString().padStart(4, '0');
  return `INV-${year}-${newNum}`;
}

// ============================================================================
// ALL INVOICES MASTER LOG
// ============================================================================

/**
 * Adds invoice to the All Invoices master sheet
 *
 * @param {Object} invoiceData - Invoice information object
 */
function addToAllInvoices(invoiceData) {
  const allInvoicesSheet = getSheet(CONFIG.SHEETS.ALL_INVOICES);
  const nextRow = getNextAvailableRow(allInvoicesSheet);

  const invoiceRow = [
    invoiceData.invoiceNumber,
    invoiceData.jobNumber,
    invoiceData.date,
    invoiceData.customerName,
    invoiceData.description,
    invoiceData.amount,
    invoiceData.status,
    invoiceData.dueDate,
    '', // Paid date (empty initially)
    '', // Payment method
    new Date(), // Logged date
    getCurrentUserEmail() // Logged by
  ];

  allInvoicesSheet.getRange(nextRow, 1, 1, invoiceRow.length).setValues([invoiceRow]);

  logEvent(`Added invoice to All Invoices: ${invoiceData.invoiceNumber}`, 'INFO');
}

// ============================================================================
// JOB SHEET REVENUE UPDATE
// ============================================================================

/**
 * Updates the job sheet with revenue from invoice
 *
 * @param {Object} invoiceData - Invoice information object
 */
function updateJobRevenue(invoiceData) {
  try {
    // Find the job sheet
    const jobSheetId = findJobSheetId(invoiceData.jobNumber);

    if (!jobSheetId) {
      logEvent(`Job sheet not found for job: ${invoiceData.jobNumber}`, 'WARNING');
      return;
    }

    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const revenueSheet = jobSheet.getSheetByName('Revenue');

    if (!revenueSheet) {
      logEvent(`Revenue sheet not found in job: ${invoiceData.jobNumber}`, 'WARNING');
      return;
    }

    // Add revenue entry
    const nextRow = getNextAvailableRow(revenueSheet);
    const revenueRow = [
      invoiceData.date,
      invoiceData.invoiceNumber,
      invoiceData.description,
      invoiceData.amount,
      invoiceData.status,
      `Due: ${formatDate(invoiceData.dueDate)}`
    ];

    revenueSheet.getRange(nextRow, 1, 1, revenueRow.length).setValues([revenueRow]);

    // Update summary
    updateJobSummary(jobSheet, invoiceData.jobNumber);

    logEvent(`Updated job sheet revenue for: ${invoiceData.jobNumber}`, 'INFO');

  } catch (e) {
    logEvent(`Error updating job revenue: ${e.message}`, 'ERROR');
  }
}

/**
 * Finds the job sheet ID for a given job number
 *
 * @param {string} jobNumber - Job number to find
 * @return {string|null} Job sheet ID or null if not found
 */
function findJobSheetId(jobNumber) {
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);
  const data = jobHubSheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === jobNumber) {
      // Extract sheet ID from hyperlink in column H (adjust as needed)
      const sheetLink = data[i][7];
      if (sheetLink && typeof sheetLink === 'string') {
        const match = sheetLink.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
        if (match) {
          return match[1];
        }
      }
    }
  }

  return null;
}

/**
 * Updates the summary sheet in a job spreadsheet
 *
 * @param {Spreadsheet} jobSheet - The job spreadsheet
 * @param {string} jobNumber - Job number
 */
function updateJobSummary(jobSheet, jobNumber) {
  const summarySheet = jobSheet.getSheetByName('Summary');
  if (!summarySheet) return;

  // Calculate totals from each cost sheet
  const revenue = sumSheetColumn(jobSheet.getSheetByName('Revenue'), 4); // Column D
  const labour = sumSheetColumn(jobSheet.getSheetByName('Labour'), 5); // Column E
  const materials = sumSheetColumn(jobSheet.getSheetByName('Materials'), 5); // Column E
  const expenses = sumSheetColumn(jobSheet.getSheetByName('Expenses'), 4); // Column D

  // Update summary values
  summarySheet.getRange('C2').setValue(revenue); // Revenue actual
  summarySheet.getRange('C3').setValue(labour); // Labour actual
  summarySheet.getRange('C4').setValue(materials); // Materials actual
  summarySheet.getRange('C5').setValue(expenses); // Expenses actual

  // Calculate net profit
  const netProfit = revenue - labour - materials - expenses;
  summarySheet.getRange('C6').setValue(netProfit);

  logEvent(`Updated summary for job: ${jobNumber}`, 'INFO');
}

/**
 * Sums a column in a sheet (skipping header row)
 *
 * @param {Sheet} sheet - The sheet to sum
 * @param {number} column - Column number to sum
 * @return {number} Sum of column values
 */
function sumSheetColumn(sheet, column) {
  if (!sheet) return 0;

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0; // Only header row

  const values = sheet.getRange(2, column, lastRow - 1, 1).getValues();
  let sum = 0;

  values.forEach(function(row) {
    const val = parseFloat(row[0]);
    if (!isNaN(val)) {
      sum += val;
    }
  });

  return sum;
}

// ============================================================================
// PDF MANAGEMENT
// ============================================================================

/**
 * Moves invoice PDF to the job's invoices folder
 *
 * @param {Object} invoiceData - Invoice information object
 */
function moveInvoicePdfToJobFolder(invoiceData) {
  try {
    const pdfFile = DriveApp.getFileById(invoiceData.pdfFileId);
    const jobFolderUrl = getJobFolderUrl(invoiceData.jobNumber);

    if (!jobFolderUrl) {
      logEvent(`Job folder not found for: ${invoiceData.jobNumber}`, 'WARNING');
      return;
    }

    // Extract folder ID from URL
    const folderId = jobFolderUrl.match(/folders\/([a-zA-Z0-9-_]+)/)[1];
    const jobFolder = DriveApp.getFolderById(folderId);

    // Find the "02 Invoices" subfolder
    const invoicesFolder = getSubfolder(jobFolder, '02 Invoices');

    if (invoicesFolder) {
      // Create a copy in the invoices folder
      pdfFile.makeCopy(`${invoiceData.invoiceNumber} - ${invoiceData.description}`, invoicesFolder);
      logEvent(`Moved invoice PDF to job folder: ${invoiceData.invoiceNumber}`, 'INFO');
    }

  } catch (e) {
    logEvent(`Error moving invoice PDF: ${e.message}`, 'ERROR');
  }
}

/**
 * Gets job folder URL from Job Hub
 *
 * @param {string} jobNumber - Job number
 * @return {string|null} Folder URL or null if not found
 */
function getJobFolderUrl(jobNumber) {
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);
  const data = jobHubSheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === jobNumber) {
      const folderLink = data[i][6]; // Column G
      if (folderLink && typeof folderLink === 'string') {
        const match = folderLink.match(/https:\/\/drive\.google\.com\/[^\s"]+/);
        if (match) {
          return match[0];
        }
      }
    }
  }

  return null;
}

/**
 * Gets a subfolder by name
 *
 * @param {Folder} parentFolder - Parent folder
 * @param {string} subfolderName - Name of subfolder to find
 * @return {Folder|null} Subfolder or null if not found
 */
function getSubfolder(parentFolder, subfolderName) {
  const folders = parentFolder.getFoldersByName(subfolderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return null;
}

// ============================================================================
// ACCOUNTS RECEIVABLE UPDATES
// ============================================================================

/**
 * Updates the Accounts Receivable total
 * Calculates sum of all unpaid invoices
 */
function updateAccountsReceivable() {
  try {
    const allInvoicesSheet = getSheet(CONFIG.SHEETS.ALL_INVOICES);
    const data = allInvoicesSheet.getDataRange().getValues();

    let totalAR = 0;
    let overdueAR = 0;
    const today = new Date();

    for (let i = 1; i < data.length; i++) {
      const status = data[i][6]; // Status column
      const amount = parseFloat(data[i][5]); // Amount column
      const dueDate = new Date(data[i][7]); // Due date column

      if (status !== 'Paid' && !isNaN(amount)) {
        totalAR += amount;

        if (dueDate < today) {
          overdueAR += amount;
        }
      }
    }

    // Update dashboard (adjust location as needed)
    const revenueDashboard = getSheet(CONFIG.SHEETS.REVENUE_DASHBOARD);
    revenueDashboard.getRange('B5').setValue(totalAR); // Total AR
    revenueDashboard.getRange('B6').setValue(overdueAR); // Overdue AR

    logEvent(`Updated Accounts Receivable: Total ${formatCurrency(totalAR)}, Overdue ${formatCurrency(overdueAR)}`, 'INFO');

  } catch (e) {
    logEvent(`Error updating accounts receivable: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// TRIGGER HANDLERS
// ============================================================================

/**
 * onEdit trigger handler for Invoices sheet
 * Automatically processes invoice when a new row is added
 *
 * @param {Object} e - The edit event object
 */
function onInvoiceEdit(e) {
  if (!e) return;

  const sheet = e.range.getSheet();

  // Only run on Invoices sheet
  if (sheet.getName() !== CONFIG.SHEETS.INVOICES) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();

  // Trigger when job number (column 2) is entered
  if (col !== 2 || row === 1) return;

  // Check if already processed
  const lastCol = sheet.getLastColumn();
  const processedFlag = sheet.getRange(row, lastCol).getValue();

  if (processedFlag === 'Processed') return;

  // Small delay
  Utilities.sleep(1000);

  // Process invoice
  processInvoice(row);
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Processes invoice from currently selected row
 */
function processInvoiceFromSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.INVOICES) {
    SpreadsheetApp.getUi().alert('Please select a row in the Invoices sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();

  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot process invoice from header row');
    return;
  }

  const result = processInvoice(row);

  if (result.success) {
    SpreadsheetApp.getUi().alert(`Invoice ${result.invoiceNumber} processed successfully!`);
  }
}

/**
 * Reprocesses all invoices (use with caution)
 */
function reprocessAllInvoices() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.alert('Reprocess All Invoices', 'This will reprocess all invoices. Continue?', ui.ButtonSet.YES_NO);

  if (response !== ui.Button.YES) return;

  const invoiceSheet = getSheet(CONFIG.SHEETS.INVOICES);
  const lastRow = invoiceSheet.getLastRow();

  for (let i = 2; i <= lastRow; i++) {
    try {
      processInvoice(i);
    } catch (e) {
      logEvent(`Error reprocessing row ${i}: ${e.message}`, 'ERROR');
    }
  }

  ui.alert('Reprocessing complete');
}
