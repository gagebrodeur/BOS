/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - MATERIALS & INVENTORY MANAGEMENT
 * ============================================================================
 *
 * This module handles all materials and inventory automation including:
 * - Processing material usage entries
 * - Pushing item costs to jobs
 * - Deducting from inventory
 * - Flagging low stock items
 * - Auto-generating purchase lists
 * - Inventory tracking and reporting
 *
 * TRIGGER REQUIRED:
 * - onEdit trigger for Materials sheet
 * - Time-based trigger for daily stock checks
 * - OR manual execution functions
 *
 * @version 1.0.0
 */

// ============================================================================
// MAIN MATERIAL USAGE PROCESSING
// ============================================================================

/**
 * Processes a material usage entry
 * Main entry point for materials automation
 *
 * @param {number} row - Row number in Materials sheet
 */
function processMaterialUsage(row) {
  try {
    logEvent('Processing material usage from row ' + row, 'INFO');

    const materialsSheet = getSheet(CONFIG.SHEETS.MATERIALS);
    const rowData = materialsSheet.getRange(row, 1, 1, materialsSheet.getLastColumn()).getValues()[0];

    // Extract material usage data
    const materialData = {
      usageId: rowData[0] || generateMaterialUsageId(),
      jobNumber: rowData[1] || '',
      date: rowData[2] || new Date(),
      itemName: rowData[3] || '',
      quantity: parseFloat(rowData[4]) || 0,
      unitCost: parseFloat(rowData[5]) || 0,
      totalCost: 0,
      supplier: rowData[6] || '',
      notes: rowData[7] || '',
      row: row
    };

    // Validate required fields
    if (!materialData.jobNumber || !materialData.itemName || !materialData.quantity) {
      throw new Error('Job Number, Item Name, and Quantity are required fields');
    }

    // Calculate total cost
    materialData.totalCost = materialData.quantity * materialData.unitCost;

    // Update usage ID if auto-generated
    if (!rowData[0]) {
      updateCell(materialsSheet, row, 1, materialData.usageId);
    }

    // Update total cost
    updateCell(materialsSheet, row, 8, materialData.totalCost);

    // Push cost to job
    addMaterialCostToJob(materialData);

    // Deduct from inventory
    deductFromInventory(materialData);

    // Check if stock is low and needs reordering
    checkAndFlagLowStock(materialData.itemName);

    // Update dashboards
    updateMaterialsDashboard();
    updateJobCostingDashboard(materialData.jobNumber);

    // Mark as processed
    const processedColumn = materialsSheet.getLastColumn() + 1;
    updateCell(materialsSheet, row, processedColumn, 'Processed');
    updateCell(materialsSheet, row, processedColumn + 1, new Date());

    logEvent(`Material usage processed: ${materialData.usageId}`, 'INFO');

    return {
      success: true,
      usageId: materialData.usageId,
      totalCost: materialData.totalCost
    };

  } catch (e) {
    logEvent(`Error processing material usage: ${e.message}`, 'ERROR');
    SpreadsheetApp.getUi().alert('Error processing material: ' + e.message);
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// MATERIAL USAGE ID GENERATION
// ============================================================================

/**
 * Generates a unique material usage ID
 * Format: MAT-YYYY-XXXX (e.g., MAT-2025-0001)
 *
 * @return {string} Generated material usage ID
 */
function generateMaterialUsageId() {
  const year = new Date().getFullYear();
  const materialsSheet = getSheet(CONFIG.SHEETS.MATERIALS);

  const data = materialsSheet.getDataRange().getValues();
  let maxMatNum = 0;

  for (let i = 1; i < data.length; i++) {
    const matId = data[i][0];
    if (matId && typeof matId === 'string' && matId.includes(year)) {
      const numPart = parseInt(matId.split('-')[2]);
      if (numPart > maxMatNum) {
        maxMatNum = numPart;
      }
    }
  }

  const newNum = (maxMatNum + 1).toString().padStart(4, '0');
  return `MAT-${year}-${newNum}`;
}

// ============================================================================
// JOB MATERIAL COST TRACKING
// ============================================================================

/**
 * Adds material cost to job sheet
 *
 * @param {Object} materialData - Material usage data
 */
function addMaterialCostToJob(materialData) {
  try {
    const jobSheetId = findJobSheetId(materialData.jobNumber);

    if (!jobSheetId) {
      logEvent(`Job sheet not found for: ${materialData.jobNumber}`, 'WARNING');
      return;
    }

    const jobSheet = SpreadsheetApp.openById(jobSheetId);
    const materialsSheet = jobSheet.getSheetByName('Materials');

    if (!materialsSheet) {
      logEvent(`Materials sheet not found in job: ${materialData.jobNumber}`, 'WARNING');
      return;
    }

    // Add material entry
    const nextRow = getNextAvailableRow(materialsSheet);
    const materialRow = [
      materialData.date,
      materialData.itemName,
      materialData.quantity,
      materialData.unitCost,
      materialData.totalCost,
      materialData.supplier,
      materialData.notes
    ];

    materialsSheet.getRange(nextRow, 1, 1, materialRow.length).setValues([materialRow]);

    // Update job summary
    updateJobSummary(jobSheet, materialData.jobNumber);

    logEvent(`Added material cost to job: ${materialData.jobNumber}`, 'INFO');

  } catch (e) {
    logEvent(`Error adding material to job: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// INVENTORY MANAGEMENT
// ============================================================================

/**
 * Deducts quantity from inventory
 *
 * @param {Object} materialData - Material usage data
 */
function deductFromInventory(materialData) {
  try {
    const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
    const itemRow = findInventoryItemRow(inventorySheet, materialData.itemName);

    if (!itemRow) {
      logEvent(`Item not found in inventory: ${materialData.itemName}`, 'WARNING');
      return;
    }

    // Get current quantity
    const currentQty = parseFloat(inventorySheet.getRange(itemRow, 3).getValue()) || 0;
    const newQty = currentQty - materialData.quantity;

    // Update quantity
    updateCell(inventorySheet, itemRow, 3, newQty);

    // Update last used date
    updateCell(inventorySheet, itemRow, 6, new Date());

    logEvent(`Deducted ${materialData.quantity} ${materialData.itemName} from inventory`, 'INFO');

  } catch (e) {
    logEvent(`Error updating inventory: ${e.message}`, 'ERROR');
  }
}

/**
 * Finds an item row in the inventory sheet
 *
 * @param {Sheet} inventorySheet - The inventory sheet
 * @param {string} itemName - Item name to find
 * @return {number|null} Row number or null if not found
 */
function findInventoryItemRow(inventorySheet, itemName) {
  const data = inventorySheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] && data[i][0].toString().toLowerCase() === itemName.toLowerCase()) {
      return i + 1;
    }
  }

  return null;
}

/**
 * Adds a new item to inventory
 *
 * @param {Object} itemData - Item information
 */
function addInventoryItem(itemData) {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const nextRow = getNextAvailableRow(inventorySheet);

  const newItem = [
    itemData.name,
    itemData.description || '',
    itemData.quantity || 0,
    itemData.unitCost || 0,
    itemData.supplier || '',
    new Date(), // Last used
    itemData.reorderPoint || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD,
    itemData.category || 'General',
    itemData.location || ''
  ];

  inventorySheet.getRange(nextRow, 1, 1, newItem.length).setValues([newItem]);

  logEvent(`Added new inventory item: ${itemData.name}`, 'INFO');
}

// ============================================================================
// LOW STOCK ALERTS
// ============================================================================

/**
 * Checks if an item is low on stock and flags it
 *
 * @param {string} itemName - Item name to check
 */
function checkAndFlagLowStock(itemName) {
  try {
    const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
    const itemRow = findInventoryItemRow(inventorySheet, itemName);

    if (!itemRow) return;

    const currentQty = parseFloat(inventorySheet.getRange(itemRow, 3).getValue()) || 0;
    const reorderPoint = parseFloat(inventorySheet.getRange(itemRow, 7).getValue()) || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD;

    if (currentQty <= reorderPoint) {
      // Flag as low stock
      inventorySheet.getRange(itemRow, 1, 1, inventorySheet.getLastColumn()).setBackground('#fff3cd');

      // Send alert if below auto-purchase threshold
      if (currentQty <= CONFIG.INVENTORY.AUTO_PURCHASE_THRESHOLD) {
        sendLowStockAlert(itemName, currentQty, reorderPoint);
        addToAutoPurchaseList(itemName, currentQty, reorderPoint);
      }

      logEvent(`Low stock alert: ${itemName} (${currentQty} remaining)`, 'WARNING');
    }

  } catch (e) {
    logEvent(`Error checking stock levels: ${e.message}`, 'ERROR');
  }
}

/**
 * Sends low stock alert email
 *
 * @param {string} itemName - Item name
 * @param {number} currentQty - Current quantity
 * @param {number} reorderPoint - Reorder point
 */
function sendLowStockAlert(itemName, currentQty, reorderPoint) {
  const subject = `Low Stock Alert: ${itemName}`;
  const body = `
LOW STOCK ALERT

Item: ${itemName}
Current Quantity: ${currentQty}
Reorder Point: ${reorderPoint}

This item has reached critical stock levels and needs to be reordered.

Please review the Auto-Purchase List and place an order.

---
This is an automated alert from the BOS system.
  `;

  sendEmail(CONFIG.EMAIL.ADMIN_EMAIL, subject, body);
}

/**
 * Adds item to auto-purchase list
 *
 * @param {string} itemName - Item name
 * @param {number} currentQty - Current quantity
 * @param {number} reorderPoint - Reorder point
 */
function addToAutoPurchaseList(itemName, currentQty, reorderPoint) {
  try {
    const ss = getActiveSpreadsheet();
    let purchaseSheet = ss.getSheetByName('Auto-Purchase List');

    // Create sheet if it doesn't exist
    if (!purchaseSheet) {
      purchaseSheet = ss.insertSheet('Auto-Purchase List');
      const headers = ['Item Name', 'Current Qty', 'Reorder Point', 'Suggested Order Qty', 'Date Added', 'Status'];
      purchaseSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      purchaseSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');
    }

    // Check if item already in list
    const data = purchaseSheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (data[i][0] === itemName && data[i][5] !== 'Ordered') {
        // Update existing entry
        updateCell(purchaseSheet, i + 1, 2, currentQty);
        updateCell(purchaseSheet, i + 1, 5, new Date());
        return;
      }
    }

    // Add new entry
    const nextRow = getNextAvailableRow(purchaseSheet);
    const suggestedQty = Math.max(reorderPoint * 2, 10); // Order enough to get back to safe levels

    const purchaseRow = [
      itemName,
      currentQty,
      reorderPoint,
      suggestedQty,
      new Date(),
      'Needed'
    ];

    purchaseSheet.getRange(nextRow, 1, 1, purchaseRow.length).setValues([purchaseRow]);

    logEvent(`Added ${itemName} to auto-purchase list`, 'INFO');

  } catch (e) {
    logEvent(`Error adding to purchase list: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// INVENTORY REPORTS
// ============================================================================

/**
 * Generates inventory status report
 *
 * @return {string} Formatted inventory report
 */
function generateInventoryReport() {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const data = inventorySheet.getDataRange().getValues();

  let report = `INVENTORY STATUS REPORT\n`;
  report += `Generated: ${formatDate(new Date())}\n\n`;

  let totalValue = 0;
  let lowStockItems = [];
  let outOfStockItems = [];

  for (let i = 1; i < data.length; i++) {
    const itemName = data[i][0];
    const qty = parseFloat(data[i][2]) || 0;
    const unitCost = parseFloat(data[i][3]) || 0;
    const reorderPoint = parseFloat(data[i][6]) || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD;

    const itemValue = qty * unitCost;
    totalValue += itemValue;

    if (qty === 0) {
      outOfStockItems.push(itemName);
    } else if (qty <= reorderPoint) {
      lowStockItems.push({name: itemName, qty: qty, reorder: reorderPoint});
    }
  }

  report += `Total Inventory Value: ${formatCurrency(totalValue)}\n`;
  report += `Total Items: ${data.length - 1}\n`;
  report += `Out of Stock Items: ${outOfStockItems.length}\n`;
  report += `Low Stock Items: ${lowStockItems.length}\n\n`;

  if (outOfStockItems.length > 0) {
    report += `OUT OF STOCK:\n`;
    report += `${'='.repeat(50)}\n`;
    outOfStockItems.forEach(item => report += `- ${item}\n`);
    report += `\n`;
  }

  if (lowStockItems.length > 0) {
    report += `LOW STOCK ITEMS:\n`;
    report += `${'='.repeat(50)}\n`;
    lowStockItems.forEach(item => {
      report += `- ${item.name}: ${item.qty} remaining (reorder at ${item.reorder})\n`;
    });
  }

  const ui = SpreadsheetApp.getUi();
  ui.alert('Inventory Report', report, ui.ButtonSet.OK);

  logEvent('Generated inventory report', 'INFO');

  return report;
}

/**
 * Gets material usage summary for a date range
 *
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @return {Object} Usage summary
 */
function getMaterialUsageSummary(startDate, endDate) {
  const materialsSheet = getSheet(CONFIG.SHEETS.MATERIALS);
  const data = materialsSheet.getDataRange().getValues();

  const summary = {
    totalCost: 0,
    itemsUsed: {},
    jobBreakdown: {}
  };

  for (let i = 1; i < data.length; i++) {
    const date = new Date(data[i][2]);

    if (date >= startDate && date <= endDate) {
      const itemName = data[i][3];
      const quantity = parseFloat(data[i][4]) || 0;
      const cost = parseFloat(data[i][7]) || 0;
      const jobNumber = data[i][1];

      summary.totalCost += cost;

      // Track by item
      if (summary.itemsUsed[itemName]) {
        summary.itemsUsed[itemName].quantity += quantity;
        summary.itemsUsed[itemName].cost += cost;
      } else {
        summary.itemsUsed[itemName] = {quantity: quantity, cost: cost};
      }

      // Track by job
      if (summary.jobBreakdown[jobNumber]) {
        summary.jobBreakdown[jobNumber] += cost;
      } else {
        summary.jobBreakdown[jobNumber] = cost;
      }
    }
  }

  return summary;
}

// ============================================================================
// INVENTORY VALUATION
// ============================================================================

/**
 * Calculates total inventory value
 *
 * @return {number} Total inventory value
 */
function calculateInventoryValue() {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const data = inventorySheet.getDataRange().getValues();

  let totalValue = 0;

  for (let i = 1; i < data.length; i++) {
    const qty = parseFloat(data[i][2]) || 0;
    const unitCost = parseFloat(data[i][3]) || 0;
    totalValue += qty * unitCost;
  }

  return totalValue;
}

/**
 * Gets inventory value by category
 *
 * @return {Object} Value breakdown by category
 */
function getInventoryValueByCategory() {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const data = inventorySheet.getDataRange().getValues();

  const categoryValues = {};

  for (let i = 1; i < data.length; i++) {
    const qty = parseFloat(data[i][2]) || 0;
    const unitCost = parseFloat(data[i][3]) || 0;
    const category = data[i][7] || 'Uncategorized';
    const value = qty * unitCost;

    if (categoryValues[category]) {
      categoryValues[category] += value;
    } else {
      categoryValues[category] = value;
    }
  }

  return categoryValues;
}

// ============================================================================
// TRIGGER HANDLERS
// ============================================================================

/**
 * onEdit trigger for Materials sheet
 *
 * @param {Object} e - Edit event
 */
function onMaterialEdit(e) {
  if (!e) return;

  const sheet = e.range.getSheet();

  if (sheet.getName() !== CONFIG.SHEETS.MATERIALS) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();

  // Trigger when quantity (column 5) is entered
  if (col !== 5 || row === 1) return;

  // Check if already processed
  const lastCol = sheet.getLastColumn();
  const processedFlag = sheet.getRange(row, lastCol).getValue();

  if (processedFlag === 'Processed') return;

  Utilities.sleep(1000);

  processMaterialUsage(row);
}

/**
 * Daily stock check (set as time-based trigger)
 */
function dailyStockCheck() {
  const inventorySheet = getSheet(CONFIG.SHEETS.INVENTORY);
  const data = inventorySheet.getDataRange().getValues();

  let alertCount = 0;

  for (let i = 1; i < data.length; i++) {
    const itemName = data[i][0];
    checkAndFlagLowStock(itemName);

    const currentQty = parseFloat(data[i][2]) || 0;
    const reorderPoint = parseFloat(data[i][6]) || CONFIG.INVENTORY.LOW_STOCK_THRESHOLD;

    if (currentQty <= reorderPoint) {
      alertCount++;
    }
  }

  logEvent(`Daily stock check complete. ${alertCount} items need attention.`, 'INFO');
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Process material from selected row
 */
function processMaterialFromSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.MATERIALS) {
    SpreadsheetApp.getUi().alert('Please select a row in the Materials sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();

  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot process material from header row');
    return;
  }

  const result = processMaterialUsage(row);

  if (result.success) {
    SpreadsheetApp.getUi().alert(`Material usage ${result.usageId} processed!\nTotal Cost: ${formatCurrency(result.totalCost)}`);
  }
}
