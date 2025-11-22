/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - JOB CREATION AUTOMATION
 * ============================================================================
 *
 * This module handles all job creation automation including:
 * - Auto-generation of job folders with subfolder structure
 * - Creation of job sheets from templates
 * - Linking folders and sheets back to Job Hub
 * - Adding jobs to scheduling system
 *
 * TRIGGER REQUIRED:
 * - onEdit trigger for Job Hub sheet
 * - OR manual execution of createNewJob() function
 *
 * @version 1.0.0
 */

// ============================================================================
// MAIN JOB CREATION FUNCTION
// ============================================================================

/**
 * Creates a new job with all necessary folders and sheets
 * This is the main entry point for job creation
 *
 * @param {number} row - Row number in Job Hub where the job was added
 */
function createNewJob(row) {
  try {
    logEvent('Starting job creation process for row ' + row, 'INFO');

    const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);
    const rowData = jobHubSheet.getRange(row, 1, 1, jobHubSheet.getLastColumn()).getValues()[0];

    // Extract job details from the row
    // Adjust column indices based on your Job Hub structure
    const jobData = {
      jobNumber: rowData[0] || generateJobNumber(),
      customerName: rowData[1] || 'Unknown Customer',
      address: rowData[2] || '',
      startDate: rowData[3] || new Date(),
      description: rowData[4] || '',
      status: rowData[5] || 'Open',
      row: row
    };

    // Validate required fields
    if (!jobData.customerName || jobData.customerName === '') {
      throw new Error('Customer name is required to create a job');
    }

    // Create job folder structure
    const jobFolder = createJobFolderStructure(jobData);

    // Create job sheet from template
    const jobSheet = createJobSheet(jobData, jobFolder);

    // Update Job Hub with links
    updateJobHubWithLinks(row, jobData.jobNumber, jobFolder, jobSheet);

    // Add to scheduling
    addJobToSchedule(jobData);

    // Send notification
    notifyJobCreation(jobData);

    logEvent(`Job created successfully: ${jobData.jobNumber}`, 'INFO');

    return {
      success: true,
      jobNumber: jobData.jobNumber,
      folderId: jobFolder.getId(),
      sheetId: jobSheet.getId()
    };

  } catch (e) {
    logEvent(`Error creating job: ${e.message}`, 'ERROR');
    SpreadsheetApp.getUi().alert('Error creating job: ' + e.message);
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// FOLDER CREATION FUNCTIONS
// ============================================================================

/**
 * Creates the complete folder structure for a job
 *
 * @param {Object} jobData - Job information object
 * @return {Folder} The main job folder
 */
function createJobFolderStructure(jobData) {
  const masterFolder = getFolder(CONFIG.FOLDERS.MASTER_JOBS_FOLDER_ID);

  // Create main job folder
  const jobFolderName = `${jobData.jobNumber} - ${jobData.customerName}`;
  const jobFolder = createFolder(jobFolderName, masterFolder);

  // Create all subfolders
  CONFIG.JOB_SUBFOLDERS.forEach(function(subfolderName) {
    createFolder(subfolderName, jobFolder);
  });

  logEvent(`Created folder structure for job: ${jobData.jobNumber}`, 'INFO');

  return jobFolder;
}

// ============================================================================
// JOB SHEET CREATION FUNCTIONS
// ============================================================================

/**
 * Creates a job sheet from the template
 *
 * @param {Object} jobData - Job information object
 * @param {Folder} jobFolder - The job's folder
 * @return {File} The created job sheet file
 */
function createJobSheet(jobData, jobFolder) {
  const templateId = CONFIG.FOLDERS.JOB_SHEET_TEMPLATE_ID;
  const sheetName = `${jobData.jobNumber} - Job Sheet`;

  // Copy template to job folder
  const jobSheetFile = copyTemplate(templateId, sheetName, jobFolder);

  // Open the copied sheet and populate data
  const jobSheet = SpreadsheetApp.openById(jobSheetFile.getId());
  populateJobSheetData(jobSheet, jobData, jobFolder);

  logEvent(`Created job sheet for: ${jobData.jobNumber}`, 'INFO');

  return jobSheetFile;
}

/**
 * Populates the job sheet with initial data
 *
 * @param {Spreadsheet} jobSheet - The job sheet spreadsheet
 * @param {Object} jobData - Job information object
 * @param {Folder} jobFolder - The job's folder
 */
function populateJobSheetData(jobSheet, jobData, jobFolder) {
  // Assumes template has a "Job Info" sheet with specific cells
  // Adjust cell references based on your template structure
  const infoSheet = jobSheet.getSheetByName('Job Info') || jobSheet.getSheets()[0];

  // Populate job information
  infoSheet.getRange('B2').setValue(jobData.jobNumber);
  infoSheet.getRange('B3').setValue(jobData.customerName);
  infoSheet.getRange('B4').setValue(jobData.address);
  infoSheet.getRange('B5').setValue(jobData.startDate);
  infoSheet.getRange('B6').setValue(jobData.description);
  infoSheet.getRange('B7').setValue(jobData.status);
  infoSheet.getRange('B8').setValue(jobFolder.getUrl());
  infoSheet.getRange('B9').setValue(new Date()); // Date created
  infoSheet.getRange('B10').setValue(getCurrentUserEmail()); // Created by

  // Initialize cost tracking sections
  initializeJobCostTracking(jobSheet);

  logEvent(`Populated data in job sheet for: ${jobData.jobNumber}`, 'INFO');
}

/**
 * Initializes cost tracking sections in the job sheet
 *
 * @param {Spreadsheet} jobSheet - The job sheet spreadsheet
 */
function initializeJobCostTracking(jobSheet) {
  // Check if cost tracking sheets exist, create if not
  const costSheetNames = ['Revenue', 'Labour', 'Materials', 'Expenses', 'Summary'];

  costSheetNames.forEach(function(sheetName) {
    let sheet = jobSheet.getSheetByName(sheetName);
    if (!sheet) {
      sheet = jobSheet.insertSheet(sheetName);
      setupCostTrackingSheet(sheet, sheetName);
    }
  });
}

/**
 * Sets up headers and formulas for cost tracking sheets
 *
 * @param {Sheet} sheet - The sheet to set up
 * @param {string} sheetType - Type of cost tracking (Revenue, Labour, etc.)
 */
function setupCostTrackingSheet(sheet, sheetType) {
  const headers = {
    'Revenue': ['Date', 'Invoice #', 'Description', 'Amount', 'Status', 'Notes'],
    'Labour': ['Date', 'Employee', 'Hours', 'Rate', 'Total', 'Notes'],
    'Materials': ['Date', 'Item', 'Quantity', 'Unit Cost', 'Total', 'Supplier', 'Notes'],
    'Expenses': ['Date', 'Category', 'Description', 'Amount', 'Receipt', 'Notes'],
    'Summary': ['Category', 'Budgeted', 'Actual', 'Variance', 'Variance %']
  };

  const headerRow = headers[sheetType] || ['Date', 'Description', 'Amount', 'Notes'];

  // Set headers
  sheet.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);

  // Format header row
  const headerRange = sheet.getRange(1, 1, 1, headerRow.length);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#4285f4');
  headerRange.setFontColor('#ffffff');

  // Set up summary sheet with categories
  if (sheetType === 'Summary') {
    const categories = ['Revenue', 'Labour', 'Materials', 'Expenses', 'Net Profit'];
    const categoryRange = sheet.getRange(2, 1, categories.length, 1);
    categoryRange.setValues(categories.map(cat => [cat]));
  }

  // Auto-resize columns
  for (let i = 1; i <= headerRow.length; i++) {
    sheet.autoResizeColumn(i);
  }
}

// ============================================================================
// JOB HUB UPDATE FUNCTIONS
// ============================================================================

/**
 * Updates the Job Hub with links to folder and sheet
 *
 * @param {number} row - Row number in Job Hub
 * @param {string} jobNumber - Job number
 * @param {Folder} jobFolder - The job folder
 * @param {File} jobSheet - The job sheet file
 */
function updateJobHubWithLinks(row, jobNumber, jobFolder, jobSheet) {
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);

  // Update job number if it was auto-generated
  updateCell(jobHubSheet, row, 1, jobNumber);

  // Add folder link (adjust column based on your structure)
  const folderLinkColumn = 7; // Column G
  const folderFormula = `=HYPERLINK("${jobFolder.getUrl()}", "Open Folder")`;
  updateCell(jobHubSheet, row, folderLinkColumn, folderFormula);

  // Add sheet link
  const sheetLinkColumn = 8; // Column H
  const sheetFormula = `=HYPERLINK("${jobSheet.getUrl()}", "Open Sheet")`;
  updateCell(jobHubSheet, row, sheetLinkColumn, sheetFormula);

  // Add creation timestamp
  const timestampColumn = 9; // Column I
  updateCell(jobHubSheet, row, timestampColumn, new Date());

  logEvent(`Updated Job Hub with links for: ${jobNumber}`, 'INFO');
}

// ============================================================================
// SCHEDULING FUNCTIONS
// ============================================================================

/**
 * Adds a new job to the scheduling sheet
 *
 * @param {Object} jobData - Job information object
 */
function addJobToSchedule(jobData) {
  try {
    const scheduleSheet = getSheet(CONFIG.SHEETS.SCHEDULE);
    const nextRow = getNextAvailableRow(scheduleSheet);

    // Add job to schedule (adjust columns based on your schedule structure)
    const scheduleData = [
      jobData.jobNumber,
      jobData.customerName,
      jobData.address,
      jobData.startDate,
      jobData.status,
      '', // Assigned crew
      '', // Scheduled end date
      '' // Notes
    ];

    scheduleSheet.getRange(nextRow, 1, 1, scheduleData.length).setValues([scheduleData]);

    logEvent(`Added job to schedule: ${jobData.jobNumber}`, 'INFO');
  } catch (e) {
    logEvent(`Could not add job to schedule: ${e.message}`, 'WARNING');
  }
}

// ============================================================================
// NOTIFICATION FUNCTIONS
// ============================================================================

/**
 * Sends notification email when a new job is created
 *
 * @param {Object} jobData - Job information object
 */
function notifyJobCreation(jobData) {
  const subject = `New Job Created: ${jobData.jobNumber}`;
  const body = `
A new job has been created in the BOS system:

Job Number: ${jobData.jobNumber}
Customer: ${jobData.customerName}
Address: ${jobData.address}
Start Date: ${formatDate(jobData.startDate)}
Description: ${jobData.description}
Status: ${jobData.status}

Created by: ${getCurrentUserEmail()}
Created on: ${formatDate(new Date())}

Please review and assign resources as needed.

---
This is an automated message from the BOS system.
  `;

  sendEmail(CONFIG.EMAIL.ADMIN_EMAIL, subject, body);
}

// ============================================================================
// TRIGGER HANDLERS
// ============================================================================

/**
 * onEdit trigger handler for Job Hub
 * Automatically creates job when a new row is added
 *
 * @param {Object} e - The edit event object
 */
function onJobHubEdit(e) {
  if (!e) return;

  const sheet = e.range.getSheet();

  // Only run on Job Hub sheet
  if (sheet.getName() !== CONFIG.SHEETS.JOB_HUB) return;

  const row = e.range.getRow();
  const col = e.range.getColumn();

  // Only trigger on new customer name entry (column 2)
  if (col !== 2 || row === 1) return; // Skip header row

  // Check if this job has already been created (check for folder link)
  const folderLinkColumn = 7;
  const existingLink = sheet.getRange(row, folderLinkColumn).getValue();

  if (existingLink && existingLink !== '') {
    // Job already exists, don't recreate
    return;
  }

  // Small delay to ensure user finished typing
  Utilities.sleep(1000);

  // Create the job
  createNewJob(row);
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Creates a job from the currently selected row
 * Use this to manually create a job if auto-creation didn't work
 */
function createJobFromSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.JOB_HUB) {
    SpreadsheetApp.getUi().alert('Please select a row in the Job Hub sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();

  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot create job from header row');
    return;
  }

  const result = createNewJob(row);

  if (result.success) {
    SpreadsheetApp.getUi().alert(`Job ${result.jobNumber} created successfully!`);
  }
}

/**
 * Test function - creates a sample job
 */
function testJobCreation() {
  const jobHubSheet = getSheet(CONFIG.SHEETS.JOB_HUB);
  const testRow = getNextAvailableRow(jobHubSheet);

  // Add test data
  const testData = [
    'TEST-2025-9999',
    'Test Customer Inc.',
    '123 Test Street, Test City, TS 12345',
    new Date(),
    'Test job for system validation',
    'Open'
  ];

  jobHubSheet.getRange(testRow, 1, 1, testData.length).setValues([testData]);

  // Create the job
  Utilities.sleep(500);
  createNewJob(testRow);
}
