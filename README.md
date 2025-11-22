# BOS Apps Script System
## Brodeur Operations Solutions - Complete Automation System

A comprehensive Google Apps Script automation system for contracting business operations.

## 📋 System Overview

The BOS Apps Script System automates all aspects of a contracting business including:

- **Job Creation**: Auto-generate folders, sheets, and project structure
- **Invoice Management**: Automated invoice processing and revenue tracking
- **Expense Tracking**: Expense routing, categorization, and cost allocation
- **Payroll Processing**: Timesheet automation and labour cost calculation
- **Materials & Inventory**: Stock tracking, cost allocation, and purchase alerts
- **Safety Compliance**: Form automation, logging, and incident tracking
- **Live Dashboards**: Real-time KPI updates across all metrics
- **Document Control**: Version management for SOPs and policies
- **Portal Integration**: Google Sites data feeds

## 📁 File Structure

```
BOS/
├── src/
│   ├── Core.gs                    # Core configuration and utilities
│   ├── JobCreation.gs             # Job automation
│   ├── InvoiceAutomation.gs       # Invoice processing
│   ├── ExpenseAutomation.gs       # Expense management
│   ├── PayrollAutomation.gs       # Payroll processing
│   ├── MaterialsInventory.gs      # Materials & inventory
│   ├── SafetyAutomation.gs        # Safety compliance
│   ├── DashboardUpdates.gs        # Dashboard automation
│   ├── DocumentControl.gs         # Document version control
│   └── PortalFunctions.gs         # Portal integration
├── TRIGGERS.md                    # Trigger setup instructions
├── DEPLOYMENT.md                  # Deployment guide
└── README.md                      # This file
```

## 🚀 Quick Start

1. Open your Google Sheet for BOS
2. Go to Extensions → Apps Script
3. Copy all `.gs` files from `/src/` directory into the Apps Script editor
4. Follow the deployment instructions in `DEPLOYMENT.md`
5. Set up triggers as described in `TRIGGERS.md`

## 📊 Required Google Sheets Structure

Your BOS Google Sheet workbook should contain the following sheets:

- **Job Hub**: Master job list
- **Invoices**: Invoice entries
- **All Invoices**: Consolidated invoice log
- **Expenses**: Expense entries
- **Timesheets**: Labour hours
- **Payroll**: Payroll calculations
- **Materials**: Material entries
- **Inventory**: Stock levels
- **Safety Log**: Safety incident log
- **Dashboards**: Various dashboard sheets
- **Document Control**: SOP/policy index

## 🔧 Configuration

All configuration is in `Core.gs`. Update these settings:

- Folder IDs for master Drive folders
- Email addresses for notifications
- Default hourly rates
- Inventory thresholds
- Safety notification recipients

## 📝 License

Proprietary - Brodeur Operations Solutions

## 🆘 Support

For issues or questions, contact your system administrator.
