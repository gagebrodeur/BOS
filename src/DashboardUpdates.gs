/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - DASHBOARD UPDATES
 * ============================================================================
 *
 * This module handles all dashboard update automation including:
 * - Revenue dashboard updates
 * - Expense dashboard updates
 * - Job costing dashboard updates
 * - Labour dashboard updates
 * - Materials dashboard updates
 * - Cashflow dashboard updates
 * - KPI dashboard updates
 * - Safety dashboard updates
 *
 * TRIGGER REQUIRED:
 * - Called automatically by other modules when data changes
 * - Time-based trigger for periodic updates
 * - OR manual execution functions
 *
 * @version 1.0.0
 */

// ============================================================================
// REVENUE DASHBOARD
// ============================================================================

/**
 * Updates the Revenue Dashboard with current data
 */
function updateRevenueDashboard() {
  try {
    logEvent('Updating Revenue Dashboard', 'INFO');

    const revenueDashboard = getSheet(CONFIG.SHEETS.REVENUE_DASHBOARD);
    const allInvoicesSheet = getSheet(CONFIG.SHEETS.ALL_INVOICES);

    const data = allInvoicesSheet.getDataRange().getValues();

    // Calculate metrics
    let totalRevenue = 0;
    let paidRevenue = 0;
    let pendingRevenue = 0;
    let overdueRevenue = 0;
    const today = new Date();

    const monthlyRevenue = {};
    const revenueByJob = {};

    for (let i = 1; i < data.length; i++) {
      const amount = parseFloat(data[i][5]) || 0;
      const status = data[i][6];
      const dueDate = new Date(data[i][7]);
      const invoiceDate = new Date(data[i][2]);
      const jobNumber = data[i][1];

      totalRevenue += amount;

      if (status === 'Paid') {
        paidRevenue += amount;
      } else {
        pendingRevenue += amount;
        if (dueDate < today) {
          overdueRevenue += amount;
        }
      }

      // Monthly breakdown
      const monthKey = `${invoiceDate.getFullYear()}-${(invoiceDate.getMonth() + 1).toString().padStart(2, '0')}`;
      monthlyRevenue[monthKey] = (monthlyRevenue[monthKey] || 0) + amount;

      // Job breakdown
      revenueByJob[jobNumber] = (revenueByJob[jobNumber] || 0) + amount;
    }

    // Update dashboard cells (adjust cell references as needed)
    revenueDashboard.getRange('B2').setValue(totalRevenue);
    revenueDashboard.getRange('B3').setValue(paidRevenue);
    revenueDashboard.getRange('B4').setValue(pendingRevenue);
    revenueDashboard.getRange('B5').setValue(overdueRevenue);
    revenueDashboard.getRange('B6').setValue(new Date()); // Last updated

    // Update monthly chart data (starting at row 10)
    const sortedMonths = Object.keys(monthlyRevenue).sort();
    let chartRow = 10;
    sortedMonths.slice(-12).forEach(function(month) {
      revenueDashboard.getRange(chartRow, 1).setValue(month);
      revenueDashboard.getRange(chartRow, 2).setValue(monthlyRevenue[month]);
      chartRow++;
    });

    logEvent('Revenue Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Revenue Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// EXPENSE DASHBOARD
// ============================================================================

/**
 * Updates the Expense Dashboard with current data
 */
function updateExpenseDashboard() {
  try {
    logEvent('Updating Expense Dashboard', 'INFO');

    const expenseDashboard = getSheet(CONFIG.SHEETS.EXPENSE_DASHBOARD);
    const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);

    const data = expenseSheet.getDataRange().getValues();

    // Calculate metrics
    let totalExpenses = 0;
    const expensesByCategory = {};
    const monthlyExpenses = {};
    const expensesByJob = {};

    for (let i = 1; i < data.length; i++) {
      const amount = parseFloat(data[i][5]) || 0;
      const category = data[i][3];
      const expenseDate = new Date(data[i][2]);
      const jobNumber = data[i][1];

      totalExpenses += amount;

      // By category
      expensesByCategory[category] = (expensesByCategory[category] || 0) + amount;

      // Monthly
      const monthKey = `${expenseDate.getFullYear()}-${(expenseDate.getMonth() + 1).toString().padStart(2, '0')}`;
      monthlyExpenses[monthKey] = (monthlyExpenses[monthKey] || 0) + amount;

      // By job
      expensesByJob[jobNumber] = (expensesByJob[jobNumber] || 0) + amount;
    }

    // Update summary metrics
    expenseDashboard.getRange('B2').setValue(totalExpenses);
    expenseDashboard.getRange('B3').setValue(Object.keys(expensesByCategory).length);
    expenseDashboard.getRange('B4').setValue(new Date());

    // Update category breakdown (starting at row 7)
    let categoryRow = 7;
    const sortedCategories = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1]);
    sortedCategories.forEach(function([category, amount]) {
      if (categoryRow <= 20) { // Limit to top categories
        expenseDashboard.getRange(categoryRow, 1).setValue(category);
        expenseDashboard.getRange(categoryRow, 2).setValue(amount);
        categoryRow++;
      }
    });

    // Update monthly trend (starting at row 25)
    const sortedMonths = Object.keys(monthlyExpenses).sort();
    let chartRow = 25;
    sortedMonths.slice(-12).forEach(function(month) {
      expenseDashboard.getRange(chartRow, 1).setValue(month);
      expenseDashboard.getRange(chartRow, 2).setValue(monthlyExpenses[month]);
      chartRow++;
    });

    logEvent('Expense Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Expense Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// JOB COSTING DASHBOARD
// ============================================================================

/**
 * Updates the Job Costing Dashboard
 *
 * @param {string} jobNumber - Optional specific job to update, or all jobs if not provided
 */
function updateJobCostingDashboard(jobNumber = null) {
  try {
    logEvent('Updating Job Costing Dashboard', 'INFO');

    const jobCostingDashboard = getSheet(CONFIG.SHEETS.JOB_COSTING_DASHBOARD);
    const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);

    const jobData = jobHubSheet.getDataRange().getValues();

    // Clear existing data (except headers)
    const lastRow = jobCostingDashboard.getLastRow();
    if (lastRow > 1) {
      jobCostingDashboard.getRange(2, 1, lastRow - 1, jobCostingDashboard.getLastColumn()).clearContent();
    }

    let dashboardRow = 2;
    let totalRevenue = 0;
    let totalCosts = 0;
    let totalProfit = 0;

    // Process each job
    for (let i = 1; i < jobData.length; i++) {
      const currentJobNumber = jobData[i][0];

      // Skip if filtering by specific job and this isn't it
      if (jobNumber && currentJobNumber !== jobNumber) continue;

      const jobSheetId = extractSheetIdFromUrl(jobData[i][7]); // Column H has sheet link

      if (!jobSheetId) continue;

      try {
        const jobSheet = SpreadsheetApp.openById(jobSheetId);
        const summarySheet = jobSheet.getSheetByName('Summary');

        if (!summarySheet) continue;

        // Get financial data from summary
        const revenue = parseFloat(summarySheet.getRange('C2').getValue()) || 0;
        const labour = parseFloat(summarySheet.getRange('C3').getValue()) || 0;
        const materials = parseFloat(summarySheet.getRange('C4').getValue()) || 0;
        const expenses = parseFloat(summarySheet.getRange('C5').getValue()) || 0;

        const totalCost = labour + materials + expenses;
        const profit = revenue - totalCost;
        const profitMargin = revenue !== 0 ? (profit / revenue) * 100 : 0;

        // Add to dashboard
        jobCostingDashboard.getRange(dashboardRow, 1).setValue(currentJobNumber);
        jobCostingDashboard.getRange(dashboardRow, 2).setValue(jobData[i][1]); // Customer
        jobCostingDashboard.getRange(dashboardRow, 3).setValue(revenue);
        jobCostingDashboard.getRange(dashboardRow, 4).setValue(labour);
        jobCostingDashboard.getRange(dashboardRow, 5).setValue(materials);
        jobCostingDashboard.getRange(dashboardRow, 6).setValue(expenses);
        jobCostingDashboard.getRange(dashboardRow, 7).setValue(totalCost);
        jobCostingDashboard.getRange(dashboardRow, 8).setValue(profit);
        jobCostingDashboard.getRange(dashboardRow, 9).setValue(profitMargin);
        jobCostingDashboard.getRange(dashboardRow, 10).setValue(jobData[i][5]); // Status

        // Color code based on profit
        if (profit < 0) {
          jobCostingDashboard.getRange(dashboardRow, 1, 1, 10).setBackground('#f8d7da');
        } else if (profitMargin < 10) {
          jobCostingDashboard.getRange(dashboardRow, 1, 1, 10).setBackground('#fff3cd');
        }

        totalRevenue += revenue;
        totalCosts += totalCost;
        totalProfit += profit;

        dashboardRow++;

      } catch (e) {
        logEvent(`Error processing job ${currentJobNumber}: ${e.message}`, 'WARNING');
      }
    }

    // Update totals
    const avgMargin = totalRevenue !== 0 ? (totalProfit / totalRevenue) * 100 : 0;

    jobCostingDashboard.getRange('L2').setValue(totalRevenue);
    jobCostingDashboard.getRange('L3').setValue(totalCosts);
    jobCostingDashboard.getRange('L4').setValue(totalProfit);
    jobCostingDashboard.getRange('L5').setValue(avgMargin);

    logEvent('Job Costing Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Job Costing Dashboard: ${e.message}`, 'ERROR');
  }
}

/**
 * Extracts sheet ID from a URL or hyperlink formula
 *
 * @param {string} urlOrFormula - URL or formula containing sheet link
 * @return {string|null} Sheet ID or null
 */
function extractSheetIdFromUrl(urlOrFormula) {
  if (!urlOrFormula) return null;

  const match = urlOrFormula.toString().match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

// ============================================================================
// LABOUR DASHBOARD
// ============================================================================

/**
 * Updates the Labour Dashboard
 */
function updateLabourDashboard() {
  try {
    logEvent('Updating Labour Dashboard', 'INFO');

    const labourDashboard = getSheet(CONFIG.SHEETS.LABOUR_DASHBOARD);
    const timesheetSheet = getSheet(CONFIG.SHEETS.TIMESHEETS);

    const data = timesheetSheet.getDataRange().getValues();

    let totalHours = 0;
    let totalCost = 0;
    let totalOvertimeHours = 0;

    const hoursByEmployee = {};
    const costByJob = {};
    const monthlyHours = {};

    for (let i = 1; i < data.length; i++) {
      const employee = data[i][1];
      const jobNumber = data[i][2];
      const date = new Date(data[i][3]);
      const hours = parseFloat(data[i][4]) || 0;
      const cost = parseFloat(data[i][10]) || 0;
      const overtime = parseFloat(data[i][6]) || 0;

      totalHours += hours;
      totalCost += cost;
      totalOvertimeHours += overtime;

      // By employee
      if (hoursByEmployee[employee]) {
        hoursByEmployee[employee].hours += hours;
        hoursByEmployee[employee].cost += cost;
      } else {
        hoursByEmployee[employee] = {hours: hours, cost: cost};
      }

      // By job
      costByJob[jobNumber] = (costByJob[jobNumber] || 0) + cost;

      // Monthly
      const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
      monthlyHours[monthKey] = (monthlyHours[monthKey] || 0) + hours;
    }

    // Update summary
    labourDashboard.getRange('B2').setValue(totalHours);
    labourDashboard.getRange('B3').setValue(totalCost);
    labourDashboard.getRange('B4').setValue(totalOvertimeHours);
    labourDashboard.getRange('B5').setValue(Object.keys(hoursByEmployee).length);
    labourDashboard.getRange('B6').setValue(new Date());

    // Employee breakdown (starting at row 9)
    let empRow = 9;
    const sortedEmployees = Object.entries(hoursByEmployee).sort((a, b) => b[1].hours - a[1].hours);
    sortedEmployees.forEach(function([employee, stats]) {
      if (empRow <= 25) {
        labourDashboard.getRange(empRow, 1).setValue(employee);
        labourDashboard.getRange(empRow, 2).setValue(stats.hours);
        labourDashboard.getRange(empRow, 3).setValue(stats.cost);
        empRow++;
      }
    });

    logEvent('Labour Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Labour Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// MATERIALS DASHBOARD
// ============================================================================

/**
 * Updates the Materials Dashboard
 */
function updateMaterialsDashboard() {
  try {
    logEvent('Updating Materials Dashboard', 'INFO');

    const materialsDashboard = getSheet(CONFIG.SHEETS.MATERIALS_DASHBOARD);
    const materialsSheet = getSheet(CONFIG.SHEETS.MATERIALS);
    const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);

    // Materials usage data
    const usageData = materialsSheet.getDataRange().getValues();

    let totalMaterialCost = 0;
    const costByJob = {};
    const usageByItem = {};

    for (let i = 1; i < usageData.length; i++) {
      const cost = parseFloat(usageData[i][7]) || 0; // Total cost column
      const jobNumber = usageData[i][1];
      const itemName = usageData[i][3];

      totalMaterialCost += cost;

      costByJob[jobNumber] = (costByJob[jobNumber] || 0) + cost;
      usageByItem[itemName] = (usageByItem[itemName] || 0) + cost;
    }

    // Inventory data
    const inventoryData = inventorySheet.getDataRange().getValues();
    let totalInventoryValue = 0;
    let lowStockCount = 0;

    for (let i = 1; i < inventoryData.length; i++) {
      const qty = parseFloat(inventoryData[i][2]) || 0;
      const unitCost = parseFloat(inventoryData[i][3]) || 0;
      const reorderPoint = parseFloat(inventoryData[i][6]) || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD;

      totalInventoryValue += qty * unitCost;

      if (qty <= reorderPoint) {
        lowStockCount++;
      }
    }

    // Update summary
    materialsDashboard.getRange('B2').setValue(totalMaterialCost);
    materialsDashboard.getRange('B3').setValue(totalInventoryValue);
    materialsDashboard.getRange('B4').setValue(lowStockCount);
    materialsDashboard.getRange('B5').setValue(new Date());

    // Top materials by cost (starting at row 8)
    let materialRow = 8;
    const sortedMaterials = Object.entries(usageByItem).sort((a, b) => b[1] - a[1]);
    sortedMaterials.slice(0, 15).forEach(function([item, cost]) {
      materialsDashboard.getRange(materialRow, 1).setValue(item);
      materialsDashboard.getRange(materialRow, 2).setValue(cost);
      materialRow++;
    });

    logEvent('Materials Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Materials Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// CASHFLOW DASHBOARD
// ============================================================================

/**
 * Updates the Cashflow Dashboard
 */
function updateCashflowDashboard() {
  try {
    logEvent('Updating Cashflow Dashboard', 'INFO');

    const cashflowDashboard = getSheet(CONFIG.SHEETS.CASHFLOW_DASHBOARD);

    // Get data from other sheets
    const allInvoicesSheet = getSheet(CONFIG.SHEETS.ALL_INVOICES);
    const expenseSheet = getSheet(CONFIG.SHEETS.EXPENSES);
    const payrollSheet = getSheet(CONFIG.SHEETS.PAYROLL);

    // Calculate income
    const invoiceData = allInvoicesSheet.getDataRange().getValues();
    let totalIncome = 0;
    let receivedIncome = 0;
    let pendingIncome = 0;

    for (let i = 1; i < invoiceData.length; i++) {
      const amount = parseFloat(invoiceData[i][5]) || 0;
      const status = invoiceData[i][6];

      totalIncome += amount;

      if (status === 'Paid') {
        receivedIncome += amount;
      } else {
        pendingIncome += amount;
      }
    }

    // Calculate expenses
    const expenseData = expenseSheet.getDataRange().getValues();
    let totalExpenses = 0;

    for (let i = 1; i < expenseData.length; i++) {
      totalExpenses += parseFloat(expenseData[i][5]) || 0;
    }

    // Calculate payroll costs
    const payrollData = payrollSheet.getDataRange().getValues();
    let totalPayroll = 0;

    for (let i = 1; i < payrollData.length; i++) {
      totalPayroll += parseFloat(payrollData[i][4]) || 0;
    }

    // Calculate totals
    const totalOutflow = totalExpenses + totalPayroll;
    const netCashflow = receivedIncome - totalOutflow;
    const projectedCashflow = totalIncome - totalOutflow;

    // Update dashboard
    cashflowDashboard.getRange('B2').setValue(receivedIncome);
    cashflowDashboard.getRange('B3').setValue(pendingIncome);
    cashflowDashboard.getRange('B4').setValue(totalIncome);
    cashflowDashboard.getRange('B5').setValue(totalExpenses);
    cashflowDashboard.getRange('B6').setValue(totalPayroll);
    cashflowDashboard.getRange('B7').setValue(totalOutflow);
    cashflowDashboard.getRange('B8').setValue(netCashflow);
    cashflowDashboard.getRange('B9').setValue(projectedCashflow);
    cashflowDashboard.getRange('B10').setValue(new Date());

    // Color code net cashflow
    const netCashflowCell = cashflowDashboard.getRange('B8');
    if (netCashflow < 0) {
      netCashflowCell.setBackground('#f8d7da');
    } else {
      netCashflowCell.setBackground('#d4edda');
    }

    logEvent('Cashflow Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Cashflow Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// KPI DASHBOARD
// ============================================================================

/**
 * Updates the KPI Dashboard
 */
function updateKPIDashboard() {
  try {
    logEvent('Updating KPI Dashboard', 'INFO');

    const kpiDashboard = getSheet(CONFIG.SHEETS.KPI_DASHBOARD);
    const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);

    const jobData = jobHubSheet.getDataRange().getValues();

    let totalJobs = 0;
    let openJobs = 0;
    let closedJobs = 0;
    let onHoldJobs = 0;

    for (let i = 1; i < jobData.length; i++) {
      totalJobs++;
      const status = jobData[i][5];

      if (status === 'Open' || status === 'In Progress') {
        openJobs++;
      } else if (status === 'Closed' || status === 'Completed') {
        closedJobs++;
      } else if (status === 'On Hold') {
        onHoldJobs++;
      }
    }

    // Get financial KPIs from cashflow
    updateCashflowDashboard(); // Ensure latest data
    const cashflowDashboard = getSheet(CONFIG.SHEETS.CASHFLOW_DASHBOARD);

    const totalRevenue = parseFloat(cashflowDashboard.getRange('B4').getValue()) || 0;
    const totalCosts = parseFloat(cashflowDashboard.getRange('B7').getValue()) || 0;
    const netProfit = totalRevenue - totalCosts;
    const profitMargin = totalRevenue !== 0 ? (netProfit / totalRevenue) * 100 : 0;

    // Update KPI dashboard
    kpiDashboard.getRange('B2').setValue(totalJobs);
    kpiDashboard.getRange('B3').setValue(openJobs);
    kpiDashboard.getRange('B4').setValue(closedJobs);
    kpiDashboard.getRange('B5').setValue(totalRevenue);
    kpiDashboard.getRange('B6').setValue(netProfit);
    kpiDashboard.getRange('B7').setValue(profitMargin);
    kpiDashboard.getRange('B8').setValue(new Date());

    logEvent('KPI Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating KPI Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// SAFETY DASHBOARD
// ============================================================================

/**
 * Updates the Safety Dashboard
 */
function updateSafetyDashboard() {
  try {
    logEvent('Updating Safety Dashboard', 'INFO');

    const safetyDashboard = getSheet(CONFIG.SHEETS.SAFETY_DASHBOARD);
    const safetyLogSheet = getSheet(CONFIG.SHEETS.SAFETY_LOG);

    const data = safetyLogSheet.getDataRange().getValues();

    let totalIncidents = 0;
    let openIncidents = 0;
    let closedIncidents = 0;
    let highSeverity = 0;

    const incidentsByType = {};

    for (let i = 1; i < data.length; i++) {
      totalIncidents++;

      const type = data[i][2];
      const severity = data[i][6];
      const status = data[i][9];

      incidentsByType[type] = (incidentsByType[type] || 0) + 1;

      if (severity === 'High') {
        highSeverity++;
      }

      if (status === 'Open') {
        openIncidents++;
      } else {
        closedIncidents++;
      }
    }

    // Update summary
    safetyDashboard.getRange('B2').setValue(totalIncidents);
    safetyDashboard.getRange('B3').setValue(openIncidents);
    safetyDashboard.getRange('B4').setValue(highSeverity);
    safetyDashboard.getRange('B5').setValue(new Date());

    // Update incident type breakdown
    let typeRow = 8;
    Object.entries(incidentsByType).forEach(function([type, count]) {
      if (typeRow <= 15) {
        safetyDashboard.getRange(typeRow, 1).setValue(type);
        safetyDashboard.getRange(typeRow, 2).setValue(count);
        typeRow++;
      }
    });

    logEvent('Safety Dashboard updated successfully', 'INFO');

  } catch (e) {
    logEvent(`Error updating Safety Dashboard: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// MASTER UPDATE FUNCTION
// ============================================================================

/**
 * Updates all dashboards
 * Use this for comprehensive updates or time-based triggers
 */
function updateAllDashboards() {
  logEvent('Starting comprehensive dashboard update', 'INFO');

  updateRevenueDashboard();
  updateExpenseDashboard();
  updateJobCostingDashboard();
  updateLabourDashboard();
  updateMaterialsDashboard();
  updateCashflowDashboard();
  updateKPIDashboard();
  updateSafetyDashboard();

  logEvent('All dashboards updated successfully', 'INFO');

  SpreadsheetApp.getUi().alert('All dashboards have been updated successfully!');
}

/**
 * Scheduled dashboard update (set as time-based trigger)
 * Runs daily to keep all dashboards current
 */
function scheduledDashboardUpdate() {
  updateAllDashboards();
  logEvent('Scheduled dashboard update completed', 'INFO');
}
