'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '..', 'node-api.js'), 'utf8');
const assets = path.join(__dirname, '..', 'assets', 'img');

assert.match(source, /logo-watermark\.png/, 'PDF renderer must reuse the exact pre-faded email watermark asset');
assert.match(source, /const watermarkWidth=390,watermarkHeight=308\.5/, 'Watermark must have a substantially larger central footprint');
assert.match(source, /watermarkX=\(595-watermarkWidth\)\/2,watermarkY=\(842-watermarkHeight\)\/2/, 'Watermark must be mathematically centred on the A4 page');
assert.match(source, /const cropWidth=maxX-minX\+1,cropHeight=maxY-minY\+1/, 'Transparent padding must be cropped so the visible logo fills the watermark footprint');
assert.match(source, /1 1 1 rg 0 0 595 842 re f/, 'PDF page background must be explicitly white');
assert.doesNotMatch(source, /297\.5 313 m 357\.1 313/, 'No dark backing disc may be drawn behind the watermark');
assert.ok(fs.existsSync(path.join(assets, 'logo-watermark.png')), 'Email watermark asset must be present');
assert.ok(fs.existsSync(path.join(assets, 'SFS_Logo_Black.jpg')), 'Black company logo must be present');

const payslip = source.slice(source.indexOf('function makePayslipPdf('), source.indexOf('\nfunction zipCrc32'));
assert.match(payslip, /EMPLOYEE SUMMARY/, 'Payslip must have a distinct employee summary');
assert.match(payslip, /headers\(leftX,'EARNINGS'\)/, 'Payslip must include an earnings table');
assert.match(payslip, /headers\(rightX,'DEDUCTIONS'\)/, 'Payslip must include a deductions table');
assert.match(payslip, /'AMOUNT'[\s\S]*'YTD'/, 'Both tables must include amount and YTD columns');
assert.match(payslip, /TOTAL NET PAYABLE[\s\S]*AMOUNT IN WORDS/, 'Payslip must include net payable and amount in words');
assert.match(payslip, /const right=\(edge,y,size,value,bold=false\)/, 'Payslip numeric values must be right-aligned inside their cells');
assert.match(payslip, /Gross earnings/, 'Aggregate payroll data must be represented honestly without fabricated earning components');
assert.match(payslip, /gross_ytd/, 'Payslip must accept fiscal-year-to-date totals');
assert.match(source, /SUM\(y\.gross_amount\)[\s\S]*SUM\(y\.deductions\)/, 'PDF export must calculate fiscal-year-to-date totals from stored payroll rows');
assert.match(source, /uan_number/, 'Payslip must include the employee UAN when recorded');
assert.doesNotMatch(payslip, /Employee signature/i, 'Payslip must not request an employee signature');
assert.match(payslip, /Shalini P[\s\S]*Managing Director[\s\S]*Sobhakrita Fintech Solutions Pvt\. Ltd\./, 'Payslip must show the Managing Director signatory and details');
assert.doesNotMatch(payslip, /Employee signature/i, 'Employee signature must not appear anywhere in the payslip generator');

const addressRoute = source.slice(source.indexOf("else if(type==='address-proof')"), source.indexOf("else if(type==='hike-letter')"));
assert.match(addressRoute, /paragraphs=\[/, 'Address proof must be composed as narrative paragraphs');
assert.match(source, /layout:type==='address-proof'\?'formal-letter'/, 'Address proof must use the narrative letter layout');
assert.match(source, /layout:'formal-letter'/, 'Service and relieving letters must use the narrative letter layout');
console.log('Employee PDF layout tests passed.');
