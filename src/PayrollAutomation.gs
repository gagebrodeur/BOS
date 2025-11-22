/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - PAYROLL AUTOMATION
 * ============================================================================
 *
 * This module handles all payroll automation including:
 * - Processing timesheet entries
 * - Calculating labour costs (regular and overtime)
 * - Pushing labour costs to job sheets
 * - Updating payroll period totals
 * - Updating labour dashboard
 * - Generating payroll reports
 *
 * TRIGGER REQUIRED:
 * - onEdit trigger for Timesheets sheet
 * - Time-based trigger for weekly/biweekly processing
 * - OR manual execution of processTimesheet() function
 *
 * @version 1.0.0
 */

// ============================================================================
// MAIN TIMESHEET PROCESSING FUNCTION
// ============================================================================

/**
 * Processes a timesheet entry
 * Main entry point for payroll automation
 *
 * @param {number} row - Row number in Timesheets sheet
 */
function processTimesheet(row) {
  try {
    logEvent('Processing timesheet from row ' + row, 'INFO');

    const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);
    const rowData = timesheetSheet.getRange(row, 1, 1, timesheetSheet.getLastColumn()).getValues()[0];

    // Extract timesheet data (adjust indices based on your sheet structure)
    const timesheetData = {
      timesheetId: rowData[0] || generateTimesheetId(),
      employeeName: rowData[1] || '',
      jobNumber: rowData[2] || '',
      date: rowData[3] || new Date(),
      hoursWorked: parseFloat(rowData[4]) || 0,
      hourlyRate: parseFloat(rowData[5]) || CONFIG.PAYROLL.DEFAULT_HOURLY_RATE,
      overtimeHours: parseFloat(rowData[6]) || 0,
      workDescription: rowData[7] || '',
      row: row
    };

    // Validate required fields
    if (!timesheetData.employeeName || !timesheetData.jobNumber || !timesheetData.hoursWorked) {
      throw new Error('Employee Name, Job Number, and Hours are required fields');
    }

    // Update timesheet ID if auto-generated
    if (!rowData[0]) {
      updateCell(timesheetSheet, row, 1, timesheetData.timesheetId);
    }

    // Calculate labour cost
    const labourCost = calculateLabourCost(timesheetData);
    timesheetData.totalCost = labourCost.totalCost;
    timesheetData.regularCost = labourCost.regularCost;
    timesheetData.overtimeCost = labourCost.overtimeCost;

    // Update timesheet with calculated costs
    updateCell(timesheetSheet, row, 8, labourCost.regularCost); // Regular cost
    updateCell(timesheetSheet, row, 9, labourCost.overtimeCost); // OT cost
    updateCell(timesheetSheet, row, 10, labourCost.totalCost); // Total cost

    // Push to job sheet
    addLabourToJob(timesheetData);

    // Update payroll totals
    updatePayrollPeriodTotals(timesheetData);

    // Update dashboards
    updateLabourDashboard();
    updateJobCostingDashboard(timesheetData.jobNumber);

    // Mark as processed
    const processedColumn = timesheetSheet.getLastColumn() + 1;
    updateCell(timesheetSheet, row, processedColumn, 'Processed');
    updateCell(timesheetSheet, row, processedColumn + 1, new Date());

    logEvent(`Timesheet processed successfully: ${timesheetData.timesheetId}`, 'INFO');

    return {
      success: true,
      timesheetId: timesheetData.timesheetId,
      totalCost: labourCost.totalCost
    };

  } catch (e) {
    logEvent(`Error processing timesheet: ${e.message}`, 'ERROR');
    SpreadsheetApp.getUi().alert('Error processing timesheet: ' + e.message);
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// TIMESHEET ID GENERATION
// ============================================================================

/**
 * Generates a unique timesheet ID
 * Format: TS-YYYY-XXXX (e.g., TS-2025-0001)
 *
 * @return {string} Generated timesheet ID
 */
function generateTimesheetId() {
  const year = new Date().getFullYear();
  const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);

  const data = timesheetSheet.getDataRange().getValues();
  let maxTsNum = 0;

  for (let i = 1; i < data.length; i++) {
    const tsId = data[i][0];
    if (tsId && typeof tsId === 'string' && tsId.includes(year)) {
      const numPart = parseInt(tsId.split('-')[2]);
      if (numPart > maxTsNum) {
        maxTsNum = numPart;
      }
    }
  }

  const newNum = (maxTsNum + 1).toString().padStart(4, '0');
  return `TS-${year}-${newNum}`;
}

// ============================================================================
// LABOUR COST CALCULATION
// ============================================================================

/**
 * Calculates labour cost including overtime
 *
 * @param {Object} timesheetData - Timesheet information object
 * @return {Object} Cost breakdown object
 */
function calculateLabourCost(timesheetData) {
  const regularHours = timesheetData.hoursWorked - timesheetData.overtimeHours;
  const regularRate = timesheetData.hourlyRate;
  const overtimeRate = regularRate * CONFIG.PAYROLL.OVERTIME_MULTIPLIER;

  const regularCost = regularHours * regularRate;
  const overtimeCost = timesheetData.overtimeHours * overtimeRate;
  const totalCost = regularCost + overtimeCost;

  return {
    regularCost: regularCost,
    overtimeCost: overtimeCost,
    totalCost: totalCost,
    regularHours: regularHours,
    overtimeHours: timesheetData.overtimeHours,
    regularRate: regularRate,
    overtimeRate: overtimeRate
  };
}

/**
 * Auto-calculates overtime based on weekly hours
 *
 * @param {string} employeeName - Employee name
 * @param {Date} weekStartDate - Start of work week
 * @return {number} Overtime hours for the week
 */
function calculateWeeklyOvertime(employeeName, weekStartDate) {
  const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);
  const data = timesheetSheet.getDataRange().getValues();

  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setDate(weekEndDate.getDate() + 7);

  let totalHours = 0;

  for (let i = 1; i < data.length; i++) {
    const employee = data[i][1];
    const date = new Date(data[i][3]);
    const hours = parseFloat(data[i][4]) || 0;

    if (employee === employeeName && date >= weekStartDate && date < weekEndDate) {
      totalHours += hours;
    }
  }

  const overtimeHours = Math.max(0, totalHours - CONFIG.PAYROLL.OVERTIME_THRESHOLD);
  return overtimeHours;
}

// ============================================================================
// JOB LABOUR TRACKING
// ============================================================================

/**
 * Adds labour cost to the job's labour tracking sheet
 *
 * @param {Object} timesheetData - Timesheet information object
 */
function addLabourToJob(timesheetData) {
  try {
    // Find the job sheet
    const jobSheetId = findJobSheetId(timesheetData.jobNumber);

    if (!jobSheetId) {
      logEvent(`Job sheet not found for job: ${timesheetData.jobNumber}`, 'WARNING');
      return;
    }

    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const labourSheet = jobSheet.getSheetByName('Labour');

    if (!labourSheet) {
      logEvent(`Labour sheet not found in job: ${timesheetData.jobNumber}`, 'WARNING');
      return;
    }

    // Add labour entry
    const nextRow = getNextAvailableRow(labourSheet);
    const labourRow = [
      timesheetData.date,
      timesheetData.employeeName,
      timesheetData.hoursWorked,
      timesheetData.hourlyRate,
      timesheetData.totalCost,
      timesheetData.workDescription
    ];

    labourSheet.getRange(nextRow, 1, 1, labourRow.length).setValues([labourRow]);

    // Update job summary
    updateJobSummary(jobSheet, timesheetData.jobNumber);

    logEvent(`Added labour to job: ${timesheetData.jobNumber}`, 'INFO');

  } catch (e) {
    logEvent(`Error adding labour to job: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// PAYROLL PERIOD TOTALS
// ============================================================================

/**
 * Updates payroll period totals
 *
 * @param {Object} timesheetData - Timesheet information object
 */
function updatePayrollPeriodTotals(timesheetData) {
  try {
    const payrollSheet = getSheet(CONFIG.SHEETS.PAYROLL);

    // Determine current pay period
    const payPeriod = getCurrentPayPeriod(timesheetData.date);

    // Find or create pay period row
    const periodRow = findOrCreatePayPeriodRow(payrollSheet, timesheetData.employeeName, payPeriod);

    // Get current values
    const currentHours = parseFloat(payrollSheet.getRange(periodRow, 4).getValue()) || 0;
    const currentCost = parseFloat(payrollSheet.getRange(periodRow, 5).getValue()) || 0;

    // Update totals
    updateCell(payrollSheet, periodRow, 4, currentHours + timesheetData.hoursWorked);
    updateCell(payrollSheet, periodRow, 5, currentCost + timesheetData.totalCost);

    logEvent(`Updated payroll period totals for ${timesheetData.employeeName}`, 'INFO');

  } catch (e) {
    logEvent(`Error updating payroll totals: ${e.message}`, 'ERROR');
  }
}

/**
 * Gets the current pay period identifier
 *
 * @param {Date} date - Date to get pay period for
 * @return {string} Pay period identifier (e.g., "2025-W47")
 */
function getCurrentPayPeriod(date) {
  const year = date.getFullYear();
  const weekNumber = getWeekNumber(date);
  return `${year}-W${weekNumber.toString().padStart(2, '0')}`;
}

/**
 * Gets ISO week number for a date
 *
 * @param {Date} date - Date to get week number for
 * @return {number} Week number (1-53)
 */
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

/**
 * Finds or creates a pay period row for an employee
 *
 * @param {Sheet} payrollSheet - The payroll sheet
 * @param {string} employeeName - Employee name
 * @param {string} payPeriod - Pay period identifier
 * @return {number} Row number
 */
function findOrCreatePayPeriodRow(payrollSheet, employeeName, payPeriod) {
  const data = payrollSheet.getDataRange().getValues();

  // Search for existing row
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === employeeName && data[i][1] === payPeriod) {
      return i + 1;
    }
  }

  // Create new row
  const nextRow = getNextAvailableRow(payrollSheet);
  const newRow = [
    employeeName,
    payPeriod,
    new Date(), // Period start (approximate)
    0, // Total hours (to be updated)
    0, // Total cost (to be updated)
    'Open' // Status
  ];

  payrollSheet.getRange(nextRow, 1, 1, newRow.length).setValues([newRow]);

  return nextRow;
}

// ============================================================================
// PAYROLL REPORTS
// ============================================================================

/**
 * Generates payroll summary for a pay period
 *
 * @param {string} payPeriod - Pay period identifier
 * @return {Object} Payroll summary object
 */
function generatePayrollSummary(payPeriod) {
  const payrollSheet = getSheet(CONFIG.SHEETS.PAYROLL);
  const data = payrollSheet.getDataRange().getValues();

  const summary = {
    payPeriod: payPeriod,
    employees: [],
    totalHours: 0,
    totalCost: 0
  };

  for (let i = 1; i < data.length; i++) {
    if (data[i][1] === payPeriod) {
      const employeeData = {
        name: data[i][0],
        hours: parseFloat(data[i][3]) || 0,
        cost: parseFloat(data[i][4]) || 0,
        status: data[i][5]
      };

      summary.employees.push(employeeData);
      summary.totalHours += employeeData.hours;
      summary.totalCost += employeeData.cost;
    }
  }

  return summary;
}

/**
 * Generates and displays current pay period report
 */
function generateCurrentPayrollReport() {
  const payPeriod = getCurrentPayPeriod(new Date());
  const summary = generatePayrollSummary(payPeriod);

  let report = `PAYROLL REPORT\n`;
  report += `Pay Period: ${payPeriod}\n`;
  report += `Generated: ${formatDate(new Date())}\n\n`;

  report += `${'Employee'.padEnd(30)} ${'Hours'.padStart(10)} ${'Cost'.padStart(15)}\n`;
  report += `${'='.repeat(60)}\n`;

  summary.employees.forEach(function(emp) {
    report += `${emp.name.padEnd(30)} ${emp.hours.toFixed(2).padStart(10)} ${formatCurrency(emp.cost).padStart(15)}\n`;
  });

  report += `${'-'.repeat(60)}\n`;
  report += `${'TOTAL'.padEnd(30)} ${summary.totalHours.toFixed(2).padStart(10)} ${formatCurrency(summary.totalCost).padStart(15)}\n`;

  const ui = SpreadsheetApp.getUi();
  ui.alert('Current Pay Period Report', report, ui.ButtonSet.OK);

  logEvent('Generated payroll report for ' + payPeriod, 'INFO');

  return report;
}

/**
 * Gets labour cost breakdown by job for a pay period
 *
 * @param {string} payPeriod - Pay period identifier
 * @return {Object} Job breakdown object
 */
function getLabourCostByJob(payPeriod) {
  const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);
  const data = timesheetSheet.getDataRange().getValues();

  const jobCosts = {};

  // Determine pay period date range
  const year = parseInt(payPeriod.split('-')[0]);
  const week = parseInt(payPeriod.split('W')[1]);

  for (let i = 1; i < data.length; i++) {
    const date = new Date(data[i][3]);
    const entryPeriod = getCurrentPayPeriod(date);

    if (entryPeriod === payPeriod) {
      const jobNumber = data[i][2];
      const cost = parseFloat(data[i][10]) || 0; // Total cost column

      if (jobCosts[jobNumber]) {
        jobCosts[jobNumber] += cost;
      } else {
        jobCosts[jobNumber] = cost;
      }
    }
  }

  return jobCosts;
}

// ============================================================================
// EMPLOYEE ANALYTICS
// ============================================================================

/**
 * Gets employee productivity metrics
 *
 * @param {string} employeeName - Employee name
 * @param {Date} startDate - Start date for analysis
 * @param {Date} endDate - End date for analysis
 * @return {Object} Productivity metrics
 */
function getEmployeeProductivity(employeeName, startDate, endDate) {
  const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);
  const data = timesheetSheet.getDataRange().getValues();

  const metrics = {
    employeeName: employeeName,
    totalHours: 0,
    totalCost: 0,
    daysWorked: 0,
    jobsWorked: new Set(),
    averageHoursPerDay: 0,
    totalOvertimeHours: 0
  };

  const workDates = new Set();

  for (let i = 1; i < data.length; i++) {
    const employee = data[i][1];
    const date = new Date(data[i][3]);

    if (employee === employeeName && date >= startDate && date <= endDate) {
      const hours = parseFloat(data[i][4]) || 0;
      const cost = parseFloat(data[i][10]) || 0;
      const overtime = parseFloat(data[i][6]) || 0;
      const jobNumber = data[i][2];

      metrics.totalHours += hours;
      metrics.totalCost += cost;
      metrics.totalOvertimeHours += overtime;
      metrics.jobsWorked.add(jobNumber);
      workDates.add(formatDate(date));
    }
  }

  metrics.daysWorked = workDates.size;
  metrics.averageHoursPerDay = metrics.daysWorked > 0 ? metrics.totalHours / metrics.daysWorked : 0;
  metrics.jobsWorked = metrics.jobsWorked.size;

  return metrics;
}

// ============================================================================
// TRIGGER HANDLERS
// ============================================================================

/**
 * onEdit trigger handler for Timesheets sheet
 * Automatically processes timesheet when a new row is added
 *
 * @param {Object} e - The edit event object
 */
function onTimesheetEdit(e) {
  if (!e) return;

  const sheet = e.range.getSheet();

  // Only run on Timesheets sheet
  if (sheet.getName() !== CONFIG.SHEETS.TIMESHEETS) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();

  // Trigger when hours worked (column 5) is entered
  if (col !== 5 || row === 1) return;

  // Check if already processed
  const lastCol = sheet.getLastColumn();
  const processedFlag = sheet.getRange(row, lastCol).getValue();

  if (processedFlag === 'Processed') return;

  // Small delay
  Utilities.sleep(1000);

  // Process timesheet
  processTimesheet(row);
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Processes timesheet from currently selected row
 */
function processTimesheetFromSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.TIMESHEETS) {
    SpreadsheetApp.getUi().alert('Please select a row in the Timesheets sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();

  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot process timesheet from header row');
    return;
  }

  const result = processTimesheet(row);

  if (result.success) {
    SpreadsheetApp.getUi().alert(`Timesheet ${result.timesheetId} processed successfully!\nTotal Cost: ${formatCurrency(result.totalCost)}`);
  }
}

/**
 * Closes current pay period
 * Marks all entries as closed and generates final report
 */
function closeCurrentPayPeriod() {
  const ui = SpreadsheetApp.getUi();
  const payPeriod = getCurrentPayPeriod(new Date());

  const response = ui.alert('Close Pay Period', `Close pay period ${payPeriod}?`, ui.ButtonSet.YES_NO);

  if (response !== ui.Button.YES) return;

  const payrollSheet = getSheet(CONFIG.SHEETS.PAYROLL);
  const data = payrollSheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][1] === payPeriod && data[i][5] === 'Open') {
      updateCell(payrollSheet, i + 1, 6, 'Closed');
    }
  }

  // Generate final report
  generateCurrentPayrollReport();

  ui.alert(`Pay period ${payPeriod} has been closed.`);
  logEvent(`Closed pay period: ${payPeriod}`, 'INFO');
}
