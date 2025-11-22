/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - EXPENSE AUTOMATION
 * ============================================================================
 *
 * This module handles all expense automation including:
 * - Routing expenses to correct jobs
 * - Adding expenses to job cost tables
 * - Updating job costing dashboard
 * - Updating expense dashboard
 * - Moving receipt files to job folders
 * - Expense categorization and reporting
 *
 * TRIGGER REQUIRED:
 * - onEdit trigger for Expenses sheet
 * - OR manual execution of processExpense() function
 *
 * @version 1.0.0
 */

// ============================================================================
// EXPENSE CATEGORIES
// ============================================================================

const EXPENSE_CATEGORIES = {
  MATERIALS: 'Materials',
  EQUIPMENT: 'Equipment Rental',
  SUBCONTRACTOR: 'Subcontractor',
  PERMITS: 'Permits & Fees',
  TRAVEL: 'Travel',
  FUEL: 'Fuel',
  TOOLS: 'Tools & Supplies',
  INSURANCE: 'Insurance',
  UTILITIES: 'Utilities',
  OFFICE: 'Office Supplies',
  PROFESSIONAL: 'Professional Services',
  MISC: 'Miscellaneous'
};

// ============================================================================
// MAIN EXPENSE PROCESSING FUNCTION
// ============================================================================

/**
 * Processes a new expense entry
 * Main entry point for expense automation
 *
 * @param {number} row - Row number in Expenses sheet where expense was added
 */
function processExpense(row) {
  try {
    logEvent('Processing expense from row ' + row, 'INFO');

    const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);
    const rowData = expenseSheet.getRange(row, 1, 1, expenseSheet.getLastColumn()).getValues()[0];

    // Extract expense data (adjust indices based on your sheet structure)
    const expenseData = {
      expenseId: rowData[0] || generateExpenseId(),
      jobNumber: rowData[1] || '',
      date: rowData[2] || new Date(),
      category: rowData[3] || EXPENSE_CATEGORIES.MISC,
      description: rowData[4] || '',
      amount: parseFloat(rowData[5]) || 0,
      vendor: rowData[6] || '',
      paymentMethod: rowData[7] || '',
      receiptFileId: rowData[8] || '',
      notes: rowData[9] || '',
      row: row
    };

    // Validate required fields
    if (!expenseData.jobNumber || !expenseData.amount) {
      throw new Error('Job Number and Amount are required fields');
    }

    // Update expense ID if auto-generated
    if (!rowData[0]) {
      updateCell(expenseSheet, row, 1, expenseData.expenseId);
    }

    // Route expense to job
    addExpenseToJob(expenseData);

    // Update dashboards
    updateExpenseDashboard();
    updateJobCostingDashboard(expenseData.jobNumber);

    // Move receipt to job folder if provided
    if (expenseData.receiptFileId) {
      moveReceiptToJobFolder(expenseData);
    }

    // Mark as processed
    const processedColumn = expenseSheet.getLastColumn() + 1;
    updateCell(expenseSheet, row, processedColumn, 'Processed');
    updateCell(expenseSheet, row, processedColumn + 1, new Date());

    logEvent(`Expense processed successfully: ${expenseData.expenseId}`, 'INFO');

    return {
      success: true,
      expenseId: expenseData.expenseId
    };

  } catch (e) {
    logEvent(`Error processing expense: ${e.message}`, 'ERROR');
    SpreadsheetApp.getUi().alert('Error processing expense: ' + e.message);
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// EXPENSE ID GENERATION
// ============================================================================

/**
 * Generates a unique expense ID
 * Format: EXP-YYYY-XXXX (e.g., EXP-2025-0001)
 *
 * @return {string} Generated expense ID
 */
function generateExpenseId() {
  const year = new Date().getFullYear();
  const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);

  const data = expenseSheet.getDataRange().getValues();
  let maxExpNum = 0;

  for (let i = 1; i < data.length; i++) {
    const expId = data[i][0];
    if (expId && typeof expId === 'string' && expId.includes(year)) {
      const numPart = parseInt(expId.split('-')[2]);
      if (numPart > maxExpNum) {
        maxExpNum = numPart;
      }
    }
  }

  const newNum = (maxExpNum + 1).toString().padStart(4, '0');
  return `EXP-${year}-${newNum}`;
}

// ============================================================================
// JOB EXPENSE TRACKING
// ============================================================================

/**
 * Adds expense to the job's expense tracking sheet
 *
 * @param {Object} expenseData - Expense information object
 */
function addExpenseToJob(expenseData) {
  try {
    // Find the job sheet
    const jobSheetId = findJobSheetId(expenseData.jobNumber);

    if (!jobSheetId) {
      logEvent(`Job sheet not found for job: ${expenseData.jobNumber}`, 'WARNING');
      return;
    }

    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const expensesSheet = jobSheet.getSheetByName('Expenses');

    if (!expensesSheet) {
      logEvent(`Expenses sheet not found in job: ${expenseData.jobNumber}`, 'WARNING');
      return;
    }

    // Add expense entry
    const nextRow = getNextAvailableRow(expensesSheet);
    const expenseRow = [
      expenseData.date,
      expenseData.category,
      expenseData.description,
      expenseData.amount,
      expenseData.receiptFileId ? 'Yes' : 'No',
      `${expenseData.vendor} | ${expenseData.notes}`
    ];

    expensesSheet.getRange(nextRow, 1, 1, expenseRow.length).setValues([expenseRow]);

    // Update job summary
    updateJobSummary(jobSheet, expenseData.jobNumber);

    logEvent(`Added expense to job: ${expenseData.jobNumber}`, 'INFO');

  } catch (e) {
    logEvent(`Error adding expense to job: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// RECEIPT MANAGEMENT
// ============================================================================

/**
 * Moves receipt file to the job's expenses folder
 *
 * @param {Object} expenseData - Expense information object
 */
function moveReceiptToJobFolder(expenseData) {
  try {
    const receiptFile = DriveApp.getFileById(expenseData.receiptFileId);
    const jobFolderUrl = getJobFolderUrl(expenseData.jobNumber);

    if (!jobFolderUrl) {
      logEvent(`Job folder not found for: ${expenseData.jobNumber}`, 'WARNING');
      return;
    }

    // Extract folder ID from URL
    const folderId = jobFolderUrl.match(/folders\/([a-zA-Z0-9-_]+)/)[1];
    const jobFolder = DriveApp.getFolderById(folderId);

    // Find the "03 Expenses & Receipts" subfolder
    const expensesFolder = getSubfolder(jobFolder, '03 Expenses & Receipts');

    if (expensesFolder) {
      // Create a copy in the expenses folder
      const fileName = `${expenseData.expenseId} - ${expenseData.category} - ${formatDate(expenseData.date)}`;
      receiptFile.makeCopy(fileName, expensesFolder);
      logEvent(`Moved receipt to job folder: ${expenseData.expenseId}`, 'INFO');
    }

  } catch (e) {
    logEvent(`Error moving receipt: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// EXPENSE REPORTING & ANALYTICS
// ============================================================================

/**
 * Gets expense summary by category for a date range
 *
 * @param {Date} startDate - Start date for summary
 * @param {Date} endDate - End date for summary
 * @return {Object} Summary object with expenses by category
 */
function getExpenseSummaryByCategory(startDate, endDate) {
  const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);
  const data = expenseSheet.getDataRange().getValues();

  const summary = {};

  // Initialize categories
  Object.values(EXPENSE_CATEGORIES).forEach(function(category) {
    summary[category] = 0;
  });

  // Sum expenses by category
  for (let i = 1; i < data.length; i++) {
    const expenseDate = new Date(data[i][2]);
    const category = data[i][3];
    const amount = parseFloat(data[i][5]);

    if (expenseDate >= startDate && expenseDate <= endDate && !isNaN(amount)) {
      if (summary[category] !== undefined) {
        summary[category] += amount;
      } else {
        summary[EXPENSE_CATEGORIES.MISC] += amount;
      }
    }
  }

  return summary;
}

/**
 * Gets expense summary by job
 *
 * @param {Date} startDate - Start date for summary
 * @param {Date} endDate - End date for summary
 * @return {Object} Summary object with expenses by job
 */
function getExpenseSummaryByJob(startDate, endDate) {
  const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);
  const data = expenseSheet.getDataRange().getValues();

  const summary = {};

  for (let i = 1; i < data.length; i++) {
    const expenseDate = new Date(data[i][2]);
    const jobNumber = data[i][1];
    const amount = parseFloat(data[i][5]);

    if (expenseDate >= startDate && expenseDate <= endDate && !isNaN(amount)) {
      if (summary[jobNumber]) {
        summary[jobNumber] += amount;
      } else {
        summary[jobNumber] = amount;
      }
    }
  }

  return summary;
}

/**
 * Gets top expense categories for a given period
 *
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @param {number} topN - Number of top categories to return
 * @return {Array} Array of [category, amount] sorted by amount
 */
function getTopExpenseCategories(startDate, endDate, topN = 5) {
  const summary = getExpenseSummaryByCategory(startDate, endDate);

  // Convert to array and sort
  const sortedExpenses = Object.entries(summary).sort((a, b) => b[1] - a[1]);

  return sortedExpenses.slice(0, topN);
}

// ============================================================================
// BUDGET TRACKING
// ============================================================================

/**
 * Checks if job is over budget in any category
 *
 * @param {string} jobNumber - Job number to check
 * @return {Object} Budget status object
 */
function checkJobBudgetStatus(jobNumber) {
  try {
    const jobSheetId = findJobSheetId(jobNumber);
    if (!jobSheetId) return null;

    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const summarySheet = jobSheet.getSheetByName('Summary');

    if (!summarySheet) return null;

    // Get budgeted and actual values (adjust ranges as needed)
    const budgetData = summarySheet.getRange('B2:C6').getValues();

    const status = {
      jobNumber: jobNumber,
      categories: [],
      overBudget: false,
      totalVariance: 0
    };

    const categories = ['Revenue', 'Labour', 'Materials', 'Expenses', 'Net Profit'];

    for (let i = 0; i < budgetData.length; i++) {
      const budgeted = parseFloat(budgetData[i][0]) || 0;
      const actual = parseFloat(budgetData[i][1]) || 0;
      const variance = actual - budgeted;
      const variancePct = budgeted !== 0 ? (variance / budgeted) * 100 : 0;

      const categoryStatus = {
        category: categories[i],
        budgeted: budgeted,
        actual: actual,
        variance: variance,
        variancePct: variancePct,
        overBudget: (i > 0 && i < 4) ? actual > budgeted : false // Cost categories
      };

      status.categories.push(categoryStatus);

      if (categoryStatus.overBudget) {
        status.overBudget = true;
      }

      status.totalVariance += variance;
    }

    return status;

  } catch (e) {
    logEvent(`Error checking budget status: ${e.message}`, 'ERROR');
    return null;
  }
}

/**
 * Sends budget alert if job is over budget
 *
 * @param {string} jobNumber - Job number to check
 */
function sendBudgetAlertIfNeeded(jobNumber) {
  const budgetStatus = checkJobBudgetStatus(jobNumber);

  if (!budgetStatus || !budgetStatus.overBudget) return;

  const overBudgetCategories = budgetStatus.categories.filter(c => c.overBudget);

  let emailBody = `Job ${jobNumber} is over budget in the following categories:\n\n`;

  overBudgetCategories.forEach(function(cat) {
    emailBody += `${cat.category}:\n`;
    emailBody += `  Budgeted: ${formatCurrency(cat.budgeted)}\n`;
    emailBody += `  Actual: ${formatCurrency(cat.actual)}\n`;
    emailBody += `  Over by: ${formatCurrency(cat.variance)} (${cat.variancePct.toFixed(1)}%)\n\n`;
  });

  emailBody += '\nPlease review and take appropriate action.\n\n';
  emailBody += '---\nThis is an automated alert from the BOS system.';

  sendEmail(
    CONFIG.EMAIL.FINANCE_EMAIL,
    `Budget Alert: Job ${jobNumber} Over Budget`,
    emailBody
  );

  logEvent(`Budget alert sent for job: ${jobNumber}`, 'INFO');
}

// ============================================================================
// TRIGGER HANDLERS
// ============================================================================

/**
 * onEdit trigger handler for Expenses sheet
 * Automatically processes expense when a new row is added
 *
 * @param {Object} e - The edit event object
 */
function onExpenseEdit(e) {
  if (!e) return;

  const sheet = e.range.getSheet();

  // Only run on Expenses sheet
  if (sheet.getName() !== CONFIG.SHEETS.EXPENSES) return;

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

  // Process expense
  processExpense(row);

  // Check budget status
  const jobNumber = sheet.getRange(row, 2).getValue();
  sendBudgetAlertIfNeeded(jobNumber);
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Processes expense from currently selected row
 */
function processExpenseFromSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.EXPENSES) {
    SpreadsheetApp.getUi().alert('Please select a row in the Expenses sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();

  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot process expense from header row');
    return;
  }

  const result = processExpense(row);

  if (result.success) {
    SpreadsheetApp.getUi().alert(`Expense ${result.expenseId} processed successfully!`);
  }
}

/**
 * Generates expense report for current month
 */
function generateMonthlyExpenseReport() {
  const today = new Date();
  const startDate = new Date(today.getFullYear(), today.getMonth(), 1);
  const endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const categorySummary = getExpenseSummaryByCategory(startDate, endDate);
  const jobSummary = getExpenseSummaryByJob(startDate, endDate);

  let report = `EXPENSE REPORT\n`;
  report += `Period: ${formatDate(startDate)} to ${formatDate(endDate)}\n`;
  report += `Generated: ${formatDate(new Date())}\n\n`;

  report += `EXPENSES BY CATEGORY:\n`;
  report += `${'='.repeat(50)}\n`;

  let totalExpenses = 0;
  Object.entries(categorySummary).forEach(function([category, amount]) {
    if (amount > 0) {
      report += `${category.padEnd(30)} ${formatCurrency(amount).padStart(15)}\n`;
      totalExpenses += amount;
    }
  });

  report += `${'-'.repeat(50)}\n`;
  report += `${'TOTAL'.padEnd(30)} ${formatCurrency(totalExpenses).padStart(15)}\n\n`;

  report += `EXPENSES BY JOB:\n`;
  report += `${'='.repeat(50)}\n`;

  Object.entries(jobSummary).forEach(function([jobNumber, amount]) {
    report += `${jobNumber.padEnd(30)} ${formatCurrency(amount).padStart(15)}\n`;
  });

  // Display report
  const ui = SpreadsheetApp.getUi();
  ui.alert('Monthly Expense Report', report, ui.ButtonSet.OK);

  logEvent('Generated monthly expense report', 'INFO');

  return report;
}
