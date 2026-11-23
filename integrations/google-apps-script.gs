/**
 * Sobhakrita Fintech Solutions — Google Sheets Web App
 * Deploy as a Web App and set Script Property SPREADSHEET_ID.
 * Never put spreadsheet credentials or secrets in website JavaScript.
 */
const SCHEMAS = {
  "Loan Applications": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Loan Type","Loan Amount Needed","Employment Type","Monthly Income","Existing Monthly EMIs","PAN Available","Message","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Insurance Applications": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Insurance Type","Cover Requirement","Message","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Loan Enquiries": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Insurance Enquiries": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "General Enquiries": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Call Bookings": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Careers": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"],
  "Chat Enquiries": ["Application Number","Submitted At","Status","Full Name","Mobile Number","Email","City / District","Form Type","Question / Details","Submitted Data JSON","Source Page","Request ID","Last Updated"]
};
const DEFAULT_STATUS = "Received";
const ALLOWED_STATUSES = ["Received","Under Review","Need More Information","Approved","Rejected","Closed"];

function doPost(e) {
  try {
    const input = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const expectedKey = PropertiesService.getScriptProperties().getProperty("API_SHARED_SECRET");
    if (!expectedKey || !input.apiKey || input.apiKey !== expectedKey) {
      return jsonOutput({ok:false,error:"Unauthorised request."});
    }
    if (input.action === "submit") return jsonOutput(submitRecord(input));
    if (input.action === "status") return jsonOutput(lookupStatus(input));
    return jsonOutput({ok:false,error:"Unsupported action."});
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return jsonOutput({ok:false,error:"The submission service could not process the request."});
  }
}
function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function spreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("SPREADSHEET_ID script property is not configured.");
  return SpreadsheetApp.openById(id);
}
function getSheet(tab) {
  const ss = spreadsheet();
  let sheet = ss.getSheetByName(tab);
  if (!sheet) sheet = ss.insertSheet(tab);
  const headers = SCHEMAS[tab];
  if (sheet.getLastRow() === 0) sheet.getRange(1,1,1,headers.length).setValues([headers]);
  else {
    const existing = sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),headers.length)).getValues()[0];
    if (headers.some((h,i) => existing[i] !== h)) throw new Error("Column header mismatch in tab: " + tab);
  }
  return sheet;
}
function clean(value, max) {
  let s = String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,max || 2000);
  // Prevent spreadsheet formula injection for text submitted by visitors.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function phoneDigits(value) {
  let digits = String(value || "").replace(/\D/g,"");
  if (digits.length === 12 && digits.indexOf("91") === 0) digits = digits.slice(2);
  else if (digits.length === 11 && digits.charAt(0) === "0") digits = digits.slice(1);
  return digits;
}
function normaliseFields(value, allowChatLead) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid submitted fields.");
  const out = {};
  Object.keys(value).slice(0,80).forEach(k => {
    const key = clean(k,80);
    if (!key || key === "company_website") return;
    const v = value[k];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[key] = clean(v,2000);
  });
  if (String(value.company_website || "").trim()) return null;
  const name = clean(out.name,120), phone = phoneDigits(out.phone);
  if (name.length < 2) throw new Error("Please enter a valid name.");
  if (phone.length < 10 || phone.length > 15) throw new Error("Please enter a valid mobile number.");
  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) throw new Error("Please enter a valid email address.");
  if (!allowChatLead && !/^(yes|on|true)$/i.test(String(out.consent || ""))) throw new Error("Consent is required.");
  out.phone = phone;
  return out;
}
function tabFor(type, formType) {
  if (formType === "application" && type === "loan") return "Loan Applications";
  if (formType === "insuranceApplication" && type === "insurance") return "Insurance Applications";
  if (formType === "callback") return type === "insurance" ? "Insurance Enquiries" : "Loan Enquiries";
  if (formType === "contact") return "General Enquiries";
  if (formType === "booking") return "Call Bookings";
  if (formType === "careers") return "Careers";
  if (formType === "chat-lead") return "Chat Enquiries";
  if (type === "insurance") return "Insurance Enquiries";
  if (type === "loan") return "Loan Enquiries";
  return "General Enquiries";
}
function submitRecord(input) {
  const type = clean(input.type,20).toLowerCase();
  const formType = clean(input.formType,40);
  if (!["loan","insurance","other"].includes(type)) throw new Error("A valid submission type is required.");
  if ((formType === "application" && type !== "loan") || (formType === "insuranceApplication" && type !== "insurance")) {
    throw new Error("Submission type does not match the selected form.");
  }
  const fields = normaliseFields(input.fields, formType === "chat-lead");
  if (!fields) return {ok:true,persisted:true,spam:true};
  const requiredByForm = {
    application: ["loan_type","loan_amount","name","phone","city","employment","consent"],
    insuranceApplication: ["insurance_type","name","phone","city","consent"],
    callback: ["name","phone","city","consent"],
    booking: ["name","phone","topic","preferred_date","preferred_time","mode","consent"],
    contact: ["name","phone","subject","message","consent"],
    careers: ["name","phone","email","role","location","cover_note","consent"],
    "chat-lead": ["name","phone","question"]
  };
  (requiredByForm[formType] || ["name","phone"]).forEach(key => {
    if (!String(fields[key] || "").trim()) throw new Error("Please complete all required fields.");
  });
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) throw new Error("Please enter a valid email address.");
  let attachment = null;
  if (input.attachment) {
    if (formType !== "careers") throw new Error("Attachments are only accepted on the careers form.");
    const filename = clean(input.attachment.filename,180);
    const content = String(input.attachment.content || "");
    const size = Number(input.attachment.size || 0);
    if (!/\.(pdf|doc|docx)$/i.test(filename) || !content || size < 1 || size > 5 * 1024 * 1024) {
      throw new Error("Please attach one PDF, DOC, or DOCX CV up to 5 MB.");
    }
    attachment = {filename:filename,content:content,size:size};
    fields.resume_file = filename;
  }
  const tab = tabFor(type,formType);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let lockHeld = true;
  try {
    const sheet = getSheet(tab);
    const headers = SCHEMAS[tab];
    const requestId = clean(input.requestId,100);
    if (requestId) {
      const requestColumn = headers.indexOf("Request ID") + 1;
      if (requestColumn > 0 && sheet.getLastRow() > 1) {
        const matches = sheet.getRange(2,requestColumn,sheet.getLastRow()-1,1).createTextFinder(requestId).matchEntireCell(true).findNext();
        if (matches) {
          const row = sheet.getRange(matches.getRow(),1,1,headers.length).getValues()[0];
          return {ok:true,persisted:true,applicationNumber:row[0] || null,duplicate:true};
        }
      }
    }
    const now = new Date();
    const submittedAt = Utilities.formatDate(now, Session.getScriptTimeZone() || "Asia/Kolkata", "yyyy-MM-dd'T'HH:mm:ssXXX");
    let appNumber = "";
    if (tab === "Loan Applications" || tab === "Insurance Applications") {
      const prefix = tab === "Loan Applications" ? "SFSL" : "SFSI";
      const year = Utilities.formatDate(now, Session.getScriptTimeZone() || "Asia/Kolkata", "yyyy");
      let maxSeq = 0;
      if (sheet.getLastRow() > 1) {
        const numbers = sheet.getRange(2,1,sheet.getLastRow()-1,1).getDisplayValues();
        const pattern = new RegExp("^" + prefix + year + "(\\d{4,})$");
        numbers.forEach(r => { const m = String(r[0]).match(pattern); if (m) maxSeq = Math.max(maxSeq,Number(m[1])); });
      }
      if (maxSeq >= 9999) throw new Error("Application sequence exhausted for this year; contact the administrator.");
      appNumber = prefix + year + String(maxSeq + 1).padStart(4,"0");
    }
    const status = DEFAULT_STATUS;
    const get = k => clean(fields[k] || "",2000);
    const details = JSON.stringify(fields);
    const values = headers.map(h => {
      switch(h) {
        case "Application Number": return appNumber;
        case "Submitted At": return submittedAt;
        case "Status": return status;
        case "Full Name": return get("name");
        case "Mobile Number": return get("phone");
        case "Email": return get("email");
        case "City / District": return get("city");
        case "Loan Type": return get("loan_type");
        case "Loan Amount Needed": return get("loan_amount");
        case "Employment Type": return get("employment");
        case "Monthly Income": return get("monthly_income");
        case "Existing Monthly EMIs": return get("existing_emi");
        case "PAN Available": return get("pan_available");
        case "Insurance Type": return get("insurance_type");
        case "Cover Requirement": return get("cover_requirement");
        case "Message": return get("message");
        case "Question / Details": return get("question") || get("message") || get("subject") || "";
        case "Form Type": return formType;
        case "Submitted Data JSON": return details;
        case "Source Page": return clean(input.page,200);
        case "Request ID": return requestId;
        case "Last Updated": return submittedAt;
        default: return "";
      }
    });
    sheet.appendRow(values);
    SpreadsheetApp.flush();
    lock.releaseLock();
    lockHeld = false;
    let emailSent = null;
    let smsSent = false;
    if (input.notifyViaAppsScript === true) {
      try {
        const notificationResult = sendAppsScriptNotifications({tab,formType,fields,appNumber,submittedAt,attachment,status});
        emailSent = notificationResult.emailSent;
        smsSent = notificationResult.smsSent;
      } catch (mailError) {
        console.error("Notification failed after persistence: " + mailError);
        emailSent = false;
      }
    }
    return {ok:true,persisted:true,applicationNumber:appNumber || null,status:status,emailSent:emailSent,smsSent:smsSent};
  } finally { if (lockHeld) lock.releaseLock(); }
}
function sendAppsScriptNotifications(data) {
  const recipient = data.formType === "careers" ? "hr@sobhakrita.com" : "services@sobhakrita.com";
  const subjectPrefix = data.tab === "Loan Applications" ? "Loan application" :
    data.tab === "Insurance Applications" ? "Insurance application" :
    data.formType === "careers" ? "Careers application" : "Website enquiry";
  const isTrackedApplication = data.tab === "Loan Applications" || data.tab === "Insurance Applications";
  const ref = data.appNumber ? "Application number: " + data.appNumber + "\n" : "";
  const statusLine = isTrackedApplication ? "Current status: " + (data.status || DEFAULT_STATUS) + "\n" : "";
  const detailLines = Object.keys(data.fields).map(k => k + ": " + String(data.fields[k]).slice(0,2000));
  const message = "A new Sobhakrita website submission was saved to Google Sheets.\n" + ref + statusLine +
    "Submitted: " + data.submittedAt + "\nTab: " + data.tab + "\n\n" + detailLines.join("\n");
  const options = {to:recipient,subject:subjectPrefix + (data.fields.name ? " | " + data.fields.name : ""),body:message};
  if (data.attachment) {
    const extension = data.attachment.filename.toLowerCase().split(".").pop();
    const mime = extension === "pdf" ? "application/pdf" : extension === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/msword";
    options.attachments = [Utilities.newBlob(Utilities.base64Decode(data.attachment.content),mime,data.attachment.filename)];
  }
  MailApp.sendEmail(options);
  if (data.fields.email) {
    const ack = "Thank you for contacting Sobhakrita Fintech Solutions Private Limited. We have received your " +
      (data.tab === "Loan Applications" ? "loan application" : data.tab === "Insurance Applications" ? "insurance application" : "enquiry") +
      ".\n" + (data.appNumber ? "Application number: " + data.appNumber + "\n" : "") +
      (isTrackedApplication ? "Current status: " + (data.status || DEFAULT_STATUS) + "\n\n" : "\n") +
      "Our team will review your submission and contact you. This acknowledgement is not an approval, sanction, or insurance policy offer.";
    MailApp.sendEmail({to:data.fields.email,subject:"We received your Sobhakrita submission" + (data.appNumber ? " | " + data.appNumber : ""),body:ack});
  }
  let smsSent = false;
  if (isTrackedApplication && data.appNumber && data.fields.phone) {
    try { smsSent = sendCustomerApplicationSms(data); }
    catch (smsError) { console.error("Customer application SMS failed after persistence: " + smsError); }
  }
  return {emailSent:true,smsSent:smsSent};
}

/**
 * Optional SMS gateway adapter. Configure CUSTOMER_SMS_WEBHOOK_URL in Apps Script
 * Script Properties. The endpoint must accept JSON {to,message,applicationNumber,status,type}
 * and return a 2xx response only when the provider accepts the message.
 * Keep provider credentials inside the gateway, never in browser code or the sheet.
 */
function sendCustomerApplicationSms(data) {
  const props = PropertiesService.getScriptProperties();
  const webhook = String(props.getProperty("CUSTOMER_SMS_WEBHOOK_URL") || "").trim();
  if (!webhook) return false;
  const appType = data.tab === "Loan Applications" ? "loan" : "insurance";
  const status = data.status || DEFAULT_STATUS;
  const message = "Sobhakrita: Your " + appType + " application has been received. Application No: " + data.appNumber + ". Status: " + status + ". We will review and contact you. Track status on www.sobhakritafintech.com. This is not an approval.";
  const apiKey = String(props.getProperty("CUSTOMER_SMS_WEBHOOK_SECRET") || "").trim();
  const headers = {"Content-Type":"application/json"};
  if (apiKey) headers["Authorization"] = "Bearer " + apiKey;
  const response = UrlFetchApp.fetch(webhook, {
    method:"post", contentType:"application/json", headers:headers,
    payload:JSON.stringify({to:phoneDigits(data.fields.phone),message:message,applicationNumber:data.appNumber,status:status,type:appType}),
    muteHttpExceptions:true
  });
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error("SMS gateway returned HTTP " + code);
  return true;
}

function lookupStatus(input) {
  const applicationNumber = clean(input.applicationNumber,32).toUpperCase();
  const phone = phoneDigits(input.phone);
  if (!/^(SFSL|SFSI)\d{8,}$/.test(applicationNumber)) return {ok:true,found:false};
  if (phone.length < 10 || phone.length > 15) return {ok:false,error:"Invalid mobile number."};
  const tab = applicationNumber.indexOf("SFSL") === 0 ? "Loan Applications" : "Insurance Applications";
  const sheet = getSheet(tab);
  const rows = sheet.getDataRange().getDisplayValues();
  if (rows.length < 2) return {ok:true,found:false};
  const headers = rows[0];
  const appCol = headers.indexOf("Application Number");
  const phoneCol = headers.indexOf("Mobile Number");
  const statusCol = headers.indexOf("Status");
  const updatedCol = headers.indexOf("Last Updated");
  for (let i=1;i<rows.length;i++) {
    if (String(rows[i][appCol]).trim().toUpperCase() === applicationNumber &&
        phoneDigits(rows[i][phoneCol]) === phone) {
      return {ok:true,found:true,applicationType:tab === "Loan Applications" ? "loan" : "insurance",
        applicationNumber:applicationNumber,status:ALLOWED_STATUSES.includes(rows[i][statusCol]) ? rows[i][statusCol] : "Received",
        updatedAt:rows[i][updatedCol] || rows[i][1] || ""};
    }
  }
  return {ok:true,found:false};
}
/** Optional staff helper: validate a status before updating a selected row. */
function setApplicationStatus(applicationNumber, status) {
  if (!ALLOWED_STATUSES.includes(status)) throw new Error("Invalid status value.");
  const prefix = String(applicationNumber || "").toUpperCase().startsWith("SFSL") ? "SFSL" : "SFSI";
  const tab = prefix === "SFSL" ? "Loan Applications" : "Insurance Applications";
  const sheet = getSheet(tab);
  const values = sheet.getDataRange().getDisplayValues();
  for (let r=1;r<values.length;r++) if (values[r][0] === applicationNumber) {
    sheet.getRange(r+1,3).setValue(status);
    sheet.getRange(r+1,values[0].indexOf("Last Updated")+1).setValue(new Date());
    return true;
  }
  return false;
}
