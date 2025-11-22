# BOS Apps Script System - Deployment Guide

Complete guide for deploying and configuring the BOS automation system in your Google Workspace.

## 📋 Table of Contents

- [Prerequisites](#prerequisites)
- [Step 1: Prepare Google Drive Structure](#step-1-prepare-google-drive-structure)
- [Step 2: Create Main Spreadsheet](#step-2-create-main-spreadsheet)
- [Step 3: Deploy Apps Script](#step-3-deploy-apps-script)
- [Step 4: Configure Settings](#step-4-configure-settings)
- [Step 5: Set Up Triggers](#step-5-set-up-triggers)
- [Step 6: Create Safety Forms](#step-6-create-safety-forms)
- [Step 7: Test System](#step-7-test-system)
- [Step 8: Portal Integration (Optional)](#step-8-portal-integration-optional)
- [Maintenance](#maintenance)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before starting, ensure you have:

- ✅ Google Workspace account (or Google account with Drive access)
- ✅ Permissions to create and share folders/files
- ✅ Basic understanding of Google Sheets
- ✅ Admin access to configure Apps Script
- ✅ All script files from the `/src/` directory

---

## Step 1: Prepare Google Drive Structure

### 1.1 Create Master Folders

Create the following folder structure in Google Drive:

```
📁 BOS System
├── 📁 Jobs (Master job folder)
├── 📁 Templates
│   └── 📄 Job Sheet Template (Google Sheet)
├── 📁 Document Control
│   └── 📁 Archive
└── 📁 System
    └── 📄 BOS Main Spreadsheet (Google Sheet)
```

### 1.2 Create Job Sheet Template

1. Create a new Google Sheet named "Job Sheet Template"
2. Add the following sheets:
   - Job Info
   - Revenue
   - Labour
   - Materials
   - Expenses
   - Summary

3. Set up the **Job Info** sheet:
   ```
   A1: Job Information
   A2: Job Number         B2: (will be auto-filled)
   A3: Customer Name      B3: (will be auto-filled)
   A4: Address            B4: (will be auto-filled)
   A5: Start Date         B5: (will be auto-filled)
   A6: Description        B6: (will be auto-filled)
   A7: Status             B7: (will be auto-filled)
   A8: Folder Link        B8: (will be auto-filled)
   A9: Date Created       B9: (will be auto-filled)
   A10: Created By        B10: (will be auto-filled)
   ```

4. Set up the **Summary** sheet:
   ```
   A1: Category       B1: Budgeted    C1: Actual    D1: Variance
   A2: Revenue
   A3: Labour
   A4: Materials
   A5: Expenses
   A6: Net Profit
   ```

5. Move template to "Templates" folder
6. **Note the file ID** from the URL (between /d/ and /edit)

### 1.3 Get Folder IDs

For each folder created, note the folder ID:
1. Open the folder in Google Drive
2. Copy the ID from the URL: `https://drive.google.com/drive/folders/[FOLDER_ID_HERE]`

You'll need these IDs for configuration.

---

## Step 2: Create Main Spreadsheet

### 2.1 Create BOS Spreadsheet

1. Create a new Google Sheet named "BOS Main Spreadsheet"
2. Move it to the "System" folder

### 2.2 Create Required Sheets

Create the following sheets (tabs) in the spreadsheet:

**Core Operational Sheets:**
1. **Job Hub** - Master job list
2. **Invoices** - Invoice entries
3. **All Invoices** - Consolidated invoice log
4. **Expenses** - Expense entries
5. **Timesheets** - Labour hours
6. **Payroll** - Payroll calculations
7. **Materials** - Material usage
8. **Inventory** - Stock levels
9. **Safety Log** - Safety incidents
10. **Schedule** - Job scheduling
11. **Document Control** - Document index

**Dashboard Sheets:**
12. **Revenue Dashboard**
13. **Expense Dashboard**
14. **Job Costing Dashboard**
15. **Labour Dashboard**
16. **Materials Dashboard**
17. **Cashflow Dashboard**
18. **KPI Dashboard**
19. **Safety Dashboard**

**Optional Sheets:**
20. **System Log** - For logging (optional)
21. **Corrective Actions** - Safety follow-up (auto-created)
22. **Auto-Purchase List** - Low stock items (auto-created)
23. **Document Approvals** - Document workflow (auto-created)

### 2.3 Set Up Sheet Headers

#### Job Hub Headers (Row 1):
```
A: Job Number | B: Customer Name | C: Address | D: Start Date | E: Description | F: Status | G: Folder Link | H: Sheet Link | I: Date Created
```

#### Invoices Headers:
```
A: Invoice # | B: Job Number | C: Date | D: Customer | E: Description | F: Amount | G: Status | H: Due Date | I: PDF File ID
```

#### Expenses Headers:
```
A: Expense ID | B: Job Number | C: Date | D: Category | E: Description | F: Amount | G: Vendor | H: Payment Method | I: Receipt File ID | J: Notes
```

#### Timesheets Headers:
```
A: Timesheet ID | B: Employee Name | C: Job Number | D: Date | E: Hours Worked | F: Hourly Rate | G: Overtime Hours | H: Work Description
```

#### Materials Headers:
```
A: Usage ID | B: Job Number | C: Date | D: Item Name | E: Quantity | F: Unit Cost | G: Supplier | H: Notes
```

#### Inventory Headers:
```
A: Item Name | B: Description | C: Quantity | D: Unit Cost | E: Supplier | F: Last Used | G: Reorder Point | H: Category | I: Location
```

#### Safety Log Headers:
```
A: Safety ID | B: Date/Time | C: Form Type | D: Job Number | E: Location | F: Description | G: Severity | H: Submitted By | I: Action Required | J: Status | K: Corrective Action | L: Date Resolved
```

#### Schedule Headers:
```
A: Job Number | B: Customer | C: Address | D: Start Date | E: Status | F: Assigned Crew | G: End Date | H: Notes
```

#### Document Control Headers:
```
A: Doc Type | B: Doc Name | C: Version | D: Last Updated | E: Updated By | F: Document Link | G: Status | H: File Size | I: Created Date
```

---

## Step 3: Deploy Apps Script

### 3.1 Open Apps Script Editor

1. In your BOS spreadsheet, go to **Extensions** → **Apps Script**
2. Delete any existing code in `Code.gs`

### 3.2 Add Script Files

For each `.gs` file in the `/src/` directory:

1. Click the **+** next to "Files"
2. Select "Script"
3. Name it exactly as shown (e.g., "Core", "JobCreation", etc.)
4. Copy the entire contents of the `.gs` file
5. Paste into the Apps Script editor
6. Click **Save** (💾 icon)

**Required Files:**
- Core.gs
- JobCreation.gs
- InvoiceAutomation.gs
- ExpenseAutomation.gs
- PayrollAutomation.gs
- MaterialsInventory.gs
- SafetyAutomation.gs
- DashboardUpdates.gs
- DocumentControl.gs
- PortalFunctions.gs

### 3.3 Verify Installation

After adding all files, you should see them listed under "Files" in the left sidebar.

---

## Step 4: Configure Settings

### 4.1 Update Core Configuration

1. Open the **Core** script file
2. Locate the `CONFIG` object (near the top)
3. Update all settings with your values:

```javascript
const CONFIG = {
  FOLDERS: {
    MASTER_JOBS_FOLDER_ID: 'YOUR_JOBS_FOLDER_ID',
    MASTER_TEMPLATES_FOLDER_ID: 'YOUR_TEMPLATES_FOLDER_ID',
    JOB_SHEET_TEMPLATE_ID: 'YOUR_JOB_TEMPLATE_SHEET_ID',
    DOCUMENT_CONTROL_FOLDER_ID: 'YOUR_DOC_CONTROL_FOLDER_ID',
  },

  EMAIL: {
    ADMIN_EMAIL: 'admin@yourcompany.com',
    SAFETY_MANAGER_EMAIL: 'safety@yourcompany.com',
    FINANCE_EMAIL: 'finance@yourcompany.com',
    NOTIFICATION_FROM_NAME: 'BOS Automation System',
  },

  PAYROLL: {
    DEFAULT_HOURLY_RATE: 35.00,
    OVERTIME_MULTIPLIER: 1.5,
    OVERTIME_THRESHOLD: 40,
  },

  INVENTORY: {
    LOW_STOCK_THRESHOLD: 10,
    AUTO_PURCHASE_THRESHOLD: 5,
  },

  // ... other settings
};
```

4. Click **Save**

### 4.2 Test Configuration

1. In Apps Script, select `testConfiguration` from the function dropdown
2. Click **Run** (▶️ button)
3. Grant permissions when prompted
4. Review the results to ensure all folders/sheets are accessible

---

## Step 5: Set Up Triggers

Follow the complete instructions in **TRIGGERS.md** to set up all required triggers.

**Quick Checklist:**
- [ ] onJobHubEdit trigger
- [ ] onInvoiceEdit trigger
- [ ] onExpenseEdit trigger
- [ ] onTimesheetEdit trigger
- [ ] onMaterialEdit trigger
- [ ] scheduledDashboardUpdate (daily)
- [ ] dailyStockCheck (daily)
- [ ] monitorDocumentFolder (hourly)
- [ ] refreshPortalData (every 4 hours)

---

## Step 6: Create Safety Forms

### 6.1 Create Google Forms

Create Google Forms for:
1. **Job Hazard Analysis (JHA)**
2. **Field Level Hazard Assessment (FLHA)**
3. **Incident Report**
4. **Near Miss Report**
5. **Safety Inspection**

### 6.2 Form Structure (Example - Incident Report)

**Required Questions:**
1. Form Type (Multiple choice: JHA, FLHA, Incident Report, etc.)
2. Job Number (Short answer)
3. Location/Site (Short answer)
4. Date and Time (Date + Time)
5. Description of Incident (Long answer)
6. Severity (Multiple choice: High, Medium, Low)
7. Corrective Action Required? (Yes/No)
8. Your Email (Email address)

### 6.3 Link Forms to Spreadsheet

Option 1: Link responses to main spreadsheet (separate sheet per form)
Option 2: Process responses via trigger from the form itself

### 6.4 Set Up Form Submit Trigger

See **TRIGGERS.md** for detailed instructions on setting up `onSafetyFormSubmit` trigger.

---

## Step 7: Test System

### 7.1 Test Job Creation

1. Go to **Job Hub** sheet
2. Add a test job:
   ```
   Job Number: (leave empty - auto-generated)
   Customer: Test Customer Inc.
   Address: 123 Test St
   Start Date: [Today's date]
   Description: Test job for system validation
   Status: Open
   ```
3. Wait a few seconds
4. Verify:
   - Job number auto-filled
   - Folder created in Jobs folder
   - Job sheet created
   - Links populated
   - Job added to Schedule

### 7.2 Test Invoice Processing

1. Go to **Invoices** sheet
2. Add a test invoice:
   ```
   Invoice #: (leave empty - auto-generated)
   Job Number: [Your test job number]
   Date: [Today]
   Customer: Test Customer Inc.
   Description: Test invoice
   Amount: 1000
   Status: Sent
   Due Date: [30 days from now]
   ```
3. Verify:
   - Invoice # auto-filled
   - Added to All Invoices
   - Job sheet updated
   - Dashboards updated

### 7.3 Test Other Modules

Repeat similar tests for:
- Expenses
- Timesheets
- Materials
- Safety forms

### 7.4 Test Dashboards

1. Run `updateAllDashboards` manually:
   - Select function from dropdown
   - Click Run
2. Verify all dashboard sheets populate with data

### 7.5 Check Logs

1. Go to **Executions** in Apps Script
2. Review execution logs
3. Ensure no errors

---

## Step 8: Portal Integration (Optional)

### 8.1 Deploy as Web App

1. In Apps Script, click **Deploy** → **New deployment**
2. Select type: **Web app**
3. Configure:
   - Description: "BOS API Endpoint"
   - Execute as: "Me"
   - Who has access: Choose based on security needs
4. Click **Deploy**
5. **Copy the web app URL** (you'll need this for API access)

### 8.2 Create Google Site (Optional)

1. Create a new Google Site
2. Add embedded sheets for:
   - Job List (embed Job Hub range)
   - Schedule (embed Schedule range)
   - Inventory (embed Inventory range)
3. Use the Portal menu in spreadsheet to get embed URLs:
   - **Portal** → **Get Embed URLs**

### 8.3 Test API Endpoints

Test endpoints using the web app URL:
```
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?endpoint=jobs
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?endpoint=kpis
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?endpoint=inventory
```

---

## Maintenance

### Daily Tasks
- Check execution logs for errors
- Review any failed automations
- Monitor low stock alerts

### Weekly Tasks
- Review safety incidents
- Check corrective actions
- Verify budget alerts

### Monthly Tasks
- Generate reports
- Review system performance
- Update configuration as needed
- Archive old data

### Backup Strategy

**Recommended:**
1. Enable version history in Google Sheets
2. Create monthly backup copies of main spreadsheet
3. Export job sheets periodically
4. Keep script code in version control (Git)

---

## Troubleshooting

### Common Issues

**Issue: Triggers not running**
- **Solution:** Check trigger authorization, review execution log

**Issue: Emails not sending**
- **Solution:** Verify email addresses in CONFIG, check spam folder

**Issue: Folders not creating**
- **Solution:** Verify folder IDs in CONFIG, check permissions

**Issue: Job sheet template not copying**
- **Solution:** Verify template ID, ensure template is accessible

**Issue: Dashboards not updating**
- **Solution:** Run `updateAllDashboards` manually, check for errors

### Getting Help

1. Review execution logs in Apps Script
2. Check the function code in corresponding `.gs` file
3. Test functions manually before relying on triggers
4. Review CONFIG settings
5. Contact your system administrator

---

## Security Considerations

1. **Restrict Access:**
   - Limit who can edit the main spreadsheet
   - Use viewer access for most users
   - Create role-specific sheets if needed

2. **API Security:**
   - Limit web app access appropriately
   - Consider requiring authentication
   - Monitor API usage

3. **Data Protection:**
   - Enable version history
   - Regular backups
   - Restrict sharing of sensitive job data

4. **Email Security:**
   - Use organization email addresses only
   - Don't include sensitive data in email bodies
   - Use secure sharing links

---

## Next Steps

After successful deployment:

1. ✅ Train users on system usage
2. ✅ Create user documentation
3. ✅ Set up regular monitoring
4. ✅ Plan for scaling (more jobs, users, etc.)
5. ✅ Consider additional customizations
6. ✅ Establish backup and recovery procedures

---

## Support & Updates

- **Documentation:** See README.md and TRIGGERS.md
- **Script Version:** 1.0.0
- **Last Updated:** 2025-11-22

---

**Congratulations! Your BOS Apps Script System is now deployed and ready to use.**
