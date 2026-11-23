#!/usr/bin/env python3
"""Dependency-free static regression checks for the Sobhakrita submission changes."""
from pathlib import Path
import csv, re, json

ROOT = Path(__file__).resolve().parents[1]
def read(p): return (ROOT / p).read_text(encoding="utf-8", errors="replace")
def check(cond, msg):
    if not cond: raise AssertionError(msg)
    print("PASS:", msg)

loan = read("enquiry.html")
ins = read("insurance-enquiry.html")
services = read("insurance-services.html")
header = read("src/partials/header.html")
server = read("server.js")
apps = read("integrations/google-apps-script.gs")
chat = read("assets/js/sobhi-chat.js")
main = read("assets/js/main.js")

check('data-lead-form="enquiry"' in loan and 'name="loan_type"' in loan and 'name="loan_amount"' in loan, "public loan page captures a focused enquiry")
check('This is an enquiry only, not a loan application' in loan and 'name="panNumber"' not in loan and 'name="aadhaarNumber"' not in loan, "public loan enquiry avoids formal KYC collection")
check('data-lead-form="insuranceEnquiry"' in ins and 'data-application-type="insurance"' in ins, "insurance page declares a public insurance enquiry")
check('name="insurance_type"' in ins and 'name="loan_type"' not in ins and 'name="loan_amount"' not in ins, "insurance form contains no loan-specific fields")
check('href="insurance-enquiry.html"' in services, "insurance quote CTA points to the insurance enquiry form")
check('href="enquiry.html">Loan' in header and 'href="insurance-enquiry.html">Insurance' in header, "Apply Now offers separate Loan and Insurance enquiry destinations")
check('LockService.getScriptLock()' in apps and 'lock.waitLock' in apps and 'lock.releaseLock()' in apps, "Apps Script sequence insertion is protected by LockService")
check('SFSL' in apps and 'SFSI' in apps and 'SpreadsheetApp.flush()' in apps, "Apps Script generates separate loan/insurance references and flushes persistence")
check('phoneDigits(rows[i][phoneCol]) === phone' in apps, "status lookup matches reference and mobile on the same row")
check('nodeApi.submitApplication(req, res, payload)' in server and '410' in read("node-api.js"), "legacy flat application endpoint is disabled in favour of secure portal submission")
check('dynamicLoanFields' in read('portal/portal.js') and 'encryptApplicationPii' in read('node-api.js'), "authenticated portal applications collect conditional loan details and encrypt KYC")
check('applicationStatusFlow' in chat and '/api/applications/status' in chat, "Sobhi includes the application-status conversation and backend call")
check('body.applicationNumber' in main and 'delete form.dataset.requestId' in main, "frontend displays persisted reference and retains idempotency key across retries")
for tab, filename in [
    ("Loan Applications","spreadsheet-templates/loan-applications.csv"),
    ("Insurance Applications","spreadsheet-templates/insurance-applications.csv"),
    ("Loan Enquiries","spreadsheet-templates/loan-enquiries.csv"),
    ("Insurance Enquiries","spreadsheet-templates/insurance-enquiries.csv"),
    ("General Enquiries","spreadsheet-templates/general-enquiries.csv"),
    ("Call Bookings","spreadsheet-templates/call-bookings.csv"),
    ("Careers","spreadsheet-templates/careers.csv"),
    ("Chat Enquiries","spreadsheet-templates/chat-enquiries.csv"),
]:
    with (ROOT / filename).open(encoding="utf-8-sig", newline="") as f:
        headers = next(csv.reader(f))
    check(len(headers) > 5 and headers[0] == "Application Number" and "Mobile Number" in headers, f"{tab} template has a header row")
check("schema-fresh-install.sql" in read("README.md") and "customers" in read("README.md") and "employees" in read("README.md"), "README documents the fresh schema and separated account stores")
print("All static submission regression checks passed.")
