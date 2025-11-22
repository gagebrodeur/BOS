/**
 * ============================================================================
 * BOS APPS SCRIPT SYSTEM - DOCUMENT CONTROL
 * ============================================================================
 *
 * This module handles document control and version management including:
 * - Auto-generating version numbers for SOPs and policies
 * - Moving older versions to archive subfolder
 * - Updating master document index
 * - Enforcing naming conventions
 * - Document approval workflows
 * - Revision history tracking
 *
 * TRIGGER REQUIRED:
 * - Time-based trigger to monitor document folder
 * - OR manual execution functions
 *
 * @version 1.0.0
 */

// ============================================================================
// DOCUMENT UPLOAD AND VERSIONING
// ============================================================================

/**
 * Processes a new document upload
 * Checks naming convention, assigns version, archives old versions
 *
 * @param {File} file - The uploaded file
 * @return {Object} Processing result
 */
function processDocumentUpload(file) {
  try {
    logEvent(`Processing document upload: ${file.getName()}`, 'INFO');

    const fileName = file.getName();

    // Parse document name
    const docInfo = parseDocumentName(fileName);

    if (!docInfo.isValid) {
      // Attempt to fix naming convention
      const correctedName = suggestDocumentName(fileName);
      logEvent(`Invalid document name: ${fileName}. Suggested: ${correctedName}`, 'WARNING');

      return {
        success: false,
        error: 'Invalid naming convention',
        suggestion: correctedName
      };
    }

    // Check for existing versions
    const existingVersions = findExistingVersions(docInfo.docType, docInfo.docName);

    if (existingVersions.length > 0) {
      // Archive previous versions
      archiveOldVersions(existingVersions);

      // Increment version
      const latestVersion = getLatestVersion(existingVersions);
      docInfo.version = incrementVersion(latestVersion);
    } else {
      // First version
      docInfo.version = '1.0';
    }

    // Rename file with proper versioning
    const newFileName = formatDocumentName(docInfo);
    file.setName(newFileName);

    // Update document control index
    updateDocumentIndex(docInfo, file);

    logEvent(`Document processed: ${newFileName}`, 'INFO');

    return {
      success: true,
      fileName: newFileName,
      version: docInfo.version
    };

  } catch (e) {
    logEvent(`Error processing document: ${e.message}`, 'ERROR');
    return {
      success: false,
      error: e.message
    };
  }
}

// ============================================================================
// DOCUMENT NAME PARSING
// ============================================================================

/**
 * Parses a document name according to naming convention
 * Expected format: {DOC_TYPE} - {NAME} - v{VERSION}
 *
 * @param {string} fileName - File name to parse
 * @return {Object} Parsed document information
 */
function parseDocumentName(fileName) {
  // Remove file extension
  const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');

  // Expected format: DOC_TYPE - NAME - v1.0
  const regex = /^(.+?)\s*-\s*(.+?)\s*-\s*v(\d+\.\d+)$/i;
  const match = nameWithoutExt.match(regex);

  if (match) {
    return {
      isValid: true,
      docType: match[1].trim(),
      docName: match[2].trim(),
      version: match[3],
      extension: fileName.split('.').pop()
    };
  }

  // Try without version (new upload)
  const regexNoVersion = /^(.+?)\s*-\s*(.+?)$/;
  const matchNoVersion = nameWithoutExt.match(regexNoVersion);

  if (matchNoVersion) {
    return {
      isValid: true,
      docType: matchNoVersion[1].trim(),
      docName: matchNoVersion[2].trim(),
      version: '1.0',
      extension: fileName.split('.').pop()
    };
  }

  return {
    isValid: false,
    fileName: fileName
  };
}

/**
 * Suggests a proper document name
 *
 * @param {string} fileName - Original file name
 * @return {string} Suggested name
 */
function suggestDocumentName(fileName) {
  const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
  const extension = fileName.split('.').pop();

  // Default suggestion
  return `SOP - ${nameWithoutExt} - v1.0.${extension}`;
}

/**
 * Formats document name according to convention
 *
 * @param {Object} docInfo - Document information object
 * @return {string} Formatted file name
 */
function formatDocumentName(docInfo) {
  return `${docInfo.docType} - ${docInfo.docName} - v${docInfo.version}.${docInfo.extension}`;
}

// ============================================================================
// VERSION MANAGEMENT
// ============================================================================

/**
 * Finds existing versions of a document
 *
 * @param {string} docType - Document type
 * @param {string} docName - Document name
 * @return {Array} Array of file objects
 */
function findExistingVersions(docType, docName) {
  const docControlFolder = getFolder(CONFIG.FOLDERS.DOCUMENT_CONTROL_FOLDER_ID);

  const files = docControlFolder.getFiles();
  const existingVersions = [];

  while (files.hasNext()) {
    const file = files.next();
    const fileName = file.getName();
    const parsed = parseDocumentName(fileName);

    if (parsed.isValid && parsed.docType === docType && parsed.docName === docName) {
      existingVersions.push({
        file: file,
        version: parsed.version
      });
    }
  }

  return existingVersions;
}

/**
 * Gets the latest version number from existing versions
 *
 * @param {Array} existingVersions - Array of version objects
 * @return {string} Latest version number
 */
function getLatestVersion(existingVersions) {
  let maxVersion = 0;

  existingVersions.forEach(function(versionObj) {
    const version = parseFloat(versionObj.version);
    if (version > maxVersion) {
      maxVersion = version;
    }
  });

  return maxVersion.toString();
}

/**
 * Increments version number
 *
 * @param {string} currentVersion - Current version number
 * @return {string} New version number
 */
function incrementVersion(currentVersion) {
  const version = parseFloat(currentVersion);
  const newVersion = version + CONFIG.DOCUMENT_CONTROL.VERSION_INCREMENT;
  return newVersion.toFixed(1);
}

// ============================================================================
// ARCHIVE MANAGEMENT
// ============================================================================

/**
 * Archives old versions of a document
 *
 * @param {Array} versionsToArchive - Array of version objects to archive
 */
function archiveOldVersions(versionsToArchive) {
  try {
    const docControlFolder = getFolder(CONFIG.FOLDERS.DOCUMENT_CONTROL_FOLDER_ID);

    // Get or create archive folder
    let archiveFolder = getSubfolder(docControlFolder, CONFIG.DOCUMENT_CONTROL.ARCHIVE_FOLDER_NAME);

    if (!archiveFolder) {
      archiveFolder = createFolder(CONFIG.DOCUMENT_CONTROL.ARCHIVE_FOLDER_NAME, docControlFolder);
    }

    // Move each old version to archive
    versionsToArchive.forEach(function(versionObj) {
      versionObj.file.moveTo(archiveFolder);
      logEvent(`Archived version ${versionObj.version} of ${versionObj.file.getName()}`, 'INFO');
    });

  } catch (e) {
    logEvent(`Error archiving old versions: ${e.message}`, 'ERROR');
  }
}

/**
 * Restores a document from archive
 *
 * @param {string} fileName - Name of file to restore
 * @return {boolean} Success status
 */
function restoreFromArchive(fileName) {
  try {
    const docControlFolder = getFolder(CONFIG.FOLDERS.DOCUMENT_CONTROL_FOLDER_ID);
    const archiveFolder = getSubfolder(docControlFolder, CONFIG.DOCUMENT_CONTROL.ARCHIVE_FOLDER_NAME);

    if (!archiveFolder) {
      logEvent('Archive folder not found', 'WARNING');
      return false;
    }

    const files = archiveFolder.getFilesByName(fileName);

    if (files.hasNext()) {
      const file = files.next();
      file.moveTo(docControlFolder);
      logEvent(`Restored ${fileName} from archive`, 'INFO');
      return true;
    } else {
      logEvent(`File ${fileName} not found in archive`, 'WARNING');
      return false;
    }

  } catch (e) {
    logEvent(`Error restoring from archive: ${e.message}`, 'ERROR');
    return false;
  }
}

// ============================================================================
// DOCUMENT INDEX MANAGEMENT
// ============================================================================

/**
 * Updates the document control index sheet
 *
 * @param {Object} docInfo - Document information
 * @param {File} file - The document file
 */
function updateDocumentIndex(docInfo, file) {
  try {
    const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);

    // Find existing entry
    const existingRow = findDocumentInIndex(docInfo.docType, docInfo.docName);

    const docData = [
      docInfo.docType,
      docInfo.docName,
      docInfo.version,
      new Date(), // Last updated
      getCurrentUserEmail(), // Updated by
      file.getUrl(),
      'Current',
      file.getSize(),
      formatDate(file.getDateCreated())
    ];

    if (existingRow) {
      // Update existing entry
      docControlSheet.getRange(existingRow, 1, 1, docData.length).setValues([docData]);
    } else {
      // Add new entry
      const nextRow = getNextAvailableRow(docControlSheet);
      docControlSheet.getRange(nextRow, 1, 1, docData.length).setValues([docData]);
    }

    logEvent(`Updated document index for: ${docInfo.docName}`, 'INFO');

  } catch (e) {
    logEvent(`Error updating document index: ${e.message}`, 'ERROR');
  }
}

/**
 * Finds a document in the index
 *
 * @param {string} docType - Document type
 * @param {string} docName - Document name
 * @return {number|null} Row number or null
 */
function findDocumentInIndex(docType, docName) {
  const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);
  const data = docControlSheet.getDataRange().getValues();

  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === docType && data[i][1] === docName) {
      return i + 1;
    }
  }

  return null;
}

// ============================================================================
// DOCUMENT APPROVAL WORKFLOW
// ============================================================================

/**
 * Initiates document approval workflow
 *
 * @param {string} docType - Document type
 * @param {string} docName - Document name
 * @param {Array} approvers - Array of approver email addresses
 */
function initiateApproval(docType, docName, approvers) {
  try {
    const docInfo = {docType: docType, docName: docName};
    const docRow = findDocumentInIndex(docType, docName);

    if (!docRow) {
      throw new Error('Document not found in index');
    }

    const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);
    const docUrl = docControlSheet.getRange(docRow, 6).getValue();

    // Create approval record
    const ss = getActiveSpreadsheet();
    let approvalSheet = ss.getSheetByName('Document Approvals');

    if (!approvalSheet) {
      approvalSheet = ss.insertSheet('Document Approvals');
      const headers = ['Document Type', 'Document Name', 'Version', 'Requested Date', 'Requested By', 'Approver', 'Status', 'Approved Date', 'Comments'];
      approvalSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      approvalSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');
    }

    // Add approval request for each approver
    approvers.forEach(function(approverEmail) {
      const nextRow = getNextAvailableRow(approvalSheet);
      const version = docControlSheet.getRange(docRow, 3).getValue();

      const approvalRow = [
        docType,
        docName,
        version,
        new Date(),
        getCurrentUserEmail(),
        approverEmail,
        'Pending',
        '',
        ''
      ];

      approvalSheet.getRange(nextRow, 1, 1, approvalRow.length).setValues([approvalRow]);

      // Send approval request email
      sendApprovalRequest(approverEmail, docType, docName, version, docUrl);
    });

    // Update document status
    updateCell(docControlSheet, docRow, 7, 'Pending Approval');

    logEvent(`Initiated approval for: ${docName}`, 'INFO');

  } catch (e) {
    logEvent(`Error initiating approval: ${e.message}`, 'ERROR');
  }
}

/**
 * Sends approval request email
 *
 * @param {string} approverEmail - Approver's email
 * @param {string} docType - Document type
 * @param {string} docName - Document name
 * @param {string} version - Version number
 * @param {string} docUrl - Document URL
 */
function sendApprovalRequest(approverEmail, docType, docName, version, docUrl) {
  const subject = `Document Approval Required: ${docName}`;
  const body = `
DOCUMENT APPROVAL REQUEST

You have been requested to review and approve the following document:

Document Type: ${docType}
Document Name: ${docName}
Version: ${version}

Document Link: ${docUrl}

Please review the document and update the Document Approvals sheet with your approval status.

Requested by: ${getCurrentUserEmail()}
Date: ${formatDate(new Date())}

---
This is an automated notification from the BOS system.
  `;

  sendEmail(approverEmail, subject, body);
}

// ============================================================================
// DOCUMENT REPORTS
// ============================================================================

/**
 * Generates document control report
 *
 * @return {string} Report text
 */
function generateDocumentControlReport() {
  const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);
  const data = docControlSheet.getDataRange().getValues();

  let report = `DOCUMENT CONTROL REPORT\n`;
  report += `Generated: ${formatDate(new Date())}\n\n`;

  const byType = {};
  let totalDocs = 0;
  let pendingApproval = 0;

  for (let i = 1; i < data.length; i++) {
    totalDocs++;
    const docType = data[i][0];
    const status = data[i][6];

    byType[docType] = (byType[docType] || 0) + 1;

    if (status === 'Pending Approval') {
      pendingApproval++;
    }
  }

  report += `Total Documents: ${totalDocs}\n`;
  report += `Pending Approval: ${pendingApproval}\n\n`;

  report += `DOCUMENTS BY TYPE:\n`;
  report += `${'='.repeat(50)}\n`;

  Object.entries(byType).forEach(([type, count]) => {
    report += `${type}: ${count}\n`;
  });

  const ui = SpreadsheetApp.getUi();
  ui.alert('Document Control Report', report, ui.ButtonSet.OK);

  logEvent('Generated document control report', 'INFO');

  return report;
}

// ============================================================================
// DOCUMENT MONITORING
// ============================================================================

/**
 * Monitors document control folder for new uploads
 * Set this as a time-based trigger (e.g., every hour)
 */
function monitorDocumentFolder() {
  try {
    logEvent('Starting document folder monitoring', 'INFO');

    const docControlFolder = getFolder(CONFIG.FOLDERS.DOCUMENT_CONTROL_FOLDER_ID);
    const files = docControlFolder.getFiles();

    let processedCount = 0;

    while (files.hasNext()) {
      const file = files.next();
      const fileName = file.getName();

      // Skip if file is in archive
      const parents = file.getParents();
      let isInArchive = false;

      while (parents.hasNext()) {
        if (parents.next().getName() === CONFIG.DOCUMENT_CONTROL.ARCHIVE_FOLDER_NAME) {
          isInArchive = true;
          break;
        }
      }

      if (isInArchive) continue;

      // Check if document needs processing
      const docInfo = parseDocumentName(fileName);

      if (!docInfo.isValid) {
        // Flag for review
        logEvent(`Document needs review: ${fileName}`, 'WARNING');
      } else {
        // Check if already in index
        const existingRow = findDocumentInIndex(docInfo.docType, docInfo.docName);
        if (!existingRow) {
          // New document, process it
          processDocumentUpload(file);
          processedCount++;
        }
      }
    }

    logEvent(`Document monitoring complete. Processed ${processedCount} new documents.`, 'INFO');

  } catch (e) {
    logEvent(`Error monitoring document folder: ${e.message}`, 'ERROR');
  }
}

// ============================================================================
// MANUAL EXECUTION FUNCTIONS
// ============================================================================

/**
 * Manually process a selected document
 */
function processSelectedDocument() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt('Enter Document File ID', 'Please enter the Google Drive file ID:', ui.ButtonSet.OK_CANCEL);

  if (response.getSelectedButton() === ui.Button.OK) {
    const fileId = response.getResponseText();

    try {
      const file = DriveApp.getFileById(fileId);
      const result = processDocumentUpload(file);

      if (result.success) {
        ui.alert(`Document processed successfully: ${result.fileName}`);
      } else {
        ui.alert(`Error: ${result.error}\n\nSuggestion: ${result.suggestion || 'N/A'}`);
      }
    } catch (e) {
      ui.alert(`Error: ${e.message}`);
    }
  }
}

/**
 * Initialize document control sheet with headers
 */
function initializeDocumentControlSheet() {
  const docControlSheet = getSheet(CONFIG.SHEETS.DOCUMENT_CONTROL);

  const headers = ['Doc Type', 'Doc Name', 'Version', 'Last Updated', 'Updated By', 'Document Link', 'Status', 'File Size', 'Created Date'];

  docControlSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  docControlSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4285f4').setFontColor('#ffffff');

  // Auto-resize columns
  for (let i = 1; i <= headers.length; i++) {
    docControlSheet.autoResizeColumn(i);
  }

  SpreadsheetApp.getUi().alert('Document Control sheet initialized');
}
