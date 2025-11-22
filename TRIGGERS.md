# BOS Apps Script System - Trigger Setup Guide

This document provides complete instructions for setting up all required triggers for the BOS automation system.

## 📋 Table of Contents

- [Overview](#overview)
- [Accessing Triggers](#accessing-triggers)
- [OnEdit Triggers](#onedit-triggers)
- [OnFormSubmit Triggers](#onformsubmit-triggers)
- [Time-Based Triggers](#time-based-triggers)
- [OnOpen Triggers](#onopen-triggers)
- [Testing Triggers](#testing-triggers)
- [Troubleshooting](#troubleshooting)

---

## Overview

The BOS system requires various triggers to automate workflows. There are four main types:

1. **onEdit Triggers** - Run when a cell is edited
2. **onFormSubmit Triggers** - Run when a Google Form is submitted
3. **Time-Based Triggers** - Run on a schedule
4. **onOpen Triggers** - Run when the spreadsheet is opened

---

## Accessing Triggers

1. Open your BOS Google Sheet
2. Go to **Extensions** → **Apps Script**
3. Click the **Triggers** icon (⏰ clock icon) in the left sidebar
4. Click **+ Add Trigger** to create a new trigger

---

## OnEdit Triggers

These triggers run automatically when specific sheets are edited.

### Job Hub OnEdit Trigger

**Purpose:** Automatically creates jobs when new rows are added to Job Hub

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onJobHubEdit`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
3. Click **Save**

### Invoices OnEdit Trigger

**Purpose:** Processes invoices when new entries are added

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onInvoiceEdit`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
3. Click **Save**

### Expenses OnEdit Trigger

**Purpose:** Routes expenses to jobs when new entries are added

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onExpenseEdit`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
3. Click **Save**

### Timesheets OnEdit Trigger

**Purpose:** Processes timesheets and calculates labour costs

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onTimesheetEdit`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
3. Click **Save**

### Materials OnEdit Trigger

**Purpose:** Processes material usage and updates inventory

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onMaterialEdit`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On edit`
3. Click **Save**

---

## OnFormSubmit Triggers

These triggers run when safety forms are submitted.

### Safety Form Submit Trigger

**Purpose:** Processes safety form submissions (JHA, FLHA, Incident Reports)

**Setup:**

**Important:** This trigger must be set up for each safety form you create.

1. Create your safety Google Form
2. Link the form to your BOS spreadsheet (or a separate responses sheet)
3. Open Apps Script from the **Form** (not the spreadsheet)
4. Click **+ Add Trigger**
5. Configure:
   - Function: `onSafetyFormSubmit`
   - Deployment: `Head`
   - Event source: `From form`
   - Event type: `On form submit`
6. Click **Save**

**Note:** You'll need to copy the `onSafetyFormSubmit` function to the Form's Apps Script project, or link the form responses to trigger from the spreadsheet.

---

## Time-Based Triggers

These triggers run on a schedule to keep data current.

### Daily Dashboard Update

**Purpose:** Updates all dashboards daily with fresh data

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `scheduledDashboardUpdate`
   - Deployment: `Head`
   - Event source: `Time-driven`
   - Type: `Day timer`
   - Time of day: `12am to 1am` (or your preferred time)
3. Click **Save**

**Recommendation:** Run at night when system usage is low.

### Daily Stock Check

**Purpose:** Checks inventory levels and sends low stock alerts

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `dailyStockCheck`
   - Deployment: `Head`
   - Event source: `Time-driven`
   - Type: `Day timer`
   - Time of day: `8am to 9am` (start of business day)
3. Click **Save**

### Document Folder Monitoring

**Purpose:** Monitors document control folder for new uploads

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `monitorDocumentFolder`
   - Deployment: `Head`
   - Event source: `Time-driven`
   - Type: `Hour timer`
   - Every: `1 hour`
3. Click **Save**

### Portal Data Refresh

**Purpose:** Refreshes portal data for Google Sites integration

**Setup:**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `refreshPortalData`
   - Deployment: `Head`
   - Event source: `Time-driven`
   - Type: `Hour timer`
   - Every: `4 hours`
3. Click **Save**

---

## OnOpen Triggers

These triggers run when the spreadsheet is opened.

### Portal Menu Creation

**Purpose:** Creates the Portal menu in the spreadsheet

**Setup:**

**Simple Method:**
The `onOpen()` function in PortalFunctions.gs will automatically run when the spreadsheet opens. No manual trigger setup needed.

**Manual Method (if simple method doesn't work):**
1. Click **+ Add Trigger**
2. Configure:
   - Function: `onOpen`
   - Deployment: `Head`
   - Event source: `From spreadsheet`
   - Event type: `On open`
3. Click **Save**

---

## Testing Triggers

After setting up triggers, test them to ensure they work correctly:

### Test OnEdit Triggers

1. Go to the appropriate sheet (Job Hub, Invoices, etc.)
2. Add a test entry
3. Check the execution log:
   - Apps Script → **Executions** (left sidebar)
   - Verify the trigger ran successfully

### Test Time-Based Triggers

**Option 1: Run Manually**
1. In Apps Script editor, select the function from dropdown
2. Click **Run**
3. Check execution log

**Option 2: Modify Schedule**
1. Temporarily change trigger to run in 1 minute
2. Wait for execution
3. Check execution log
4. Reset to original schedule

### Check Execution Logs

1. In Apps Script, click **Executions** (left sidebar)
2. Review recent executions
3. Look for:
   - ✅ **Success** - Trigger ran correctly
   - ❌ **Failed** - Check error message

---

## Summary of All Required Triggers

| Function Name | Type | Schedule/Event | Purpose |
|--------------|------|----------------|---------|
| `onJobHubEdit` | onEdit | On edit | Create jobs |
| `onInvoiceEdit` | onEdit | On edit | Process invoices |
| `onExpenseEdit` | onEdit | On edit | Process expenses |
| `onTimesheetEdit` | onEdit | On edit | Process timesheets |
| `onMaterialEdit` | onEdit | On edit | Process materials |
| `onSafetyFormSubmit` | onFormSubmit | Form submit | Process safety forms |
| `scheduledDashboardUpdate` | Time-driven | Daily 12am-1am | Update dashboards |
| `dailyStockCheck` | Time-driven | Daily 8am-9am | Check inventory |
| `monitorDocumentFolder` | Time-driven | Hourly | Monitor documents |
| `refreshPortalData` | Time-driven | Every 4 hours | Refresh portal |
| `onOpen` | onOpen | On spreadsheet open | Create menus |

---

## Troubleshooting

### Trigger Not Running

**Check:**
1. Trigger is enabled (toggle switch in triggers list)
2. Function name is spelled correctly
3. Script has necessary permissions
4. Execution log for error messages

### Permission Issues

**Solution:**
1. Run the function manually first
2. Grant all requested permissions
3. Triggers should work after authorization

### Rate Limits

Google Apps Script has quotas:
- **onEdit triggers:** 20 executions per user per hour
- **Time-based triggers:** 90 executions per day (free account)

**Solution:**
- Batch operations where possible
- Use time-based triggers during off-hours
- Consider upgrading to Google Workspace

### Trigger Deleted Automatically

**Cause:** Script errors or authorization issues

**Solution:**
1. Fix script errors
2. Reauthorize script
3. Recreate trigger

---

## Best Practices

1. **Test thoroughly** before deploying triggers
2. **Monitor execution logs** regularly
3. **Set up email notifications** for failures:
   - Trigger settings → **Notifications**
   - Choose when to receive emails
4. **Document custom changes** to triggers
5. **Backup trigger configuration** periodically

---

## Getting Help

If you encounter issues:

1. Check the **execution log** for specific errors
2. Review the function code in the corresponding `.gs` file
3. Test functions manually before adding triggers
4. Contact your system administrator

---

**Last Updated:** 2025-11-22
**Version:** 1.0.0
