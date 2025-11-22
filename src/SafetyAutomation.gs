/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - SAFETY AUTOMATION
 * ============================================================================
 *
 * This module handles all safety compliance automation including:
 * - Processing Google Forms submissions (JHA/FLHA/Incident Reports)
 * - Auto-saving form responses to job safety folders
 * - Logging to Safety Log sheet
 * - Creating corrective action entries
 * - Notifying management of incidents
 * - Safety analytics and reporting
 *
 * TRIGGER REQUIRED:
 * - onFormSubmit trigger for safety forms
 * - OR manual execution functions
 *
 * @version 1.0.0
 */

// ============================================================================
// SAFETY FORM SUBMISSION HANDLER
// ============================================================================

/**
 * Handles safety form submissions
 * This is triggered when a Google Form is submitted
 *
 * @param {Object} e - Form submit event object
 */
function onSafetyFormSubmit(e) {
  try {
    logEvent('Processing safety form submission', 'INFO');

    // Extract form response data
    const formResponse = e.response;
    const itemResponses = formResponse.getItemResponses();

    // Parse form data
    const safetyData = parseSafetyFormData(itemResponses, formResponse);

    // Save to Safety Log
    logSafetyEntry(safetyData);

    // Save to job folder
    saveSafetyFormToJobFolder(safetyData, formResponse);

    // Create corrective actions if needed
    if (safetyData.requiresAction) {
      createCorrectiveAction(safetyData);
    }

    // Send notifications
    notifySafetyManagement(safetyData);

    // Update safety dashboard
    updateSafetyDashboard();

    logEvent('Safety form processed successfully', 'INFO');

  } catch (error) {
    logEvent(`Error processing safety form: ${error.message}`, 'ERROR');
    // Notify admin of error
    sendEmail(
      CONFIG.EMAIL.ADMIN_EMAIL,
      'Error Processing Safety Form',
      `An error occurred while processing a safety form submission:\n\n${error.message}`
    );
  }
}

// ============================================================================
// FORM DATA PARSING
// ============================================================================

/**
 * Parses safety form data from form responses
 *
 * @param {Array} itemResponses - Array of form item responses
 * @param {FormResponse} formResponse - The form response object
 * @return {Object} Parsed safety data
 */
function parseSafetyFormData(itemResponses, formResponse) {
  const data = {
    formType: 'Unknown',
    timestamp: formResponse.getTimestamp(),
    respondentEmail: formResponse.getRespondentEmail(),
    jobNumber: '',
    location: '',
    description: '',
    severity: 'Low',
    requiresAction: false,
    responses: {}
  };

  // Parse each response
  itemResponses.forEach(function(itemResponse) {
    const question = itemResponse.getItem().getTitle();
    const answer = itemResponse.getResponse();

    data.responses[question] = answer;

    // Extract key fields based on common question patterns
    if (question.toLowerCase().includes('job number') || question.toLowerCase().includes('job #')) {
      data.jobNumber = answer;
    } else if (question.toLowerCase().includes('form type') || question.toLowerCase().includes('type of form')) {
      data.formType = answer;
    } else if (question.toLowerCase().includes('location') || question.toLowerCase().includes('site')) {
      data.location = answer;
    } else if (question.toLowerCase().includes('description') || question.toLowerCase().includes('details')) {
      data.description = answer;
    } else if (question.toLowerCase().includes('severity') || question.toLowerCase().includes('priority')) {
      data.severity = answer;
    } else if (question.toLowerCase().includes('corrective action') || question.toLowerCase().includes('action required')) {
      data.requiresAction = answer.toLowerCase().includes('yes');
    }
  });

  // Determine severity based on form type if not explicitly set
  if (data.formType.toLowerCase().includes('incident')) {
    data.severity = 'High';
    data.requiresAction = true;
  } else if (data.formType.toLowerCase().includes('near miss')) {
    data.severity = 'Medium';
  }

  return data;
}

// ============================================================================
// SAFETY LOG MANAGEMENT
// ============================================================================

/**
 * Logs safety entry to Safety Log sheet
 *
 * @param {Object} safetyData - Safety data object
 */
function logSafetyEntry(safetyData) {
  try {
    const safetyLogSheet = getSheet(CONFIG.SHEETS.SAFETY_LOG);
    const nextRow = getNextAvailableRow(safetyLogSheet);

    const safetyId = generateSafetyId();

    const logEntry = [
      safetyId,
      safetyData.timestamp,
      safetyData.formType,
      safetyData.jobNumber,
      safetyData.location,
      safetyData.description,
      safetyData.severity,
      safetyData.respondentEmail,
      safetyData.requiresAction ? 'Yes' : 'No',
      'Open', // Status
      '', // Corrective action
      '' // Date resolved
    ];

    safetyLogSheet.getRange(nextRow, 1, 1, logEntry.length).setValues([logEntry]);

    // Highlight critical incidents
    if (safetyData.severity === 'High') {
      safetyLogSheet.getRange(nextRow, 1, 1, logEntry.length).setBackground('#f8d7da');
    } else if (safetyData.severity === 'Medium') {
      safetyLogSheet.getRange(nextRow, 1, 1, logEntry.length).setBackground('#fff3cd');
    }

    safetyData.safetyId = safetyId;

    logEvent(`Logged safety entry: ${safetyId}`, 'INFO');

  } catch (e) {
    logEvent(`Error logging safety entry: ${e.message}`, 'ERROR');
  }
}

/**
 * Generates unique safety ID
 *
 * @return {string} Safety ID
 */
function generateSafetyId() {
  const year = new Date().getFullYear();
  const safetyLogSheet = getSheet(CONFIG.SHEETS.SAFETY_LOG);

  const data = safetyLogSheet.getDataRange().getValues();
  let maxSafetyNum = 0;

  for (let i = 1; i < data.length; i++) {
    const safetyId = data[i][0];
    if (safetyId && typeof safetyId === 'string' && safetyId.includes(year)) {
      const numPart = parseInt(safetyId.split('-')[2]);
      if (numPart > maxSafetyNum) {
        maxSafetyNum = numPart;
      }
    }
  }

  const newNum = (maxSafetyNum + 1).toString().padStart(4, '0');
  return `SAFE-${year}-${newNum}`;
}

// ============================================================================
// SAVE FORMS TO JOB FOLDERS
// ============================================================================

/**
 * Saves safety form response to job's safety folder
 *
 * @param {Object} safetyData - Safety data object
 * @param {FormResponse} formResponse - Form response object
 */
function saveSafetyFormToJobFolder(safetyData, formResponse) {
  try {
    if (!safetyData.jobNumber) {
      logEvent('No job number provided, skipping folder save', 'WARNING');
      return;
    }

    // Get job folder URL
    const jobFolderUrl = getJobFolderUrl(safetyData.jobNumber);
    if (!jobFolderUrl) {
      logEvent(`Job folder not found for: ${safetyData.jobNumber}`, 'WARNING');
      return;
    }

    // Extract folder ID
    const folderId = jobFolderUrl.match(/folders\/([a-zA-Z0-9-_]+)/)[1];
    const jobFolder = DriveApp.getFolderById(folderId);

    // Get safety forms subfolder
    const safetyFolder = getSubfolder(jobFolder, '06 Safety Forms');

    if (!safetyFolder) {
      logEvent('Safety forms folder not found in job folder', 'WARNING');
      return;
    }

    // Create a document with the form responses
    const fileName = `${safetyData.formType} - ${formatDate(safetyData.timestamp)} - ${safetyData.safetyId}`;
    const formDoc = createSafetyFormDocument(safetyData, fileName, safetyFolder);

    logEvent(`Saved safety form to job folder: ${fileName}`, 'INFO');

  } catch (e) {
    logEvent(`Error saving form to job folder: ${e.message}`, 'ERROR');
  }
}

/**
 * Creates a document with safety form data
 *
 * @param {Object} safetyData - Safety data object
 * @param {string} fileName - File name
 * @param {Folder} folder - Destination folder
 * @return {File} Created document
 */
function createSafetyFormDocument(safetyData, fileName, folder) {
  const doc = DocumentApp.create(fileName);
  const body = doc.getBody();

  // Add header
  body.appendParagraph(`SAFETY FORM - ${safetyData.formType.toUpperCase()}`)
    .setHeading(DocumentApp.ParagraphHeading.HEADING1);

  body.appendHorizontalRule();

  // Add metadata
  body.appendParagraph(`Safety ID: ${safetyData.safetyId}`).setBold(true);
  body.appendParagraph(`Date/Time: ${safetyData.timestamp}`);
  body.appendParagraph(`Submitted By: ${safetyData.respondentEmail}`);
  body.appendParagraph(`Job Number: ${safetyData.jobNumber}`);
  body.appendParagraph(`Location: ${safetyData.location}`);
  body.appendParagraph(`Severity: ${safetyData.severity}`);

  body.appendHorizontalRule();

  // Add all responses
  body.appendParagraph('FORM RESPONSES').setHeading(DocumentApp.ParagraphHeading.HEADING2);

  Object.keys(safetyData.responses).forEach(function(question) {
    body.appendParagraph(question).setBold(true);
    body.appendParagraph(safetyData.responses[question]);
    body.appendParagraph('');
  });

  // Move to folder
  const docFile = DriveApp.getFileById(doc.getId());
  docFile.moveTo(folder);

  return docFile;
}

// ============================================================================
// CORRECTIVE ACTIONS
// ============================================================================

/**
 * Creates a corrective action entry
 *
 * @param {Object} safetyData - Safety data object
 */
function createCorrectiveAction(safetyData) {
  try {
    const ss = getActiveSpreadsheet();
    let correctiveSheet = ss.getSheetByName('Corrective Actions');

    // Create sheet if it doesn't exist
    if (!correctiveSheet) {
      correctiveSheet = ss.insertSheet('Corrective Actions');
      const headers = ['Action ID', 'Safety ID', 'Date Created', 'Description', 'Assigned To', 'Due Date', 'Status', 'Completed Date', 'Notes'];
      correctiveSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      correctiveSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');
    }

    const nextRow = getNextAvailableRow(correctiveSheet);
    const actionId = `CA-${safetyData.safetyId}`;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7); // 7 days to complete

    const actionRow = [
      actionId,
      safetyData.safetyId,
      new Date(),
      `Corrective action required for: ${safetyData.description}`,
      CONFIG.EMAIL.SAFETY_MANAGER_EMAIL,
      dueDate,
      'Open',
      '',
      ''
    ];

    correctiveSheet.getRange(nextRow, 1, 1, actionRow.length).setValues([actionRow]);

    logEvent(`Created corrective action: ${actionId}`, 'INFO');

    // Send notification
    sendCorrectiveActionNotification(actionId, safetyData, dueDate);

  } catch (e) {
    logEvent(`Error creating corrective action: ${e.message}`, 'ERROR');
  }
}

/**
 * Sends corrective action notification
 *
 * @param {string} actionId - Action ID
 * @param {Object} safetyData - Safety data
 * @param {Date} dueDate - Due date
 */
function sendCorrectiveActionNotification(actionId, safetyData, dueDate) {
  const subject = `Corrective Action Required: ${actionId}`;
  const body = `
CORRECTIVE ACTION REQUIRED

Action ID: ${actionId}
Safety ID: ${safetyData.safetyId}
Form Type: ${safetyData.formType}
Job Number: ${safetyData.jobNumber}
Location: ${safetyData.location}
Severity: ${safetyData.severity}

Description:
${safetyData.description}

Due Date: ${formatDate(dueDate)}

Please address this safety concern and update the Corrective Actions sheet when completed.

---
This is an automated notification from the BOS system.
  `;

  sendEmail(CONFIG.EMAIL.SAFETY_MANAGER_EMAIL, subject, body);
}

// ============================================================================
// SAFETY NOTIFICATIONS
// ============================================================================

/**
 * Notifies safety management of form submission
 *
 * @param {Object} safetyData - Safety data object
 */
function notifySafetyManagement(safetyData) {
  if (!CONFIG.SAFETY.AUTO_EMAIL_ON_INCIDENT) return;

  // Only send immediate notification for high severity
  if (safetyData.severity !== 'High') return;

  const subject = `URGENT: Safety Incident Reported - ${safetyData.safetyId}`;
  const body = `
URGENT SAFETY INCIDENT

Safety ID: ${safetyData.safetyId}
Form Type: ${safetyData.formType}
Date/Time: ${safetyData.timestamp}
Reported By: ${safetyData.respondentEmail}
Job Number: ${safetyData.jobNumber}
Location: ${safetyData.location}
Severity: HIGH

Description:
${safetyData.description}

Immediate attention required. Please review the Safety Log for full details.

---
This is an automated alert from the BOS system.
  `;

  sendEmail(CONFIG.EMAIL.SAFETY_MANAGER_EMAIL, subject, body);
  sendEmail(CONFIG.EMAIL.ADMIN_EMAIL, subject, body);

  logEvent('Sent urgent safety incident notification', 'INFO');
}

// ============================================================================
// SAFETY ANALYTICS
// ============================================================================

/**
 * Gets safety statistics for a date range
 *
 * @param {Date} startDate - Start date
 * @param {Date} endDate - End date
 * @return {Object} Safety statistics
 */
function getSafetyStatistics(startDate, endDate) {
  const safetyLogSheet = getSheet(CONFIG.SHEETS.SAFETY_LOG);
  const data = safetyLogSheet.getDataRange().getValues();

  const stats = {
    totalIncidents: 0,
    byType: {},
    bySeverity: {High: 0, Medium: 0, Low: 0},
    openActions: 0,
    closedActions: 0,
    averageResolutionTime: 0,
    incidentsByJob: {}
  };

  let totalResolutionDays = 0;
  let resolvedCount = 0;

  for (let i = 1; i < data.length; i++) {
    const incidentDate = new Date(data[i][1]);

    if (incidentDate >= startDate && incidentDate <= endDate) {
      stats.totalIncidents++;

      // By type
      const type = data[i][2];
      stats.byType[type] = (stats.byType[type] || 0) + 1;

      // By severity
      const severity = data[i][6];
      if (stats.bySeverity[severity] !== undefined) {
        stats.bySeverity[severity]++;
      }

      // By job
      const jobNumber = data[i][3];
      stats.incidentsByJob[jobNumber] = (stats.incidentsByJob[jobNumber] || 0) + 1;

      // Actions
      const status = data[i][9];
      if (status === 'Open') {
        stats.openActions++;
      } else {
        stats.closedActions++;

        // Calculate resolution time
        const resolvedDate = new Date(data[i][11]);
        if (resolvedDate && !isNaN(resolvedDate.getTime())) {
          const resolutionDays = (resolvedDate - incidentDate) / (1000 * 60 * 60 * 24);
          totalResolutionDays += resolutionDays;
          resolvedCount++;
        }
      }
    }
  }

  if (resolvedCount > 0) {
    stats.averageResolutionTime = totalResolutionDays / resolvedCount;
  }

  return stats;
}

/**
 * Generates monthly safety report
 *
 * @return {string} Safety report
 */
function generateMonthlySafetyReport() {
  const today = new Date();
  const startDate = new Date(today.getFullYear(), today.getMonth(), 1);
  const endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const stats = getSafetyStatistics(startDate, endDate);

  let report = `MONTHLY SAFETY REPORT\n`;
  report += `Period: ${formatDate(startDate)} to ${formatDate(endDate)}\n`;
  report += `Generated: ${formatDate(new Date())}\n\n`;

  report += `SUMMARY:\n`;
  report += `${'='.repeat(50)}\n`;
  report += `Total Incidents: ${stats.totalIncidents}\n`;
  report += `High Severity: ${stats.bySeverity.High}\n`;
  report += `Medium Severity: ${stats.bySeverity.Medium}\n`;
  report += `Low Severity: ${stats.bySeverity.Low}\n`;
  report += `Open Actions: ${stats.openActions}\n`;
  report += `Closed Actions: ${stats.closedActions}\n`;
  report += `Average Resolution Time: ${stats.averageResolutionTime.toFixed(1)} days\n\n`;

  report += `INCIDENTS BY TYPE:\n`;
  report += `${'-'.repeat(50)}\n`;
  Object.entries(stats.byType).forEach(([type, count]) => {
    report += `${type}: ${count}\n`;
  });

  report += `\nINCIDENTS BY JOB:\n`;
  report += `${'-'.repeat(50)}\n`;
  Object.entries(stats.incidentsByJob).forEach(([job, count]) => {
    report += `${job}: ${count}\n`;
  });

  const ui = SpreadsheetApp.getUi();
  ui.alert('Monthly Safety Report', report, ui.ButtonSet.OK);

  logEvent('Generated monthly safety report', 'INFO');

  return report;
}

/**
 * Calculates incident rate
 * OSHA formula: (Number of injuries and illnesses X 200,000) / Employee hours worked
 *
 * @param {number} incidents - Number of incidents
 * @param {number} hoursWorked - Total hours worked
 * @return {number} Incident rate
 */
function calculateIncidentRate(incidents, hoursWorked) {
  if (hoursWorked === 0) return 0;
  return (incidents * 200000) / hoursWorked;
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Manually create safety log entry
 */
function createManualSafetyEntry() {
  const ui = SpreadsheetApp.getUi();

  // This would typically open a custom dialog
  // For now, showing basic alert
  ui.alert('To create a manual safety entry, please fill out the Google Form or add directly to the Safety Log sheet.');
}

/**
 * Close safety incident
 */
function closeSafetyIncident() {
  const sheet = SpreadsheetApp.getActiveSheet();

  if (sheet.getName() !== CONFIG.SHEETS.SAFETY_LOG) {
    SpreadsheetApp.getUi().alert('Please select a row in the Safety Log sheet');
    return;
  }

  const row = sheet.getActiveRange().getRow();
  if (row === 1) {
    SpreadsheetApp.getUi().alert('Cannot close incident from header row');
    return;
  }

  // Update status
  updateCell(sheet, row, 10, 'Closed');
  updateCell(sheet, row, 12, new Date());

  SpreadsheetApp.getUi().alert('Safety incident closed');
  logEvent(`Closed safety incident at row ${row}`, 'INFO');
}
