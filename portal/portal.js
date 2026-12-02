(function () {
  'use strict';

  // Browser diagnostics: these show the exact JS file and line for uncaught portal errors.
  // Do not log form values, credentials, or customer/application data.
  window.addEventListener('error', event => {
    console.error('[SOBHAKRITA][browser.error]', {
      message: event.message || 'Unknown browser error',
      source: event.filename || 'unknown',
      line: event.lineno || 0,
      column: event.colno || 0,
      stack: event.error && event.error.stack ? event.error.stack : undefined
    });
  });
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason;
    console.error('[SOBHAKRITA][browser.unhandledrejection]', {
      message: reason && reason.message ? reason.message : String(reason || 'Unknown rejection'),
      stack: reason && reason.stack ? reason.stack : undefined
    });
  });

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  // Consistent in-app confirmation / notice windows for status changes.
  // Returns { confirmed, reason } or null when dismissed.
  function showPortalActionDialog({ title = 'Please confirm', message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', showReason = false, requireReason = false, reasonLabel = 'Reason', tone = 'warning', notice = false, showInput = false, inputLabel = 'Value', inputType = 'text', inputValue = '', inputPlaceholder = '', requireInput = false } = {}) {
    return new Promise(resolve => {
      const prior = document.querySelector('.portal-action-dialog-backdrop');
      if (prior) prior.remove();
      const backdrop = document.createElement('div');
  const safeInputType = ['text','date','datetime-local','time','number','email'].includes(inputType) ? inputType : 'text';
      backdrop.className = 'portal-action-dialog-backdrop';
      backdrop.innerHTML = `<section class="portal-action-dialog" role="dialog" aria-modal="true" aria-labelledby="portalActionDialogTitle" aria-describedby="portalActionDialogMessage">
        <div class="portal-action-dialog-icon ${tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'warning'}" aria-hidden="true">${notice ? 'i' : tone === 'danger' ? '!' : '?'}</div>
        <div class="portal-action-dialog-copy"><h2 id="portalActionDialogTitle"></h2><p id="portalActionDialogMessage"></p></div>
        ${showInput ? `<label class="portal-action-dialog-reason">${esc(inputLabel)}<input class="portal-input" data-dialog-input type="${safeInputType}" value="${esc(inputValue)}" placeholder="${esc(inputPlaceholder)}" ${requireInput ? 'required' : ''}></label>` : ''}
${(showReason || requireReason) ? `<label class="portal-action-dialog-reason">${esc(reasonLabel)}<textarea class="portal-textarea" data-dialog-reason rows="3" maxlength="2000" ${requireReason ? 'required' : ''} placeholder="${requireReason ? 'Enter the reason' : 'Add an optional note'}"></textarea></label>` : ''}
        <p class="portal-action-dialog-error" data-dialog-error role="alert" hidden></p>
        <div class="portal-action-dialog-actions">${notice ? '' : `<button type="button" class="portal-button" data-dialog-cancel aria-label="Close confirmation">${esc(cancelLabel)}</button>`}<button type="button" class="portal-button ${tone === 'danger' ? 'portal-button-danger' : 'primary'}" data-dialog-confirm>${esc(notice ? 'OK' : confirmLabel)}</button></div>
      </section>`;
      backdrop.querySelector('#portalActionDialogTitle').textContent = title;
      backdrop.querySelector('#portalActionDialogMessage').textContent = message;
      document.body.appendChild(backdrop);
      document.body.classList.add('portal-modal-open');
      const reasonInput = backdrop.querySelector('[data-dialog-reason]');
const inputField = backdrop.querySelector('[data-dialog-input]');
      const confirmButton = backdrop.querySelector('[data-dialog-confirm]');
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        document.removeEventListener('keydown', onKeyDown, true);
        backdrop.remove();
        if (!document.querySelector('.portal-action-dialog-backdrop, .portal-leave-modal-backdrop:not([hidden]), .portal-modal-backdrop:not([hidden]), .portal-org-modal-backdrop:not([hidden]), .portal-employee-detail-backdrop:not([hidden])')) document.body.classList.remove('portal-modal-open');
        resolve(value);
      };
      const cancel = () => finish(null);
      const onKeyDown = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); } };
      document.addEventListener('keydown', onKeyDown, true);
      backdrop.addEventListener('click', event => { if (event.target === backdrop && !notice) cancel(); });
      const cancelButton = backdrop.querySelector('[data-dialog-cancel]');
      if (cancelButton) cancelButton.addEventListener('click', cancel);
      confirmButton.addEventListener('click', () => {
        const reason = reasonInput ? reasonInput.value.trim() : '';
        const value = inputField ? inputField.value.trim() : '';
        if (requireInput && !value) {
          const error = backdrop.querySelector('[data-dialog-error]');
          error.textContent = 'Please enter a value to continue.';
          error.hidden = false;
          inputField.focus();
          return;
        }
        if (requireReason && !reason) {
          const error = backdrop.querySelector('[data-dialog-error]');
          error.textContent = 'Please enter a reason to continue.';
          error.hidden = false;
          reasonInput.focus();
          return;
        }
        finish({ confirmed: true, reason, value });
      });
      (inputField || reasonInput || confirmButton).focus();
    });
  }

  const showPortalNotice = (title, message, tone = 'danger') => showPortalActionDialog({ title, message, tone, notice: true });

// Promise-based single-field prompt. Returns the trimmed value, or null when cancelled.
function showPortalInputDialog({ title = 'Enter details', message = '', label = 'Value', value = '', type = 'text', placeholder = '', required = false, confirmLabel = 'Save', tone = 'warning' } = {}) {
  return showPortalActionDialog({ title, message, confirmLabel, tone, showInput: true, inputLabel: label, inputType: type, inputValue: value, inputPlaceholder: placeholder, requireInput: required }).then(result => result && result.confirmed ? (result.value || '') : null);
}

  // Replace browser-native alert boxes with the same accessible, styled in-app dialog.
  // Existing call sites remain compatible; notices are intentionally non-blocking.
  window.alert = message => { void showPortalNotice('Notification', String(message ?? ''), 'danger'); };

  // Every portal dialog supports Escape in addition to its visible close control.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const visible = Array.from(document.querySelectorAll('.portal-action-dialog-backdrop, .portal-leave-modal-backdrop:not([hidden]), .portal-modal-backdrop:not([hidden]), .portal-org-modal-backdrop:not([hidden]), .portal-employee-detail-backdrop:not([hidden])')).reverse();
    const backdrop = visible.find(node => node.getClientRects().length);
    if (!backdrop || backdrop.id === 'customerApplicationDetailModal') return; // This modal owns its own Escape handler.
    const closeButton = backdrop.querySelector('[aria-label*="close" i], [id^="close"]');
    if (closeButton) { event.preventDefault(); closeButton.click(); } else { event.preventDefault(); backdrop.hidden = true; document.body.classList.remove('portal-modal-open'); }
  });

  let sessionRedirecting = false;

  // Resolve the correct sign-in destination for every authenticated portal role.
  // The same shared portal bundle runs for customers, employees, and administrators.
  function getPortalAccountType() {
    const declaredRole = document.getElementById('portalRoot')?.dataset?.role;
    if (['customer', 'employee', 'admin'].includes(String(declaredRole || '').toLowerCase())) {
      return String(declaredRole).toLowerCase();
    }
    const page = location.pathname.toLowerCase();
    if (page.endsWith('/customer.html')) return 'customer';
    if (page.endsWith('/admin.html')) return 'admin';
    return 'employee';
  }

  function redirectToSignIn() {
    if (sessionRedirecting || !location.pathname.startsWith('/portal/')) return;
    sessionRedirecting = true;
    const accountType = getPortalAccountType();
    location.replace(`/login.html?reason=session-expired&accountType=${encodeURIComponent(accountType)}`);
  }

  // Intercept all same-origin API requests made from portal pages, including direct
  // fetch() calls that do not use the api() helper. This keeps timeout behaviour
  // consistent across customer, employee, HR, and admin workspaces.
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const response = await nativeFetch(input, init);
    if (location.pathname.startsWith('/portal/') && !sessionRedirecting) {
      let requestUrl;
      try { requestUrl = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href); } catch (_) {}
      if (requestUrl && requestUrl.origin === location.origin && requestUrl.pathname.startsWith('/api/')) {
        let authErrorMessage = '';
        if (response.status === 403) {
          const body = await response.clone().json().catch(() => ({}));
          authErrorMessage = String(body?.error || body?.message || '');
        }
        const expired = response.status === 401 || (response.status === 403 && /session.*(expired|invalid|not valid)|sign.?in.*required|authentication required|not authenticated/i.test(authErrorMessage));
        if (expired) redirectToSignIn();
      }
    }
    return response;
  };

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.headers || {})
      }
    });
    const body = options.download ? null : await response.json().catch(() => ({}));
    // A protected portal API returning 401 means the server-side session has expired.
    // Leave the protected workspace immediately instead of trapping the user on a page
    // where every action will continue to fail. Keep logout handling idempotent.
    const authErrorMessage = String(body?.error || '');
    const sessionExpired = response.status === 401 || (response.status === 403 && /session.*(expired|invalid|not valid)|sign.?in.*required|authentication required|not authenticated/i.test(authErrorMessage));
    if (sessionExpired) redirectToSignIn();
    if (!response.ok || (body && body.ok === false)) {
      const requestId = response.headers.get('X-Request-ID') || (body && body.requestId);
      const error = new Error((body && body.error) || 'The request failed.');
      error.status = response.status;
      error.responseBody = body;
      if (body && Array.isArray(body.duplicateApplications)) error.duplicateApplications = body.duplicateApplications;
      if (body && body.ownerConflict) error.ownerConflict = true;
      if (requestId) error.requestId = requestId;
      console.error('[SOBHAKRITA][api.request.failed]', {
        url: new URL(url, location.href).pathname,
        status: response.status,
        requestId: requestId || 'not-provided',
        message: error.message
      });
      throw error;
    }
    return body;
  }

  const formData = form => Object.fromEntries(new FormData(form).entries());

  /* ---------- Legacy portal sign-in form (portal/login.html redirects) ---------- */
  const login = $('#loginForm');
  if (login) {
    login.addEventListener('submit', async event => {
      event.preventDefault();
      $('#loginError').textContent = '';
      try {
        const body = await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'login', ...formData(login) }) });
        location.href = body.redirect;
      } catch (error) {
        $('#loginError').textContent = error.message;
      }
    });
  }
  const register = $('#registerForm');
  if (register) {
    register.addEventListener('submit', async event => {
      event.preventDefault();
      $('#registerError').textContent = '';
      try {
        const body = await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'register', ...formData(register) }) });
        location.href = body.redirect;
      } catch (error) {
        $('#registerError').textContent = error.message;
      }
    });
  }

  const root = $('#portalRoot');
  if (!root) return;

  const role = root.dataset.role;
  // Native validation is captured at the portal root so every form can show an inline explanation.
  root.addEventListener('invalid', event => {
    const field=event.target;if(!field||!field.matches('input,select,textarea'))return;
    field.setAttribute('aria-invalid','true');let note=field.nextElementSibling;
    if(!note||!note.classList.contains('portal-inline-validation-error')){note=document.createElement('p');note.className='form-error portal-inline-validation-error';note.setAttribute('role','alert');field.insertAdjacentElement('afterend',note);}
    note.textContent=field.validationMessage||'Please check this field.';
  },true);
  root.addEventListener('input',event=>{const field=event.target;if(!field||!field.matches('input,select,textarea'))return;if(field.checkValidity()){field.removeAttribute('aria-invalid');const note=field.nextElementSibling;if(note?.classList.contains('portal-inline-validation-error'))note.remove();}},true);
  if (role === 'customer') document.body.classList.add('portal-customer');
  if (role === 'employee') document.body.classList.add('portal-employee');
  let user = null;
  const isHrUser = () => /\bhr\b|human resources/i.test(String(user?.designation || '').trim());
  let flash = '';
  let requestedAppFilter = '';
  let leadMetricFilter = '';
  let currentView = 'overview';
  let careerSelectedJobId = 0;
  let careerSelectedApplicationStatus = '';
  let careerEditingJobId = 0;
  let careerSelectedApplicationId = 0;
  let careerHistoryReturnView = 'career-applicant-history';
  let previousView = '';
  let leadSearchTerm = '';
  let pendingLeadSearchTerm = '';
  let leadSearchReturnView = 'applications';
  const dashboardLeadState = { filter: '', search: '', page: 1 };
  const state = {
    notifications: [],
    notifyBound: false,
    chatBound: false,
    chat: { session: null, messages: [], loading: false, loaded: false, error: '' }
  };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  // Build date-input values in the user's local calendar (not UTC) to avoid day shifts.
  const localDateInputValue = (daysFromToday = 0) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + Number(daysFromToday || 0));
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  function renderSobhiText(value) {
    const escapeText = text => esc(text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    const lines = String(value ?? '').replace(/\r/g, '').split('\n');
    const out = [];
    let listType = '';
    const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = ''; } };
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { closeList(); continue; }
      const unordered = line.match(/^[-*+]\s+(.+)$/);
      const ordered = line.match(/^\d+[.)]\s+(.+)$/);
      if (unordered || ordered) {
        const nextType = unordered ? 'ul' : 'ol';
        if (listType !== nextType) { closeList(); out.push(`<${nextType} class="sobhi-rich-list">`); listType = nextType; }
        out.push(`<li>${escapeText((unordered || ordered)[1])}</li>`);
        continue;
      }
      closeList();
      const heading = line.match(/^#{1,6}\s+(.+)$/);
      const content = escapeText(heading ? heading[1] : line);
      out.push(heading ? `<strong class="sobhi-rich-heading">${content}</strong>` : `<p>${content}</p>`);
    }
    closeList();
    return out.join('');
  }

  function copyControl(value, label = 'Copy application reference') {
    return `<button class="portal-copy-btn" type="button" data-copy="${esc(value)}" aria-label="${esc(label)}" title="Copy">` +
      `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg></button>`;
  }

  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(value);
    const field = document.createElement('textarea');
    field.value = value; field.style.position = 'fixed'; field.style.opacity = '0';
    document.body.appendChild(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    if (!copied) throw new Error('Copy is not available in this browser.');
  }


  function fmt(value) {
    if (!value) return '—';
    let date;
    if (value instanceof Date) date = value;
    else {
      const raw = String(value).trim();
      // MySQL DATETIME values are stored as UTC in this application. Parse them
      // explicitly as UTC to avoid browser-dependent local-time interpretation.
      date = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
        ? new Date(raw.replace(' ', 'T') + 'Z') : new Date(raw);
    }
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }

  const NAV_BY_ROLE = {
    customer: [
      ['overview', 'Home'],
      ['applications', 'Applications'],
      ['queries', 'Enquiries'],
      ['pending-actions', 'Pending actions'],
      ['documents', 'Documents'],
      ['kyc', 'KYC details'],
      ['change-password', 'Change password']
    ],
    employee: [
      ['overview', 'Dashboard'],
      ['applications', 'Leads'],
      ['queries', 'Enquiries'],
      ['pending-actions', 'Pending actions'],
      ['team', 'Organisation Chart'],
      ['application-analytics','Leads Analytics'],
      ['request-analytics','Request Analytics'],
      ['organization-management','Employee Directory'],
      ['employee-create','Add Employee'],
      ['employee-onboarding','Employee Onboarding Approvals'],
      ['regions','Region Management'],
      ['branches','Branch Management'],
      ['promotions','Promotion Requests & Approvals'],
      ['leave-policy','Leave Policy'],
      ['holidays','Holiday Calendar'],
      ['lenders','Lender Directory'],
      ['lender-create','Add Lender'],
      ['security','Account Security'],
      ['payout', 'Payout'],
      ['my-time', 'My Time'],
      ['leave', 'My Leaves'],
      ['employment', 'My employment'],
      ['my-documents', 'My Documents'],
      ['exit-formalities', 'Exit formalities'],
      ['employee-documents', 'People Documents & Letters'],
      ['kyc', 'KYC details'],
      ['change-password', 'Change password']
    ],
    admin: [
      ['application-analytics', 'Leads Analytics'],
      ['request-analytics', 'Request Analytics'],
      ['lead-inventory', 'Lead Inventory'],
      ['lead-intelligence', 'Lead Intelligence'],
      ['lead-sla', 'SLA Policies'],
      ['lead-allocation', 'Lead Allocation Policy'],
      ['lead-exceptions', 'Management Exceptions'],
      ['lead-duplicates', 'Duplicate Leads'],
      ['lead-reports', 'Scheduled Reports'],
      ['lead-followups', 'Lead Follow-ups'],
      ['applications', 'Applications'],
      ['organization-management', 'Employee Directory'],
      ['employee-onboarding', 'Employee Onboarding Approvals'],
      ['regions', 'Region Management'],
      ['branches', 'Branch Management'],
      ['team', 'Organisation Chart'],
      ['promotions', 'Promotion Requests & Approvals'],
      ['leave', 'Leave Requests'],
      ['leave-policy', 'Leave Policy'],
      ['holidays', 'Holiday Calendar'],
      ['queries', 'Support requests'],
      ['payout', 'Payroll & Payouts'],
      ['lenders', 'Lender Directory'],
      ['lender-create', 'Add Lender'],
      ['security', 'Account Security']
    ]
  };
  const nav = NAV_BY_ROLE[role] || NAV_BY_ROLE.customer;

  const VIEW_LABELS = {
    overview: role === 'customer' ? 'Home' : role === 'admin' ? 'Leads Analytics' : 'Dashboard',
    applications: role === 'employee' ? 'Leads' : 'Applications',
    documents: 'Documents',
    'pending-actions': 'Pending actions',
    profile: 'My Profile',
    'personal-information': 'Personal information',
    kyc: 'KYC details',
    'change-password': 'Change password',
    security: 'Access & Security',
    support: 'Support',
    queries: role === 'employee' ? 'Enquiries' : role === 'customer' ? 'Support' : 'Support requests',
    'new-application': role === 'employee' ? 'Add a lead' : 'Submit new application',
    'new-query': 'New request',
    'new-loan': role === 'employee' ? 'Add a lead' : 'Submit new application',
    'new-insurance': role === 'employee' ? 'Add a lead' : 'Submit new application',
    employees: 'Employee Directory',
    'organization-management': 'Employee Directory',
    'employee-create': 'Add Employee',
    branches: 'Branch Management',
    regions: 'Region Management',
    'leave-policy': 'Leave Policy',
    'holidays': 'Holiday Calendar',
    'application-analytics': 'Leads Analytics',
    'request-analytics': 'Request Analytics',
    'lead-inventory': 'Lead Inventory',
    'lead-intelligence': 'Lead Intelligence',
    'lead-operations': 'Lead Operations',
    'lead-sla': 'SLA Policies',
    'lead-allocation': 'Lead Allocation Policy',
    'lead-exceptions': 'Management Exceptions',
    'lead-duplicates': 'Duplicate Leads',
    'lead-reports': 'Scheduled Reports',
    'lead-followups': 'Lead Follow-ups',
    'leadership-scope': 'Leadership Scope & Responsibilities',
    'employee-onboarding': 'Employee Onboarding Approvals',
    'career-job-create': 'Job Vacancy Creation',
    'career-job-postings': 'Job Postings',
    'career-applicant-history': 'Applicant History',
    'career-offer-approvals': 'Offer Approvals',
    'career-candidate-directory': 'Candidate Search & History',
    'careers-management': 'Careers & Hiring',
    'my-time': 'My Time',
    'team-leave-approvals': 'Team Leave Approvals',
    'team-attendance': 'Team Attendance & Correction Approvals',
    promotions: 'Promotion Approvals',
    'lender-create': 'Add Lender',
    'cross-branch-leads': 'Cross-branch Leads (Read-only)',
    'managed-leads': 'Branch Work Queue',
    team: role === 'employee' ? 'Team' : 'My Organisation',
    leave: 'My Time',
    'exit-formalities': 'Exit formalities',
    'employee-documents': 'Employee document library',
    employment: 'My employment',
    payout: role === 'employee' ? 'Payout' : 'Payouts',
    lenders: 'Lender Directory'
  };

  const ROLE_LABEL = { customer: 'Customer', employee: 'Employee', admin: 'Administrator' };

  const LOAN_PRODUCTS = [
    'Personal Loan', 'Business Loan', 'Home Loan', 'Mortgage / Loan Against Property',
    'Car Loan', 'Education Loan', 'Agriculture Loan', 'Industrial / MSME Loan',
    'Not sure — help me choose'
  ];
  const INSURANCE_PRODUCTS = [
    'Life Insurance', 'Health Insurance', 'Term Insurance', 'Motor Insurance',
    'Business Insurance', 'Not sure — help me choose'
  ];

  function takeFlash() {
    const message = flash;
    flash = '';
    return message ? `<p class="portal-message">${esc(message)}</p>` : '';
  }

  function panel(title, content) {
    return `<section class="portal-panel"><h2>${title}</h2>${content}</section>`;
  }

  function humanLabel(value) {
    return String(value || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/\b\w/g, character => character.toUpperCase());
  }

  function displayPayloadValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.length
      ? `<ul class="portal-detail-list">${value.map(item => `<li>${displayPayloadValue(item)}</li>`).join('')}</ul>` : '—';
    if (typeof value === 'object') {
      const entries = Object.entries(value).filter(([, item]) => item !== null && item !== '');
      return entries.length ? `<dl class="portal-nested-details">${entries.map(([key, item]) => `<div><dt>${esc(humanLabel(key))}</dt><dd>${displayPayloadValue(item)}</dd></div>`).join('')}</dl>` : '—';
    }
    return esc(String(value));
  }

  function payloadSections(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return `<div class="portal-detail-value">${displayPayloadValue(payload)}</div>`;
    const fields = [];
    const addFields = (object, path = []) => {
      Object.entries(object).forEach(([key, value]) => {
        if (value === null || value === '' || value === undefined) return;
        const normalized = String(key).replace(/[_-]+/g, '').toLowerCase();
        if (/^(consent|consentversion|consentat|consenttimestamp|consentaccepted|termsaccepted)$/.test(normalized)) return;
        if (value && typeof value === 'object' && !Array.isArray(value)) addFields(value, [...path, key]);
        else fields.push({ key, path, value, source: [...path, key].join(' ').toLowerCase() });
      });
    };
    addFields(payload);
    if (!fields.length) return '<p class="portal-muted">No additional application details were provided.</p>';

    const groups = new Map();
    const niceLabels = {
      employername: 'Employer name', companyname: 'Company name', companytype: 'Company type',
      workemail: 'Work email', netmonthlysalary: 'Net monthly salary', salarymode: 'Salary payment mode',
      employmenttype: 'Employment type', currentaddress: 'Address', permanentaddress: 'Address',
      sameascurrentaddress: 'Same as residential address', pincode: 'PIN code', permanentpincode: 'PIN code',
      permanentcity: 'City', permanentstate: 'State', permanentdistrict: 'District', permanentmandal: 'Mandal / taluk', permanentstreet: 'Street / locality',
      currenthousenumber: 'House / flat number', permanenthousenumber: 'House / flat number',
      aadhaarnumber: 'Aadhaar number', pannumber: 'PAN number', dob: 'Date of birth'
    };
    const labelFor = key => niceLabels[String(key).replace(/[_-]+/g, '').toLowerCase()] || humanLabel(key);
    fields.forEach(field => {
      const key = String(field.key).replace(/[_-]+/g, '').toLowerCase();
      const source = field.source;
      const isAddress = /address|city|state|pin|postal|district|mandal|country|residence|sameascurrentaddress/.test(source);
      let group, subgroup = '';
      if (isAddress) {
        group = 'Address details';
        subgroup = /permanent|sameascurrentaddress/.test(source) ? 'Permanent address' : 'Residential address';
      } else if (/income|salary|employment|business|turnover|occupation|company|work|employer/.test(source)) group = 'Income details';
      else if (/loan|amount|tenure|purpose|product|insurance|cover|premium/.test(source)) group = 'Loan details';
      else if (/nominee|dependent|family|spouse|relationship/.test(source)) group = 'Family details';
      else group = 'Other details';
      if (!groups.has(group)) groups.set(group, new Map());
      const subgroups = groups.get(group);
      if (!subgroups.has(subgroup)) subgroups.set(subgroup, []);
      subgroups.get(subgroup).push([labelFor(field.key), field.value]);
    });
    return [...groups.entries()].map(([group, subgroups]) => `<section class="portal-detail-group"><h3>${esc(group)}</h3>${[...subgroups.entries()].map(([subgroup, items]) => `${subgroup ? `<h4 class="portal-detail-subheading">${esc(subgroup)}</h4>` : ''}<dl class="portal-detail-grid">${items.map(([label, value]) => `<div class="portal-detail-field"><dt>${esc(label)}</dt><dd>${displayPayloadValue(value)}</dd></div>`).join('')}</dl>`).join('')}</section>`).join('');
  }

  function metrics(items) {
    return `<div class="portal-grid">${items.map(([label, value, target]) => target ? `<button class="metric metric-action" type="button" data-metric="${esc(target)}"><span>${esc(label)}<i aria-hidden="true">↗</i></span><strong>${esc(value ?? 0)}</strong><small>View details</small></button>` : `<div class="metric"><span>${esc(label)}</span><strong>${esc(value ?? 0)}</strong></div>`).join('')}</div>`;
  }

  // Library files are always removable. Files attached to a document request
  // remain protected after acceptance so an approved underwriting record cannot
  // be silently removed from the application history.
  function canCustomerDeleteDocument(document) {
    return role === 'customer' && (!document.request_id || document.status !== 'Accepted');
  }

  function documentDeleteAction(document) {
    if (canCustomerDeleteDocument(document)) {
      return `<button class="portal-button portal-button-danger portal-delete-document" type="button" data-delete-document="${esc(document.document_id)}">Delete</button>`;
    }
    return document.status === 'Accepted' ? `<span class="portal-document-protected" title="Accepted application documents are retained as part of the application record.">Accepted · protected</span>` : '';
  }

  function initialsOf(name) {
    return String(name || 'Sobhakrita').trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase();
  }

  function avatarMarkup(extraClass = '') {
    const initials = esc(initialsOf(user && user.full_name));
    if (user && user.photo) {
      return `<span class="portal-avatar ${extraClass}"><img class="portal-avatar-img" src="/api/profile-photo?v=${encodeURIComponent(user.photo_version || 0)}" alt=""><span class="portal-avatar-fallback" hidden>${initials}</span></span>`;
    }
    return `<span class="portal-avatar ${extraClass}" aria-hidden="true">${initials}</span>`;
  }

  function bindAvatarFallbacks() {
    $$('.portal-avatar-img', root).forEach(image => {
      image.onerror = () => {
        image.hidden = true;
        const fallback = image.nextElementSibling;
        if (fallback) fallback.hidden = false;
      };
    });
  }

  function updateTopAvatar() {
    const host = root.querySelector('.portal-user .portal-avatar');
    if (!host) return;
    const template = document.createElement('template');
    template.innerHTML = avatarMarkup().trim();
    host.replaceWith(template.content.firstElementChild);
    bindAvatarFallbacks();
  }

  function chatWidgetMarkup() {
    if (role !== 'customer') return '';
    return `
      <div class="sobhi portal-sobhi" data-portal-sobhi>
        <section class="sobhi-panel" id="portalSobhiPanel" role="dialog" aria-modal="false" aria-labelledby="portalSobhiTitle" hidden>
          <header class="sobhi-head">
            <span class="sobhi-avatar" aria-hidden="true">S</span>
            <span class="sobhi-head-copy">
              <strong id="portalSobhiTitle">Sobhi</strong>
              <small><span class="sobhi-status-dot" aria-hidden="true"></span>Customer support</small>
            </span>
            <div class="sobhi-head-actions">
              <button class="sobhi-new-chat" type="button" data-chat-new aria-label="Start a new chat" title="Start a new chat">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                <span>New chat</span>
              </button>
              <button class="sobhi-icon-btn" type="button" data-chat-close aria-label="Close chat">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
              </button>
            </div>
          </header>
          <div class="sobhi-messages portal-sobhi-log" id="portalSobhiLog" role="log" aria-live="polite"></div>
          <form class="sobhi-compose" id="portalSobhiForm">
            <label class="sr-only" for="portalSobhiInput">Message</label>
            <input id="portalSobhiInput" name="message" type="text" placeholder="Type your message…" autocomplete="off" maxlength="4000" required>
            <button class="sobhi-send" type="submit" aria-label="Send message">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
            </button>
          </form>
          <p class="sobhi-note">Private to your account · saved to your support history</p>
        </section>
      </div>
      <div class="sfs-floating-stack portal-sobhi-launcher">
        <div class="sfs-chat-wrapper">
          <div class="sfs-greeting-pill" id="portalChatPill">Need help?</div>
          <button class="sfs-float-btn sfs-chatbot-btn" id="portalChatToggle" type="button" aria-controls="portalSobhiPanel" aria-expanded="false" aria-label="Chat with Sobhi, customer support">
            <svg width="38" height="38" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <defs>
                <linearGradient id="portalSobhiOrange" x1="7" y1="3" x2="21" y2="18" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#EE9B52"/><stop offset="100%" stop-color="#C86D1F"/>
                </linearGradient>
                <linearGradient id="portalSobhiTeal" x1="11" y1="14" x2="25" y2="29" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stop-color="#42D392"/><stop offset="100%" stop-color="#1B996B"/>
                </linearGradient>
              </defs>
              <path d="M21.5 3L7 16.5H15.5L21.5 3Z" fill="url(#portalSobhiOrange)"/>
              <path d="M15.5 16.5L12.5 19.5L17.5 15L15.5 16.5Z" fill="#A65514"/>
              <path d="M10.5 29L25 15.5H16.5L10.5 29Z" fill="url(#portalSobhiTeal)"/>
              <path d="M16.5 15.5L19.5 12.5L14.5 17L16.5 15.5Z" fill="#137350"/>
            </svg>
          </button>
        </div>
      </div>`;
  }

  /* ---------- Shell ---------- */
  function shell(title, body) {
    const backLink = ''; 
    const supportLink = role === 'customer'
      ? `<button class="portal-top-link" type="button" data-view="support">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6 9.5 9.5M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/></svg>
          <span>Support</span>
        </button>`
      : '';

    root.innerHTML = `
      <div class="portal-shell">
        <aside class="portal-side">
          <a class="brand" href="${role === 'customer' ? '#overview' : '/'}" data-view="overview">
            <img src="/assets/img/logo-mark.png" alt="" width="46" height="37">
            <span>Sobhakrita Fintech</span>
          </a>
          <p class="portal-side-label">Portal navigation</p>
          <nav aria-label="Portal navigation">
            ${(role !== 'customer' && isHrUser() ? [
              ['My Details', [['personal-information','Personal Details']]],
              ['My Employment', [['employment','Employment Details'],['my-documents','My Documents'],['self-exit','Exit Formalities']]],
              ['My Account & Verification', [['kyc','KYC & Security'],['change-password','Change Password']]],
              ['People Management', [['team','Organisation Chart'],['organization-management','Employee Directory'],['employee-create','Add Employee'],['employee-onboarding','Onboarding Approvals'],['exit-formalities','Employee Exit Formalities']]],
              ['Career Management', [['career-job-create','Job Vacancy Creation'],['career-job-postings','Job Postings'],['career-candidate-directory','Candidate Search & History']]],
              ['My Time', [['my-time','My Attendance'],['leave','My Leaves']]],
              ['Company Policies', [['leave-policy','Leave Policy'],['holidays','Holiday Calendar']]],
              ['People Documents & Letters', [['employee-documents','People Documents & Letters'],['promotions','Compensation & Promotion Letters']]],
              ['Payroll & Rewards', [['payout','Payroll & Payouts']]]
            ] : role === 'employee' ? [
              ['Personal', [['profile','My Profile']]],
              ...(['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)?[['Analytics', [['application-analytics','Leads Analytics'],['request-analytics','Request Analytics']]]]:[]),
              ...(user?.designation==='Managing Director' ? [
                ['Lead Inventory', [['lead-inventory','Lead Inventory'],['lead-intelligence','Lead Intelligence'],['managed-leads','Team Lead Allocation']]],
                ['Company-wide Lead Governance', [['lead-sla','SLA Policies'],['lead-allocation','Lead Allocation Policy'],['lead-exceptions','Management Exceptions'],['lead-duplicates','Duplicate Leads'],['lead-reports','Scheduled Reports']]]
              ] : ['Regional Manager','Branch Manager'].includes(user?.designation) ? [
                ['Lead Operations', [['lead-inventory','Lead Inventory'],['lead-intelligence','Lead Intelligence'],['managed-leads','Team Lead Allocation'],['lead-exceptions','Management Exceptions'],['lead-duplicates','Duplicate Leads']]]
              ] : [
                ['My Leads', [['applications','My Leads']]]
              ]),
              ['Customer Management', [['lead-followups','Lead Follow-ups & Reminders'],['management-followups','Open Follow-ups'], ...(['Employee','Frontline Employee'].includes(user?.designation)?[['queries','Enquiries'],['pending-actions','Pending Actions']]:[])]],
              ...(['Managing Director'].includes(user?.designation)?[['My Lenders',[['lenders','Lender Directory'],['lender-create','Add Lender']]]]:[]),
              ['My Team', [...(['Managing Director','Regional Manager','Branch Manager','HR'].includes(user?.designation)?[['team','Organisation Chart'],['organization-management','Employee Directory'],['team-attendance','Team Attendance & Correction Approvals']]:[]), ...(['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)?[['team-leave-approvals','Team Leave Approvals']]:[]), ...(isHrUser()?[['employee-create','Add Employee'],['employee-onboarding','Employee Onboarding Approvals'],['employee-documents','People Documents & Letters']]:user?.designation==='Managing Director'?[['employee-create','Add Employee']]:[]), ...(user?.designation==='Managing Director'?[['employee-onboarding','Employee Onboarding Approvals'],['career-job-postings','Vacancy Approvals']]:[])]],
              ['Organisation & Locations', ...(['HR','Managing Director'].includes(user?.designation)?[[['regions','Region Management']]]:[]), ...(['HR','Managing Director','Regional Manager'].includes(user?.designation)?[[['branches','Branch Management']]]:[])],
              ['Compensation & Career', ...(['Branch Manager','Regional Manager','Managing Director'].includes(user?.designation)?[[['promotions','Promotion Requests & Approvals']]]:[])],
              ['Performance', [['performance-dashboard',(['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)?'Business Performance':'My Performance')], ...(['Branch Manager','Regional Manager','Managing Director'].includes(user?.designation)?[['target-planning','Set / Revise Targets']]:[])]],
              ...(['Managing Director'].includes(user?.designation)?[['Account Administration',[['security','Account Security']]]]:[]),
              ['My Employment', [['employment','Employment Details'],['my-documents','My Documents'],['self-exit','Exit Formalities']]],
              ['My Time', [['my-time','My Attendance'],['leave','My Leaves']]],
              ...(['HR','Managing Director'].includes(user?.designation)?[['Company Policies',[['leave-policy','Leave Policy'],['holidays','Holiday Calendar']]]]:[]),
              ['My Pay', [['payout','My Pay'],['bank-details','Bank Details']]],
              ['KYC & Security', [['kyc','KYC & Security'],['change-password','Change Password']]]
            ] : role === 'customer' ? [
              ['Personal', [['overview','Home'],['profile','My Profile']]],
              ['My Applications', [['applications','Applications']]],
              ['Support', [['queries','Enquiries'],['pending-actions','Pending Actions']]],
              ['Documents & KYC', [['documents','Documents'],['kyc','KYC Details']]],
              ['Account & Security', [['change-password','Change Password']]]
            ] : [
              ['Personal', [['profile','My Profile']]],
              ['Analytics', [['application-analytics','Leads Analytics'],['request-analytics','Request Analytics']]],
              ['Lead Operations', [['lead-inventory','Lead Inventory'],['lead-intelligence','Lead Intelligence'],['lead-exceptions','Management Exceptions'],['lead-duplicates','Duplicate Leads']]],
              ['Customer Management', [['lead-followups','Lead Follow-ups & Reminders'],['management-followups','Open Follow-ups']]],
              ['My Lenders', [['lenders','Lender Directory'],['lender-create','Add Lender']]],
              ['My Team', [['team','Organisation Chart'],['organization-management','Employee Directory'],['team-attendance','Team Attendance & Correction Approvals'],['team-leave-approvals','Team Leave Approvals'],['employee-onboarding','Employee Onboarding Approvals']]],
              ['Organisation & Locations', [[['regions','Region Management'],['branches','Branch Management']]]],
              ['Performance', [['performance-dashboard',(['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)?'Business Performance':'My Performance')],['target-planning','Set / Revise Targets']]],
              ['My Team', [['team-attendance','Team Attendance & Correction Approvals'],['team-leave-approvals','Team Leave Approvals']]],
              ['Leave & Attendance', [['leave','Leave Approvals'],['holidays','Holiday Calendar']]],
              ['Payroll & Rewards', [['payout','Payroll & Payouts'],['promotions','Promotion Requests & Approvals']]],
              ['Career Management', [['career-job-postings','Vacancy Approvals'],['career-offer-approvals','Offer Approvals']]],
              ['Account Administration', [['security','Account Security'],['change-password','Change Password']]]
            ]).filter(group => Array.isArray(group) && Array.isArray(group[1]) && group[1].length).map(([heading, rawItems], index) => { const flattenNavItems = value => Array.isArray(value) ? (typeof value[0] === 'string' && typeof value[1] === 'string' ? [value] : value.flatMap(flattenNavItems)) : []; const items = rawItems.flatMap(flattenNavItems); const expanded = items.some(([id]) => id === currentView); return `${index ? '<div class="portal-nav-divider" role="separator" aria-orientation="horizontal"></div>' : ''}<section class="portal-nav-section ${expanded ? 'is-expanded' : ''}"><button class="portal-nav-group-label" type="button" data-nav-toggle aria-expanded="${expanded}" aria-controls="portal-nav-items-${index}"><span>${heading}</span><span class="portal-nav-chevron" aria-hidden="true">⌄</span></button><div class="portal-nav-items" id="portal-nav-items-${index}" ${expanded ? '' : 'hidden'}>${items.map(([id,label]) => `<a href="#${id}" data-view="${id}">${label}</a>`).join('')}</div></section>`; }).join('')}
          </nav>
          <div class="portal-side-foot">${backLink}</div>
        </aside>
        <main class="portal-main">
          <div class="portal-top-actions">
              ${supportLink}
              <div class="portal-notify" id="portalNotify">
                <button class="portal-icon-btn" id="notifyToggle" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Notifications">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
                  <span class="portal-notify-badge" id="notifyBadge" hidden>0</span>
                </button>
                <div class="portal-notify-pop" id="notifyPop" hidden>
                  <div class="portal-notify-head"><strong>Notifications</strong><span><button type="button" id="notificationSettings">Settings</button> <button type="button" id="notifyClose">Close</button></span></div>
                  <div class="portal-notify-list" id="notifyList"><p class="portal-muted">Loading…</p></div>
                </div>
              </div>
              <button class="portal-icon-btn portal-signout-btn" id="signOut" type="button" aria-label="Sign out" title="Sign out">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/></svg>
              </button>
              ${['customer','employee'].includes(role) ? `
              <div class="portal-profile-menu ${role === 'employee' ? 'portal-employee-profile-menu' : ''}" id="portalProfileMenu">
                ${role === 'employee' ? `<button class="portal-icon-btn portal-profile-icon" id="portalProfileToggle" type="button" aria-label="My profile" title="My profile">${avatarMarkup()}</button>` : `<div class="portal-user portal-user-action" id="portalProfileToggle" role="button" tabindex="0" aria-label="My profile">${avatarMarkup()}<span><strong>${esc((user && user.full_name) || 'My account')}</strong><small>Account</small></span></div>`}
              </div>` : `
              <div class="portal-user portal-user-action" aria-label="Signed-in administrator account">
                ${avatarMarkup()}
                <span><strong>${esc((user && user.full_name) || '')}</strong></span>
              </div>`}
            </div>
          <div id="portalContent">${body || ''}</div>
          ${role === 'customer' ? `<div class="portal-page-footer" id="portalPageFooter" hidden><button class="portal-page-back" id="portalPageBack" type="button"><span aria-hidden="true">←</span><span>Back</span></button></div>` : ''}
        </main>
      </div>
      ${chatWidgetMarkup()}`;

    const signOutButton = $('#signOut');
    if (signOutButton) signOutButton.onclick = async () => {
      signOutButton.disabled = true;
      signOutButton.setAttribute('aria-busy', 'true');
      try {
        await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
      } catch (_) {
        // The server may already have expired the session; never keep protected UI visible.
      } finally {
        if (root) root.replaceChildren();
        try { history.replaceState(null, '', role === 'customer' ? '/' : '/login.html'); } catch (_) {}
        location.replace(role === 'customer' ? '/' : '/login.html');
      }
    };

    const profileButton = $('#portalProfileToggle');
    if (profileButton) { profileButton.addEventListener('click', () => navigate('profile')); profileButton.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); navigate('profile'); } }); }

    const portalBack = $('#portalPageBack');
    if (portalBack) portalBack.addEventListener('click', () => navigate(previousView || 'overview'));

    $$('[data-view]', root).forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        navigate(link.dataset.view);
      });
    });
    // Content views are rendered after the initial portal boot; delegate button navigation so dashboard CTAs work reliably.
    root.addEventListener('click', event => { const button=event.target.closest('button[data-view]'); if(!button||!root.contains(button))return; event.preventDefault(); navigate(button.dataset.view); });
    $$('[data-nav-toggle]', root).forEach(toggle => {
      toggle.addEventListener('click', () => {
        const section = toggle.closest('.portal-nav-section');
        const items = section && section.querySelector('.portal-nav-items');
        if (!items) return;
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!expanded));
        items.hidden = expanded;
        section.classList.toggle('is-expanded', !expanded);
      });
    });

    bindAvatarFallbacks();
    if (!state.copyBound) {
      state.copyBound = true;
      root.addEventListener('click', async event => {
        const button = event.target.closest('[data-copy]');
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        try {
          await copyText(button.dataset.copy || '');
          button.classList.add('is-copied');
          button.title = 'Copied';
          button.setAttribute('aria-label', 'Copied');
          window.setTimeout(() => { button.classList.remove('is-copied'); button.title = 'Copy'; button.setAttribute('aria-label', 'Copy application reference'); }, 1400);
        } catch (error) { button.title = 'Unable to copy'; }
      });
    }
    initNotifications();
    initChatWidget();
  }

  /* ---------- Router ---------- */
  async function navigate(view, options = {}) {
    if (view === 'overview' && role !== 'customer' && (role === 'admin' || ['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation))) view = 'application-analytics';
    if (['lead-sla','lead-allocation','lead-reports'].includes(view) && user?.designation !== 'Managing Director') {
      flash = 'Company-wide SLA, allocation and scheduled-report policies are managed by the Managing Director.';
      view = ['Regional Manager','Branch Manager'].includes(user?.designation) ? 'lead-exceptions' : (role === 'employee' ? 'applications' : 'overview');
    }
    const content = $('#portalContent');
    if (!content) return;
    if (view !== currentView) {
      previousView = currentView;
      // Candidate detail is transient: leaving Applicant History must return to its register next time.
      if (currentView === 'career-applicant-history') careerSelectedApplicationId = 0;
      if (view === 'career-applicant-history') careerSelectedApplicationId = 0;
    }
    currentView = view;

    $$('[data-view]', root).forEach(link => link.classList.toggle('is-active', link.dataset.view === view));
    const activeNavLink = root.querySelector(`.portal-nav-items [data-view="${CSS.escape(view)}"]`);
    if (activeNavLink) {
      const section = activeNavLink.closest('.portal-nav-section');
      const toggle = section && section.querySelector('[data-nav-toggle]');
      const items = section && section.querySelector('.portal-nav-items');
      if (toggle && items) { toggle.setAttribute('aria-expanded', 'true'); items.hidden = false; section.classList.add('is-expanded'); }
    }
    const label = VIEW_LABELS[view] || 'Dashboard';
    const heading = root.querySelector('.portal-top h1');
    if (heading) heading.textContent = label;
    const back = $('#portalPageFooter');
    if (back) back.hidden = view === 'overview' || !previousView || previousView === view;
    document.title = `${label} | ${ROLE_LABEL[role] || 'Secure'} portal | Sobhakrita Fintech`;
    try {
      const nextHash = '#' + view;
      const dashboardState = view === 'overview' ? { portalDashboardFilter: dashboardLeadState.filter, portalDashboardSearch: dashboardLeadState.search, portalDashboardPage: dashboardLeadState.page } : {};
      if (options.fromHistory) { if (location.hash !== nextHash || view === 'overview') history.replaceState({ portalView: view, portalLeadFilter: view === 'applications' ? leadMetricFilter : '', ...dashboardState }, '', nextHash); }
      else if (location.hash !== nextHash) history.pushState({ portalView: view, portalLeadFilter: view === 'applications' ? leadMetricFilter : '', ...dashboardState }, '', nextHash);
    } catch (error) { /* ignore */ }

    content.innerHTML = '<p class="portal-muted">Loading…</p>';

    try {
      if (view === 'overview' && role !== 'customer' && isHrUser()) return await renderHRDashboard(content);
      if (view === 'overview') return await renderOverview(content);
      if (view === 'application-analytics') { const data=await api('/api/portal?action=dashboard'); renderAdminDashboard(content,data); return; }
      if (view === 'lead-inventory') return await renderLeadInventory(content);
      if (view === 'lead-intelligence') return await renderLeadIntelligence(content);
      if (view === 'lead-operations' || view === 'lead-sla') return await renderLeadOperations(content, 'sla');
      if (view === 'lead-allocation') return await renderLeadOperations(content, 'allocation');
      if (view === 'lead-exceptions') return await renderLeadOperations(content, 'exceptions');
      if (view === 'lead-duplicates') return await renderLeadOperations(content, 'duplicates');
      if (view === 'lead-reports') return await renderLeadOperations(content, 'reports');
      if (view === 'lead-followups') return await renderLeadFollowups(content);
      if (view === 'management-followups') return await renderManagementFollowups(content);
      if (view === 'leadership-scope') return await renderLeadershipScope(content);
      if (view === 'applications') return await renderApplications(content);
      if (view === 'search-applications') { navigate('applications', { fromHistory: true }); return; }
      if (view === 'new-application' || view === 'new-loan' || view === 'new-insurance') return await renderNewApplication(content, view === 'new-insurance');
      if (view === 'documents') return await renderDocuments(content);
      if (view === 'pending-actions') return await renderPendingActions(content);
      if (view === 'profile' || view === 'employment' || view === 'personal-information') return await renderProfile(content, view);
      if (view === 'kyc') return await renderKyc(content);
      if (view === 'change-password') return await renderChangePassword(content);
      if (view === 'support' || view === 'queries' || view === 'request-analytics') return await renderQueries(content);
      if (view === 'new-query') return await renderNewQuery(content);
      if (view === 'employees') return await renderEmployeeDirectory(content);
      if (view === 'organization-management') return await renderEmployeeDirectory(content);
      if (view === 'employee-create') return await renderEmployeeCreate(content);
      if (view === 'career-job-create') return await renderCareerJobCreate(content);
      if (view === 'career-job-postings') return await renderCareerJobPostings(content);
      if (view === 'career-applicant-history') return await renderCareerApplicantHistory(content);
      if (view === 'career-offer-approvals') return await renderCareerOfferApprovals(content);
      if (view === 'career-candidate-directory') return await renderCareerCandidateDirectory(content);
      if (['careers-management','career-vacancies','career-candidates'].includes(view)) return await renderCareersManagement(content, view);
      if (view === 'employee-onboarding') return await renderEmployeeOnboarding(content);
      if (view === 'branches') return await renderBranchManagement(content);
      if (view === 'regions') return await renderRegionManagement(content);
      if (['performance-dashboard','branch-performance','region-performance'].includes(view)) return await renderBusinessPerformanceDashboard(content);
      if (view === 'target-planning') return await renderTargetPlanning(content);
      if (view === 'leave-policy') return await renderLeavePolicy(content);
      if (view === 'holidays') return await renderHolidayManagement(content);
      if (view === 'promotions') return await renderPromotionApprovals(content);
      if (view === 'lender-create') return await renderLenderCreate(content);
      if (view === 'cross-branch-leads') return await renderCrossBranchLeads(content);
      if (view === 'managed-leads') return await renderManagedLeads(content);
      if (view === 'team') return await renderTeam(content);
      if (view === 'leave') return await renderMyLeaves(content);
      if (view === 'my-time') return await renderMyTime(content);
      if (view === 'leave') return await renderMyLeaves(content);
      if (view === 'team-leave-approvals') return await renderTeamLeaveApprovals(content);
      if (view === 'team-attendance') return await renderTeamAttendance(content);
      if (view === 'exit-formalities') return await renderExitFormalities(content, 'employee-exits');
      if (view === 'self-exit') return await renderExitFormalities(content, 'self-exit');
      if (view === 'my-documents') return await renderMyDocuments(content);
      if (view === 'employee-documents') return await renderEmployeeDocuments(content);
      if (view === 'payout') return await renderPayout(content);
      if (view === 'bank-details' && role === 'employee') return await renderBankDetails(content);
      if (view === 'lenders' && (role === 'admin'||user?.designation==='Managing Director')) return await renderLenderManagement(content);
      if (view === 'security' && (role === 'admin'||user?.designation==='Managing Director')) return await renderSecurity(content);
      return await renderOverview(content);
    } catch (error) {
      const diagnostic = error.status ? `HTTP ${Number(error.status)}${error.requestId ? ` · Request ID ${esc(error.requestId)}` : ''}` : '';
      content.innerHTML = panel('Unable to load this page', `<p class="form-error">${esc(error.message)}</p>${diagnostic ? `<p class="portal-muted">${diagnostic}</p>` : ''}<p>Check your connection and try again. If the problem continues, share the HTTP status and request ID with your administrator.</p>`);
    }
  }

  /* ---------- Dashboard ---------- */
  async function renderHRDashboard(content) {
    const [org, jobsData, appsData]=await Promise.all([api('/api/portal?action=org-directory'),api('/api/portal?action=career-jobs'),api('/api/portal?action=career-applications')]);
    const employees=org.employees||[],candidates=appsData.applications||[],openings=jobsData.jobs||[];
    const active=employees.filter(e=>Number(e.is_active)===1).length;
    const stages=['Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn'];
    const stageCounts=stages.map(stage=>({stage,count:candidates.filter(c=>c.stage===stage).length}));const max=Math.max(1,...stageCounts.map(x=>x.count));
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-hr-welcome"><div><span class="portal-eyebrow">HUMAN RESOURCES</span><h2>My Team Overview</h2><p>One workspace for workforce records, recruitment, onboarding, leave, policy and employee lifecycle events.</p></div><span class="portal-hr-hero-mark" aria-hidden="true">HR</span></section>
      <div class="portal-hr-stat-grid"><article class="portal-hr-stat blue"><span>Active workforce</span><strong>${active}</strong><small>Current employee records</small></article><article class="portal-hr-stat mint"><span>Published vacancies</span><strong>${openings.filter(x=>x.status==='Published').length}</strong><small>Visible on public Careers page</small></article><article class="portal-hr-stat violet"><span>Applicants in pipeline</span><strong>${candidates.filter(c=>c.status==='Open').length}</strong><small>Open recruitment activity</small></article><article class="portal-hr-stat coral"><span>New applicants</span><strong>${candidates.filter(c=>['Received','HR Screening'].includes(c.stage)).length}</strong><small>Initial review needed</small></article></div>
      <div class="portal-hr-dashboard-grid"><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Recruitment pipeline</h2><p class="portal-muted">Candidate count by current stage.</p></div><button class="portal-button" type="button" data-view="career-job-postings">Manage hiring →</button></div><div class="portal-hr-pipeline-bars">${stageCounts.filter(x=>x.count||['Received','Interview','Offer Management','Hired'].includes(x.stage)).map(x=>`<div class="portal-hr-pipeline-row"><span>${esc(x.stage)}</span><div><i style="width:${Math.round(x.count/max*100)}%"></i></div><b>${x.count}</b></div>`).join('')}</div></section>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>People operations shortcuts</h2><p class="portal-muted">Prioritise employee records and lifecycle actions.</p></div></div><div class="portal-hr-shortcut-list"><button type="button" data-view="organization-management"><span>Employee Directory</span><small>View employment records</small><b>→</b></button><button type="button" data-view="employee-create"><span>Add Employee</span><small>Start employee onboarding</small><b>→</b></button><button type="button" data-view="employee-onboarding"><span>Onboarding Approvals</span><small>Track MD hiring decisions</small><b>→</b></button><button type="button" data-view="employee-documents"><span>People Documents &amp; Letters</span><small>Review requests and issue employee documents</small><b>→</b></button><button type="button" data-view="my-time"><span>My Time</span><small>Review your own leave and holidays</small><b>→</b></button></div></section></div>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Recently received candidates</h2><p class="portal-muted">Review the newest applications and continue screening.</p></div><button class="portal-button" type="button" data-view="career-applicant-history">Open applicant history →</button></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application</th><th>Candidate</th><th>Job profile</th><th>Received</th><th>Stage</th></tr></thead><tbody>${candidates.slice(0,6).map(c=>`<tr><td><strong>${esc(c.application_number||'—')}</strong></td><td>${esc(c.full_name||'Candidate')}</td><td>${esc(c.job_title||'—')}</td><td>${esc(fmt(c.submitted_at))}</td><td><span class="portal-hr-status">${esc(c.stage)}</span></td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">No applications received yet. Create and publish a vacancy to start recruitment.</td></tr>'}</tbody></table></div></section></div>`;
  }

  async function renderOverview(content) {
    const body = await api('/api/portal?action=dashboard');
    const m = body.metrics || {};

    if (role === 'customer') {
      const firstName = String((user && user.full_name) || 'there').trim().split(/\s+/)[0];
      const recent = body.recent || [];
      content.innerHTML = takeFlash() + `
        <section class="portal-hero portal-home-hero">
          <div class="portal-hero-copy">
            <h2>Welcome, ${esc(firstName)}.</h2>
            <p>Your applications, documents and conversations with our team—together in one place.</p>
            <div class="portal-home-trust"><span><b aria-hidden="true">✓</b> Secure account</span><span><b aria-hidden="true">✓</b> Application updates</span><span><b aria-hidden="true">✓</b> Advisor support</span></div>
          </div>
        </section>` + metrics([
          ['Total applications', m.applications, 'all'], ['Active', m.active, 'active'], ['Closed', m.closed, 'closed'],
          ['Open requests', m.openQueries, 'requests'], ['Documents to upload', m.documentsPending, 'documents']
        ]) + `
        <section class="portal-panel portal-recent-panel">
          <div class="portal-panel-head"><div><h2>Your recent applications</h2><p class="portal-muted">A quick look at your latest enquiries and their progress.</p></div>
            <button class="portal-link" type="button" data-go="applications">All applications <span aria-hidden="true">→</span></button>
          </div>
          ${recent.length ? `<div class="portal-recent">${recent.map(application => `
            <article class="portal-recent-row">
              <div class="portal-recent-main"><strong>${esc(application.product_name || (application.application_type === 'insurance' ? 'Insurance enquiry' : 'Loan enquiry'))}</strong><small class="portal-reference-inline">${esc(application.reference_number)}${copyControl(application.reference_number)}</small></div>
              <span class="portal-recent-type">${esc(application.application_type === 'insurance' ? 'Insurance' : 'Loan')}</span>
              <span class="status-pill">${esc(application.status)}</span>
              <small class="portal-recent-date"><span>Submitted</span>${esc(fmt(application.submitted_at))}</small>
              <button class="portal-button portal-button-quiet portal-recent-open" type="button" data-open-app="${application.id}">View details <span aria-hidden="true">→</span></button>
            </article>`).join('')}</div>` : `<div class="portal-empty-state"><p>You have not started an application yet. When you do, you can follow its progress here.</p><button class="portal-button primary" type="button" data-go="new-application">Start your first application</button></div>`}
        </section>` + (!user.photo ? `<section class="portal-panel portal-prompt"><div><h2>Complete your profile</h2><p>Add a profile photo so your account feels familiar when you connect with your advisor.</p></div><button class="portal-button" type="button" data-go="profile">Update profile</button></section>` : '');

      $$('[data-go]', content).forEach(button => {
        button.onclick = () => navigate(button.dataset.go);
      });
      $$('[data-app]', content).forEach(button => {
        button.onclick = event => { event.preventDefault(); applicationDetail(Number(button.dataset.app)); };
      });
      $$('[data-open-app]', content).forEach(button => { button.onclick = () => applicationDetail(Number(button.dataset.openApp)); });
      $$('[data-metric]', content).forEach(button => { button.onclick = () => { const target = button.dataset.metric; if (target === 'requests') return navigate('support'); requestedAppFilter = target; navigate('applications'); }; });
      return;
    }

    if (role === 'employee') {
      const leadBody = await api('/api/portal?action=applications');
      const leads = leadBody.applications || [];
      const approved = leads.filter(a => a.status === 'Approved').length;
      const disbursed = leads.filter(a => a.status === 'Disbursed').length;
      const documentsOwed = leads.filter(a => ['Documents Required','Awaiting Customer'].includes(a.status)).length;
      const followups = leads.filter(a => !['Disbursed','Rejected','Withdrawn','Closed'].includes(a.status)).slice(0,4);
      const cards = [['Leads submitted', leads.length, 'all'], ['Approved', approved, 'approved'], ['Disbursed', disbursed, 'disbursed'], ['Documents owed', documentsOwed, 'documents']];
      const filterCopy = {
        all: ['All assigned leads', 'Showing every lead assigned to you.'],
        approved: ['Approved leads', 'Leads the lender has approved.'],
        disbursed: ['Disbursed leads', 'Leads where funds have been released.'],
        documents: ['Documents owed', 'Leads waiting on customer documents.']
      };
      if (!['', 'all', 'approved', 'disbursed', 'documents'].includes(dashboardLeadState.filter)) dashboardLeadState.filter = '';
      const pageSize = 6;
      content.innerHTML = takeFlash() + `<div class="portal-partner-dashboard">
        <section class="portal-partner-welcome"><div><p class="portal-eyebrow">EMPLOYEE WORKSPACE</p><h2>Good ${new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'}, ${esc(String(user.full_name||'').split(/\s+/)[0]||'there')}</h2><p>Manage your leads, track applications and stay on top of follow-ups.</p></div><div class="portal-partner-actions"><button class="portal-button primary" type="button" data-go="applications">View leads</button></div></section>
        <section class="portal-partner-metrics" aria-label="Lead status filters">${cards.map(([label,value,filter],i)=>`<button class="portal-partner-metric metric-${i}" type="button" data-lead-filter="${filter}" aria-pressed="false" aria-controls="portalLeadMetricResults" aria-label="Show ${label.toLowerCase()}"><span>${label}</span><strong>${Number(value)||0}</strong><small>${i===0?'All assigned leads':i===1?'Approved applications':i===2?'Successfully disbursed':'Waiting for documents'}</small><span class="portal-metric-open-hint">View matching leads <span aria-hidden="true">→</span></span></button>`).join('')}</section>
        <section class="portal-partner-followups portal-partner-leads" id="portalLeadMetricPanel">
          <div class="portal-partner-section-head"><div><h2 id="portalLeadMetricTitle">All assigned leads</h2><p id="portalLeadMetricSubtitle">Showing every lead assigned to you.</p></div><div class="portal-lead-metric-tools"><span class="portal-lead-metric-count" id="portalLeadMetricCount">0 leads</span><button class="portal-lead-filter-clear" id="portalLeadMetricClear" type="button">Clear filter</button></div></div>
          <div class="portal-lead-metric-controls"><label class="portal-lead-metric-search" for="portalLeadMetricSearch"><span aria-hidden="true">⌕</span><input id="portalLeadMetricSearch" class="portal-input" type="search" autocomplete="off" placeholder="Search name, reference or mobile number" value="${esc(dashboardLeadState.search)}"></label></div>
          <div class="portal-table-wrap"><table class="portal-table portal-lead-metric-table"><thead><tr><th>Reference</th><th>Lead</th><th>Product</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody id="portalLeadMetricResults" aria-live="polite"></tbody></table></div>
          <div class="portal-lead-metric-pagination" id="portalLeadMetricPagination"></div>
        </section>
        <section class="portal-partner-followups"><div class="portal-partner-section-head"><div><h2>Follow-ups</h2><p>Leads that may need your attention.</p></div><button class="portal-link" type="button" data-go="applications">View all →</button></div>
        ${followups.length?`<div class="portal-followup-grid">${followups.map(a=>`<article class="portal-followup-card"><div class="portal-followup-top"><span class="portal-lead-avatar">${esc(String(a.customer_name||'L').split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())}</span><span class="status-pill">${esc(a.status)}</span></div><h3>${esc(a.customer_name||'Lead')}</h3><p>${esc(a.reference_number||'')} · ${esc(a.product_name||'Loan enquiry')}</p><p class="portal-followup-note">${['Documents Required','Awaiting Customer'].includes(a.status)?'Documents are needed to move this lead forward.':'Review the latest progress and take the next step.'}</p><div class="portal-followup-bottom"><strong>${esc(a.requested_amount?money(a.requested_amount):'')}</strong><button class="portal-button portal-button-quiet" type="button" data-open-app="${Number(a.id)}">Open lead →</button></div></article>`).join('')}</div>`:`<div class="portal-empty-state"><p>No pending follow-ups right now. New assigned leads will appear here.</p></div>`}</section>
      </div>`;

      const rowsHost = $('#portalLeadMetricResults', content);
      const pagination = $('#portalLeadMetricPagination', content);
      const searchInput = $('#portalLeadMetricSearch', content);
      const titleHost = $('#portalLeadMetricTitle', content);
      const subtitleHost = $('#portalLeadMetricSubtitle', content);
      const countLabel = $('#portalLeadMetricCount', content);
      const clearButton = $('#portalLeadMetricClear', content);

      const matchingLeads = () => {
        const filter = dashboardLeadState.filter;
        const term = dashboardLeadState.search.trim().toLowerCase();
        return leads.filter(application => {
          if (filter === 'approved' && application.status !== 'Approved') return false;
          if (filter === 'disbursed' && application.status !== 'Disbursed') return false;
          if (filter === 'documents' && !['Documents Required','Awaiting Customer'].includes(application.status)) return false;
          if (!term) return true;
          return `${application.reference_number || ''} ${application.customer_name || ''} ${application.phone || ''} ${application.product_name || ''}`.toLowerCase().includes(term);
        });
      };

      const syncMetrics = () => {
        $$('[data-lead-filter]', content).forEach(button => {
          const active = button.dataset.leadFilter === dashboardLeadState.filter;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      };

      const persistState = () => {
        try {
          history.replaceState({ portalView: 'overview', portalDashboardFilter: dashboardLeadState.filter, portalDashboardSearch: dashboardLeadState.search, portalDashboardPage: dashboardLeadState.page }, '', '#overview');
        } catch (_) { /* history may be unavailable */ }
      };

      const drawLeads = () => {
        const filter = dashboardLeadState.filter;
        const copy = filterCopy[filter] || filterCopy.all;
        if (titleHost) titleHost.textContent = copy[0];
        if (subtitleHost) subtitleHost.textContent = copy[1];
        if (clearButton) clearButton.hidden = !filter && !dashboardLeadState.search;
        const matches = matchingLeads();
        const pages = Math.max(1, Math.ceil(matches.length / pageSize));
        if (dashboardLeadState.page > pages) dashboardLeadState.page = pages;
        if (dashboardLeadState.page < 1) dashboardLeadState.page = 1;
        const start = (dashboardLeadState.page - 1) * pageSize;
        const visible = matches.slice(start, start + pageSize);
        if (countLabel) countLabel.textContent = `${matches.length} lead${matches.length === 1 ? '' : 's'}`;
        rowsHost.innerHTML = visible.length ? visible.map(application => `
          <tr>
            <td><span class="portal-reference-inline"><a class="portal-reference-link" href="#application-${Number(application.id)}" data-app="${Number(application.id)}">${esc(application.reference_number || ('#' + application.id))}</a>${copyControl(application.reference_number || String(application.id))}</span></td>
            <td>${esc(application.customer_name || '—')}<small class="portal-cell-sub">${esc(application.phone || '')}</small></td>
            <td>${esc(application.product_name || (application.application_type === 'insurance' ? 'Insurance' : 'Loan'))}</td>
            <td><span class="status-pill" aria-label="Application status: ${esc(application.status)}">${esc(application.status)}</span></td>
            <td>${esc(fmt(application.submitted_at))}</td>
            <td><button class="portal-button portal-button-quiet portal-view-details" type="button" data-app="${Number(application.id)}">View details <span aria-hidden="true">→</span></button></td>
          </tr>`).join('') : `<tr><td colspan="6" class="portal-empty"><p>${filter === 'documents' ? 'No leads are waiting on customer documents.' : filter === 'approved' ? 'No approved leads yet.' : filter === 'disbursed' ? 'No disbursed leads yet.' : dashboardLeadState.search ? 'No leads match your search.' : 'No leads are assigned to you yet.'}</p></td></tr>`;
        pagination.innerHTML = pages > 1 ? `<span class="portal-lead-metric-page-copy">Page ${dashboardLeadState.page} of ${pages}</span><div class="portal-lead-metric-page-buttons"><button class="portal-button portal-button-quiet" type="button" data-lead-page="prev" ${dashboardLeadState.page <= 1 ? 'disabled' : ''}>Previous</button>${Array.from({length: pages}, (_, index) => index + 1).map(page => `<button class="portal-lead-metric-page" type="button" data-lead-page="${page}" ${page === dashboardLeadState.page ? 'aria-current="page"' : ''}>${page}</button>`).join('')}<button class="portal-button portal-button-quiet" type="button" data-lead-page="next" ${dashboardLeadState.page >= pages ? 'disabled' : ''}>Next</button></div>` : '';
        $$('[data-app]', rowsHost).forEach(button => {
          button.onclick = event => {
            event.preventDefault();
            applicationDetail(Number(button.dataset.app), false, false, 'overview');
          };
        });
        $$('[data-lead-page]', pagination).forEach(button => {
          button.onclick = () => {
            const target = button.dataset.leadPage;
            if (target === 'prev') dashboardLeadState.page -= 1;
            else if (target === 'next') dashboardLeadState.page += 1;
            else dashboardLeadState.page = Number(target) || 1;
            persistState();
            drawLeads();
          };
        });
        syncMetrics();
      };

      $$('[data-go]', content).forEach(button=>button.onclick=()=>navigate(button.dataset.go));
      $$('[data-lead-filter]', content).forEach(button => button.onclick = () => {
        dashboardLeadState.filter = button.dataset.leadFilter || 'all';
        dashboardLeadState.page = 1;
        persistState();
        drawLeads();
        const panel = $('#portalLeadMetricPanel', content);
        if (panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      if (searchInput) searchInput.oninput = () => {
        dashboardLeadState.search = searchInput.value;
        dashboardLeadState.page = 1;
        persistState();
        drawLeads();
      };
      if (clearButton) clearButton.onclick = () => {
        dashboardLeadState.filter = '';
        dashboardLeadState.search = '';
        dashboardLeadState.page = 1;
        if (searchInput) searchInput.value = '';
        persistState();
        drawLeads();
      };
      $$('[data-open-app]', content).forEach(button=>button.onclick=()=>applicationDetail(Number(button.dataset.openApp), false, false, 'overview'));
      drawLeads();
      return;
    }
    const cards = [['Applications (30 days)', m.total], ['Active', m.active], ['Approved', m.approved], ['Rejected', m.rejected], ['Documents required', m.documents]];
    content.innerHTML = takeFlash() + metrics(cards);
    if (role === 'admin' || user?.designation==='Managing Director') renderAdminDashboard(content, body, 'overview');
    // Application status analytics is intentionally a separate navigation page.
  }

  async function renderPerformanceDashboard(content, filters = {}) {
    const body = await api('/api/portal?action=applications');
    const applications = body.applications || [];
    const statusOptions = ['Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Disbursed','Rejected','Withdrawn','Closed'];
    const selectedStatus = filters.status || '';
    const from = filters.from || '';
    const to = filters.to || '';
    const filtered = applications.filter(app => {
      const date = String(app.submitted_at || '').slice(0,10);
      return (!selectedStatus || app.status === selectedStatus) && (!from || date >= from) && (!to || date <= to);
    });
    const activeStatuses = new Set(['Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank']);
    const activeCount = filtered.filter(app => activeStatuses.has(app.status)).length;
    const section = `<section id="portalPerformancePanel" class="portal-panel portal-performance-panel"><div class="portal-panel-head"><div><h2>${role==='admin'?'Application status overview':'My application status'}</h2><p class="portal-muted">Filter applications by status and submission date.</p></div></div>
      <form id="performanceFilter" class="portal-toolbar portal-performance-filter"><label>Status<select class="portal-select" name="status"><option value="">All statuses</option>${statusOptions.map(status=>`<option value="${esc(status)}" ${selectedStatus===status?'selected':''}>${esc(status)}</option>`).join('')}</select></label><label>Submitted from<input class="portal-input" name="from" type="date" value="${esc(from)}"></label><label>Submitted to<input class="portal-input" name="to" type="date" value="${esc(to)}"></label><button class="portal-button primary" type="submit">Apply filters</button><button class="portal-button" type="button" id="performanceReset">Reset</button></form>
      <div class="portal-performance-summary"><div><span>Applications matching filters</span><strong>${filtered.length}</strong></div><div><span>Active applications</span><strong>${activeCount}</strong></div></div>
      <div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application number</th><th>${role==='admin'?'Lead':'Lead / product'}</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${filtered.map(app=>`<tr><td><strong>${esc(app.reference_number||'—')}</strong></td><td>${esc(app.customer_name||app.product_name||'—')}</td><td><span class="status-pill">${esc(app.status)}</span></td><td>${esc(fmt(app.submitted_at))}</td><td><button class="portal-button portal-button-quiet" type="button" data-performance-app="${Number(app.id)}">View details →</button></td></tr>`).join('') || '<tr><td colspan="5" class="portal-empty">No applications match these filters.</td></tr>'}</tbody></table></div></section>`;
    const existing = $('#portalPerformancePanel', content);
    if (existing) existing.outerHTML = section; else content.insertAdjacentHTML('beforeend', section);
    const form = $('#performanceFilter', content);
    form.onsubmit = async event => { event.preventDefault(); const values=formData(form); try { await renderPerformanceDashboard(content, values); } catch(error) { alert(error.message); } };
    $('#performanceReset', content).onclick = async () => { try { await renderPerformanceDashboard(content, {}); } catch(error) { alert(error.message); } };
    $$('[data-performance-app]', content).forEach(button=>button.onclick=()=>applicationDetail(Number(button.dataset.performanceApp)));
  }

  /* ---------- Applications ---------- */
  async function renderApplications(content) {
    const body = await api('/api/portal?action=applications');
    const applications = body.applications || [];
    const isCustomer = role === 'customer';
    const heading = isCustomer ? 'Your applications' : role === 'employee' ? 'Leads' : 'All applications';
    const counts = {
      all: applications.length,
      loan: applications.filter(application => application.application_type === 'loan').length,
      insurance: applications.filter(application => application.application_type === 'insurance').length
    };
    let activeTab = 'all';
    let searchedApplications=null, searchSerial=0, searchTimer=null;
    const initialLeadTerm = role === 'employee' ? (pendingLeadSearchTerm || leadSearchTerm) : '';
    if (role === 'employee') { leadSearchTerm = initialLeadTerm; pendingLeadSearchTerm = ''; }
    const metricFilter = requestedAppFilter || (role === 'employee' ? leadMetricFilter : '');
    requestedAppFilter = '';

    content.innerHTML = takeFlash() + `
      <section class="portal-panel">
        <div class="portal-panel-head">
          <div>
            <h2>${heading}</h2>
            <p class="portal-muted">${isCustomer ? 'Loans and insurance in one place' : 'Every category, ready to review'}</p>
          </div>
          <div class="portal-panel-actions"><button class="portal-button primary" type="button" data-go="new-application">${role === 'employee' ? '＋ Add a lead' : '＋ Submit application'}</button></div>
        </div>
        ${isCustomer ? `
          <div class="portal-app-tabs" role="tablist" aria-label="Application category">
            <button type="button" class="is-active" data-app-tab="all" role="tab" aria-selected="true">All <span>${counts.all}</span></button>
            <button type="button" data-app-tab="loan" role="tab" aria-selected="false">Loans <span>${counts.loan}</span></button>
            <button type="button" data-app-tab="insurance" role="tab" aria-selected="false">Insurance <span>${counts.insurance}</span></button>
          </div>` : ''}
        ${role === 'employee' ? `<div class="portal-lead-search-section"><label for="leadQuickSearch"><strong>Search leads</strong><span>Type a name, mobile number, PAN, Aadhaar or application reference</span></label><div class="portal-lead-search-control"><span aria-hidden="true">⌕</span><input class="portal-input" id="leadQuickSearch" type="search" autocomplete="off" placeholder="Start typing to find a lead…" aria-controls="leadQuickSuggestions" aria-expanded="false" value="${esc(leadSearchTerm)}"><button type="button" class="portal-button portal-lead-search-clear" id="clearLeadSearch" aria-label="Clear lead search">×</button></div><div class="portal-lead-search-suggestions" id="leadQuickSuggestions" role="listbox" aria-label="Matching leads" hidden></div><p class="portal-field-help" id="leadQuickSearchHint">Enter at least 2 characters to see matching applications.</p></div>` : ''}
        <div class="portal-toolbar">
          ${role === 'employee' ? '<span class="portal-filter-caption">Refine applications</span>' : '<input class="portal-input" id="appSearch" placeholder="Search lead name, ID or product" aria-label="Search applications">'}
          <select class="portal-select portal-filter-compact" id="statusFilter" aria-label="All active statuses"><option value="">Status: Any</option><option value="__active__">Status: Active</option>
            ${['Submitted', 'Assigned', 'Under Review', 'In Progress', 'Documents Required', 'Awaiting Customer', 'Verification', 'On Hold', 'Processing', 'Forwarded to Lender', 'With Bank', 'Approved', 'Disbursed', 'Rejected', 'Withdrawn', 'Closed'].map(status => `<option>${status}</option>`).join('')}
          </select>
          <select class="portal-select portal-filter-compact" id="categoryFilter" aria-label="Application category"><option value="">Category: Any</option><option value="loan">Loans</option><option value="insurance">Insurance</option></select>
          <label class="portal-date-filter">From <input class="portal-input" id="appDateFrom" type="date" aria-label="Submitted from"></label><label class="portal-date-filter">To <input class="portal-input" id="appDateTo" type="date" aria-label="Submitted to"></label>
        </div>
        ${role === 'employee' && metricFilter && metricFilter !== 'all' ? `<div class="portal-lead-filter-context"><div><strong>${metricFilter === 'approved' ? 'Approved leads' : metricFilter === 'disbursed' ? 'Disbursed leads' : metricFilter === 'documents' ? 'Documents owed' : 'Matching leads'}</strong><span>Showing only leads matching this dashboard filter</span></div><button type="button" class="portal-lead-filter-clear" id="clearLeadMetricFilter">Clear filter</button></div>` : ''}
        <div class="portal-table-wrap">
          <table class="portal-table ${role === 'employee' ? 'portal-lead-match-table' : ''}">
            <thead><tr><th>Reference</th><th>Category</th><th>${isCustomer ? 'Product' : role === 'employee' ? 'Lead' : 'Customer'}</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead>
            <tbody id="appsBody"></tbody>
          </table>
        </div>
      </section>`;

    const draw = () => {
      const search = ($('#appSearch')?.value || '').toLowerCase();
      const status = $('#statusFilter').value;
      const category = $('#categoryFilter')?.value || '';
      const dateFrom = $('#appDateFrom')?.value || ''; const dateTo = $('#appDateTo')?.value || '';
      const sourceApplications=searchedApplications||applications;
      const rows = sourceApplications.filter(application =>
        (metricFilter === 'approved' ? application.status === 'Approved' :
          metricFilter === 'disbursed' ? application.status === 'Disbursed' :
          metricFilter === 'documents' ? ['Documents Required','Awaiting Customer'].includes(application.status) :
          metricFilter === 'review' ? ['Submitted','Assigned','Under Review','Verification'].includes(application.status) : true) &&
        (activeTab === 'all' || application.application_type === activeTab) &&
        (!category || application.application_type === category) &&
        (!dateFrom || String(application.submitted_at||'').slice(0,10) >= dateFrom) && (!dateTo || String(application.submitted_at||'').slice(0,10) <= dateTo) &&
        (!search || searchedApplications || `${application.reference_number} ${application.product_name || ''} ${application.customer_name || ''} ${application.phone||''}`.toLowerCase().includes(search)) &&
        (!status || (status === '__active__' ? !['Approved','Disbursed','Rejected','Withdrawn','Closed'].includes(application.status) : application.status === status))
      );

      $('#appsBody').innerHTML = rows.length ? rows.map(application => `
        <tr>
          <td><span class="portal-reference-inline"><a class="portal-reference-link" href="#application-${Number(application.id)}" data-app="${Number(application.id)}">${esc(application.reference_number || ('#' + application.id))}</a>${copyControl(application.reference_number || String(application.id))}</span></td>
          <td>${esc(application.application_type === 'insurance' ? 'Insurance' : 'Loan')}</td>
          <td>${esc(isCustomer ? (application.product_name || '—') : (application.customer_name||'—'))}</td>
          <td><span class="status-pill" aria-label="Application status: ${esc(application.status)}">${esc(application.status)}</span></td>
          <td>${esc(fmt(application.submitted_at))}</td>
          <td><button class="portal-button portal-button-quiet portal-view-details" type="button" data-app="${application.id}">View details <span aria-hidden="true">→</span></button></td>
        </tr>`).join('')
        : `<tr><td colspan="6" class="portal-empty"><p>${status === '__active__' ? 'No active applications.' : (isCustomer ? 'No applications in this category yet.' : 'No applications found.')}</p></td></tr>`;

      $$('[data-go]', content).forEach(button => {
        button.onclick = () => navigate(button.dataset.go);
      });
      $$('[data-app]', $('#appsBody')).forEach(button => {
        button.onclick = event => { event.preventDefault(); applicationDetail(Number(button.dataset.app)); };
      });
    };

    $$('[data-app-tab]', content).forEach(button => {
      button.onclick = () => {
        activeTab = button.dataset.appTab;
        $$('[data-app-tab]', content).forEach(tab => {
          const selected = tab === button;
          tab.classList.toggle('is-active', selected);
          tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        });
        draw();
      };
    });

    const leadInput = $('#leadQuickSearch', content);
    const leadSuggestions = $('#leadQuickSuggestions', content);
    const leadHint = $('#leadQuickSearchHint', content);
    const clearLead = $('#clearLeadSearch', content);
    let leadRequestSerial = 0, leadDebounce;
    const runLeadSearch = async (term, showDropdown = true) => {
      const serial = ++leadRequestSerial;
      if (term.length < 2) { searchedApplications = null; leadSuggestions.hidden = true; leadSuggestions.innerHTML = ''; leadInput?.setAttribute('aria-expanded','false'); draw(); return; }
      leadSuggestions.hidden = !showDropdown;
      leadSuggestions.innerHTML = '<div class="portal-lead-search-loading">Searching matching applications…</div>';
      leadInput?.setAttribute('aria-expanded', showDropdown ? 'true' : 'false');
      try {
        const found = await api('/api/portal?action=search-application-records&term=' + encodeURIComponent(term));
        if (serial !== leadRequestSerial) return;
        const matches = found.applications || [];
        searchedApplications = matches;
        draw();
        if (!showDropdown) return;
        const top = matches.slice(0,5);
        leadSuggestions.innerHTML = matches.length ? `${top.map(app => `<button type="button" class="portal-lead-suggestion" role="option" data-lead-open="${Number(app.id)}"><span class="portal-lead-suggestion-main"><strong>${esc(app.customer_name || 'Applicant')}</strong><small>${esc(app.reference_number || 'Application #' + app.id)} · ${esc(app.product_name || 'Application')}</small></span><span class="portal-lead-suggestion-status">${esc(app.status || '—')}</span><span aria-hidden="true">→</span></button>`).join('')}${matches.length > 1 ? `<div class="portal-lead-suggestion-footer"><span>${matches.length} matching applications · all matches are shown in the Leads table</span></div>` : ''}` : '<div class="portal-lead-search-empty">No matching leads found. Try another name or identifier.</div>';
        $$('[data-lead-open]', leadSuggestions).forEach(button => button.onclick = () => { leadSearchTerm = term; leadSearchReturnView = 'applications'; leadSuggestions.hidden = true; applicationDetail(Number(button.dataset.leadOpen), true, false, 'applications'); });
        leadHint.textContent = matches.length ? `${matches.length} matching application${matches.length === 1 ? '' : 's'} found.` : 'No matches found. Check the spelling or identifier.';
      } catch (error) {
        if (serial === leadRequestSerial) { leadSuggestions.innerHTML = `<div class="portal-lead-search-empty">${esc(error.message || 'Search is temporarily unavailable.')}</div>`; }
      }
    };
    if (leadInput) {
      leadInput.addEventListener('input', () => { leadSearchTerm = leadInput.value; clearTimeout(leadDebounce); const term = leadInput.value.trim(); if (term.length < 2) { leadRequestSerial++; searchedApplications = null; leadSuggestions.hidden = true; leadSuggestions.innerHTML = ''; leadInput.setAttribute('aria-expanded','false'); leadHint.textContent = 'Enter at least 2 characters to see matching applications.'; draw(); return; } leadDebounce = setTimeout(() => runLeadSearch(term, true), 250); });
      leadInput.addEventListener('keydown', event => { if (event.key === 'Escape') { leadSuggestions.hidden = true; leadInput.setAttribute('aria-expanded','false'); } });
      if (initialLeadTerm.length >= 2) { leadInput.value = initialLeadTerm; runLeadSearch(initialLeadTerm, false); }
    }
    clearLead?.addEventListener('click', () => { leadInput.value = ''; leadSearchTerm = ''; searchedApplications = null; leadRequestSerial++; leadSuggestions.hidden = true; leadSuggestions.innerHTML = ''; leadInput.focus(); leadHint.textContent = 'Enter at least 2 characters to see matching applications.'; draw(); });

    const appSearchInput=$('#appSearch');
    if(appSearchInput)appSearchInput.addEventListener('input',()=>{
      if(role==='customer'){draw();return;}
      clearTimeout(searchTimer);const term=appSearchInput.value.trim(),serial=++searchSerial;
      if(term.length<2){searchedApplications=null;draw();return;}
      searchTimer=setTimeout(async()=>{try{const found=await api('/api/portal?action=search-application-records&scope=assigned&term='+encodeURIComponent(term));if(serial!==searchSerial)return;searchedApplications=found.applications||[];draw();}catch(error){searchedApplications=[];draw();const table=$('#appsBody');if(table)table.insertAdjacentHTML('beforebegin',`<p class="form-error" role="alert">${esc(error.message||'Application search failed.')}</p>`);}},250);
    });
    $('#statusFilter').addEventListener('input',draw);
    $('#clearLeadMetricFilter')?.addEventListener('click', () => {
      leadMetricFilter = '';
      requestedAppFilter = '';
      navigate('applications');
    });
    $('#categoryFilter')?.addEventListener('change',draw); $('#appDateFrom')?.addEventListener('change',draw); $('#appDateTo')?.addEventListener('change',draw);
    if (requestedAppFilter === 'closed') $('#statusFilter').value = 'Closed'; else if (requestedAppFilter === 'active') $('#statusFilter').value = '__active__';
    draw();
  }

  async function openCustomerApplicationModal(applicationId, returnView=null) {
    const existing = $('#customerApplicationDetailModal');
    if (existing) existing.remove();
    const backdrop = document.createElement('div');
    backdrop.className = 'portal-modal-backdrop portal-customer-application-backdrop';
    backdrop.id = 'customerApplicationDetailModal';
    backdrop.innerHTML = `<section class="portal-modal portal-customer-application-modal" role="dialog" aria-modal="true" aria-labelledby="customerApplicationDetailTitle"><div class="portal-modal-heading"><div><p class="portal-eyebrow">${role==='employee'?'Lead record':'Customer application'}</p><h2 id="customerApplicationDetailTitle">Application details</h2><p class="portal-customer-search-copy">Loading application details…</p></div><div class="portal-modal-heading-actions"><button class="portal-button portal-application-detail-back" type="button" id="applicationDetailBack">← Back</button><button class="portal-modal-close" type="button" aria-label="Close application details">×</button></div></div><div class="portal-customer-application-body" aria-live="polite"></div></section>`;
    document.body.appendChild(backdrop);
    document.body.classList.add('portal-modal-open');
    const close = () => {
      backdrop.remove();
      if (!$('#customerApplicationDetailModal')) document.body.classList.remove('portal-modal-open');
    };
    $('.portal-modal-close', backdrop).onclick = close;
    const backDetail=$('#applicationDetailBack',backdrop);if(backDetail)backDetail.onclick=()=>{close();if(returnView)navigate(returnView);};
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
    const onKey = event => { if (event.key === 'Escape' && $('#customerApplicationDetailModal') === backdrop) { close(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
    try {
      const body = await api('/api/portal?action=application&id=' + Number(applicationId) + '&staffSearch=1');
      const app = body.application || {};
      let payload = app.payload_json || {};
      if (typeof payload === 'string') { try { payload = JSON.parse(payload || '{}'); } catch (_) { payload = { submittedInformation: payload }; } }
      $('#customerApplicationDetailTitle', backdrop).textContent = app.reference_number || 'Application details';
      $('.portal-modal-heading .portal-customer-search-copy', backdrop).textContent = (app.product_name || (app.application_type === 'insurance' ? 'Insurance application' : 'Loan application')) + ' · ' + (app.status || 'Status unavailable');
      $('.portal-customer-application-body', backdrop).innerHTML = `
        <section class="portal-panel"><div class="portal-panel-head"><h3>Applicant information</h3><span class="status-pill">${esc(app.status || 'Unknown')}</span></div><dl class="portal-detail-grid">
          <div class="portal-detail-field"><dt>Application number</dt><dd>${esc(app.reference_number || '—')}</dd></div>
          <div class="portal-detail-field"><dt>${role==='employee'?'Lead name':'Applicant name'}</dt><dd>${esc(app.customer_name || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Mobile number</dt><dd>${esc(app.phone || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Email address</dt><dd>${esc(app.email || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Application type</dt><dd>${esc(humanLabel(app.application_type || '—'))}</dd></div>
          <div class="portal-detail-field"><dt>Product</dt><dd>${esc(app.product_name || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Submitted on</dt><dd>${esc(fmt(app.submitted_at))}</dd></div>
          <div class="portal-detail-field"><dt>Last updated</dt><dd>${esc(fmt(app.updated_at))}</dd></div>
          <div class="portal-detail-field"><dt>Priority</dt><dd>${esc(app.priority || '—')}</dd></div>
        </dl></section>
        ${panel('Submitted application information', payloadSections(payload))}
        ${panel('Documents', `<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Document</th><th>Status</th><th>Uploaded</th></tr></thead><tbody>${[...(body.documents || []).map(d=>({...d, displayName:d.document_name||'Requested document'})),...(body.applicationDocuments||[]).map(d=>({...d, displayName:d.document_name||d.category||'Application document', status:'Uploaded'}))].map(d=>`<tr><td>${esc(d.displayName)}</td><td>${esc(d.status||'—')}</td><td>${esc(fmt(d.uploaded_at))}</td></tr>`).join('') || '<tr><td colspan="3" class="portal-empty">No documents recorded for this application.</td></tr>'}</tbody></table></div>`)}
        ${panel('Activity history', `<ol class="portal-customer-application-history">${(body.history||[]).map(item=>`<li><strong>${esc(humanLabel(item.event_type||'Update'))}</strong><span>${esc(fmt(item.created_at))}</span>${item.old_value||item.new_value?`<p>${esc(item.old_value||'')}${item.old_value&&item.new_value?' → ':''}${esc(item.new_value||'')}</p>`:''}${item.note?`<p>${esc(item.note)}</p>`:''}</li>`).join('') || '<li class="portal-customer-search-copy">No activity history is recorded.</li>'}</ol>`)}
        <div class="portal-modal-actions"><button class="portal-button primary" type="button" id="closeCustomerApplicationDetails">Close</button></div>`;
      $('#closeCustomerApplicationDetails', backdrop).onclick = close;
    } catch (err) {
      $('.portal-customer-application-body', backdrop).innerHTML = `<p class="form-error" role="alert">${esc(err.message || 'Unable to load application details.')}</p><div class="portal-modal-actions"><button class="portal-button" type="button" id="closeCustomerApplicationDetails">Close</button></div>`;
      $('#closeCustomerApplicationDetails', backdrop).onclick = close;
    }
  }

  /* ---------- Staff customer/application search ---------- */
  async function renderSearchApplications(content) {
    const initialTerm = pendingLeadSearchTerm || leadSearchTerm || '';
    pendingLeadSearchTerm = '';
    content.innerHTML = takeFlash() + panel(role === 'employee' ? 'Search leads' : 'Search applications', `
      <p class="portal-customer-search-copy">Search by application reference or ID, lead name, PAN, Aadhaar, or mobile number. Sensitive identifiers are searched on the server and are not shown in the results.</p>
      <div class="portal-customer-search"><label for="customerSearchInput">${role==='employee'?'Lead or application identifier':'Application or customer identifier'}</label><input class="portal-input" id="customerSearchInput" type="search" autocomplete="off" placeholder="Lead name, reference, application ID, PAN, Aadhaar or mobile" value="${esc(initialTerm)}" aria-controls="customerSearchResults" aria-expanded="false"><p class="portal-field-help">Enter at least 2 characters. Select a matching application to open its details.</p><div id="customerSearchResults" class="portal-customer-search-results" role="region" aria-live="polite" hidden></div><p id="customerSearchError" class="form-error" role="alert"></p></div>`);
    const input=$('#customerSearchInput',content),results=$('#customerSearchResults',content),error=$('#customerSearchError',content);let requestSerial=0,delay;
    input.addEventListener('input',()=>{clearTimeout(delay);const term=input.value.trim(),serial=++requestSerial;error.textContent='';if(term.length<2){results.hidden=true;results.innerHTML='';input.setAttribute('aria-expanded','false');return;}results.hidden=false;results.innerHTML='<p class="portal-customer-search-copy">Searching applications…</p>';input.setAttribute('aria-expanded','true');delay=setTimeout(async()=>{try{const body=await api('/api/portal?action=search-application-records&term='+encodeURIComponent(term));if(serial!==requestSerial)return;const apps=body.applications||[];results.innerHTML=apps.length?`<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application reference</th><th>${role==='employee'?'Lead':'Customer'}</th><th>Mobile</th><th>Product</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${apps.map(app=>`<tr><td><span class="portal-reference-inline"><strong class="portal-reference-number">${esc(app.reference_number||'#'+app.id)}</strong>${copyControl(app.reference_number||String(app.id))}</span><small class="portal-cell-sub">ID ${Number(app.id)}</small></td><td>${esc(app.customer_name||'—')}</td><td>${esc(app.phone||'—')}</td><td>${esc(app.product_name||'—')}</td><td><span class="status-pill">${esc(app.status||'—')}</span></td><td>${esc(fmt(app.submitted_at))}</td><td><button type="button" class="portal-button portal-button-quiet" data-search-application="${Number(app.id)}">View details <span aria-hidden="true">→</span></button></td></tr>`).join('')}</tbody></table></div><p class="portal-customer-search-copy">Showing up to ${apps.length} matching application${apps.length===1?'':'s'}.</p>`:'<p class="portal-customer-search-copy">No applications matched that identifier. Check the value and try again.</p>';$$('[data-search-application]',results).forEach(button=>button.onclick=()=>{ leadSearchTerm=input.value.trim(); applicationDetail(Number(button.dataset.searchApplication), role !== 'customer', false, 'search-applications'); });}catch(err){if(serial===requestSerial){results.innerHTML='';results.hidden=true;error.textContent=err.message||'Application search failed.';}}},250);});
    if (initialTerm.length >= 2) { input.dispatchEvent(new Event('input', { bubbles: true })); }
  }

  /* ---------- Submit a full application ---------- */
  const APP_LOAN_TYPES = [
    'Personal Loan','Business Loan','Home Loan','Loan Against Property','Vehicle Loan',
    'Gold Loan','Education Loan','Agriculture Loan','Industrial / MSME Loan'
  ];
  const APP_SELECTS = {
    loanType:APP_LOAN_TYPES,
    gender:['Male','Female','Other'], residenceType:['Owned','Rented','Parental','Company Provided'],
    employmentType:['Salaried','Self-Employed','Self-Employed Professional'],
    companyType:['Private Ltd','Public Ltd','Government/PSU','Partnership','Proprietorship'],
    salaryMode:['Bank Transfer','Cheque','Cash'], loanPurpose:['Medical','Wedding','Travel','Debt Consolidation','Home Renovation','Other'],
    entityType:['Proprietorship','Partnership','LLP','Private Limited'], natureOfBusiness:['Manufacturing','Trading','Services'],
    businessPremiseType:['Owned','Rented'], propertyStatus:['Ready to Move','Under Construction','Resale','Plot + Construction'],
    propertyType:['Apartment/Flat','Independent House/Villa','Residential Plot'], coApplicantRelation:['Father','Mother','Spouse','Guardian'],
    collateralType:['Residential','Commercial','Industrial','Non-Agricultural Plot'], ownershipStatus:['Solely Owned','Jointly Owned'],
    occupancyStatus:['Self-Occupied','Rented Out','Vacant'], existingMortgage:['Clear Title / Free','Already Mortgaged'],
    vehicleCategory:['New','Used'], vehicleType:['Private Car','Two-Wheeler','Commercial Vehicle'],
    goldPurity:['18K','22K','24K'], valuationMode:['Branch Visit','Doorstep Valuation'],
    studyDestination:['India','Abroad'], courseType:['Undergraduate','Postgraduate','Diploma','Doctorate'],
    admissionStatus:['Confirmed','Applied'], collateralOffered:['None','Residential Property','Fixed Deposit'],
    agricultureLoanPurpose:['Crop finance','Farm equipment','Tractor','Dairy / poultry','Irrigation','Land development','Other'],
    landOwnership:['Owned','Leased','Shared'], farmingType:['Crop cultivation','Horticulture','Dairy','Poultry','Mixed farming'],
    industrialEntityType:['Proprietorship','Partnership','LLP','Private Limited','Public Limited'],
    industrialPurpose:['Working capital','Plant & machinery','Expansion','Infrastructure','Purchase of raw materials','Other']
  };
  const APP_LOAN_FIELDS = {
    'Personal Loan':[
      ['employmentType','Employment type','select',1],['employerName','Employer name','text',1],['companyType','Company type','select',1],['workEmail','Work email','email',0],['netMonthlySalary','Net monthly salary (₹)','number',1],['totalExperienceYears','Total work experience (years)','number',1],['salaryMode','Salary payment mode','select',1],['loanPurpose','Loan purpose','select',1]
    ],
    'Business Loan':[
      ['businessName','Business name','text',1],['entityType','Business constitution','select',1],['natureOfBusiness','Nature of business','select',1],['businessVintageYears','Business vintage (years)','number',1],['gstNumber','GSTIN (optional)','text',0,{pattern:'[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]',maxlength:15}],['udyamNumber','Udyam registration number (optional)','text',0],['annualTurnover','Annual turnover (₹)','number',1],['netAnnualProfit','Net annual profit (₹)','number',1],['businessPremiseType','Business premises','select',1],['businessPincode','Business PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}]
    ],
    'Home Loan':[
      ['employmentType','Employment type','select',1],['netIncome','Net monthly salary / annual ITR profit (₹)','number',1],['propertyStatus','Property status','select',1],['propertyType','Property type','select',1],['propertyCity','Property city','text',1],['propertyPincode','Property PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}],['estimatedPropertyValue','Estimated property value (₹)','number',1],['builderName','Builder name (optional)','text',0],['hasCoApplicant','Add a co-applicant','checkbox',0]
    ],
    'Loan Against Property':[
      ['employmentType','Employment type','select',1],['netIncome','Net monthly income / annual ITR profit (₹)','number',1],['collateralType','Property type','select',1],['ownershipStatus','Ownership status','select',1],['occupancyStatus','Property occupancy','select',1],['propertyAddress','Property address','textarea',1],['propertyPincode','Property PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}],['estimatedMarketValue','Estimated market value (₹)','number',1],['existingMortgage','Existing mortgage status','select',1]
    ],
    'Vehicle Loan':[
      ['employmentType','Employment type','select',1],['netIncome','Net monthly income (₹)','number',1],['vehicleCategory','Vehicle condition','select',1],['vehicleType','Vehicle type','select',1],['vehicleMakeModel','Vehicle make and model','text',1],['onRoadPrice','On-road price (₹)','number',1],['dealerName','Dealer name','text',1],['downPayment','Planned down payment (₹)','number',1]
    ],
    'Gold Loan':[
      ['ornamentType','Gold item type','text',1],['goldWeightGrams','Approximate gold weight (grams)','number',1,{min:1}],['goldPurity','Gold purity','select',1],['valuationMode','Preferred valuation','select',1]
    ],
    'Education Loan':[
      ['studentQualification','Current qualification','text',1],['studyDestination','Study destination','select',1],['countryName','Country (if studying abroad)','text',0],['courseType','Course level','select',1],['courseName','Course name','text',1],['universityName','University / institution','text',1],['admissionStatus','Admission status','select',1],['totalCourseFee','Total course fee (₹)','number',1],['coApplicantName','Co-applicant full name','text',1],['coApplicantRelation','Co-applicant relationship','select',1],['coApplicantPan','Co-applicant PAN','text',1,{pattern:'[A-Z]{5}[0-9]{4}[A-Z]{1}',maxlength:10}],['coApplicantMobile','Co-applicant mobile','tel',1,{pattern:'[6-9][0-9]{9}',maxlength:10,inputmode:'numeric'}],['coApplicantIncome','Co-applicant annual income (₹)','number',1],['collateralOffered','Collateral offered','select',1]
    ],
    'Agriculture Loan':[
      ['agricultureLoanPurpose','Loan purpose','select',1],['farmingType','Farming activity','select',1],['landOwnership','Land ownership','select',1],['landAreaAcres','Land area (acres)','number',1],['cropOrActivity','Main crop / agricultural activity','text',1],['seasonOrCycle','Crop season / production cycle','text',0],['equipmentDetails','Equipment details (if applicable)','text',0],['annualAgricultureIncome','Annual agricultural income (₹)','number',1]
    ],
    'Industrial / MSME Loan':[
      ['businessName','Business / enterprise name','text',1],['industrialEntityType','Business constitution','select',1],['natureOfBusiness','Nature of business','select',1],['businessVintageYears','Business vintage (years)','number',1],['gstNumber','GSTIN (optional)','text',0,{pattern:'[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]',maxlength:15}],['udyamNumber','Udyam registration number (optional)','text',0],['industrialPurpose','Loan purpose','select',1],['annualTurnover','Annual turnover (₹)','number',1],['netAnnualProfit','Net annual profit (₹)','number',1],['businessPremiseType','Business premises','select',1],['businessPincode','Business PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}]
    ]
  };
  const INDIA_LGD_API='https://lgd-json-api.vercel.app/api';
  let indiaStatesPromise=null;
  async function fetchDirectory(url){const response=await fetch(url,{headers:{Accept:'application/json'}});if(!response.ok)throw new Error('Address directory is temporarily unavailable.');const body=await response.json();if(Array.isArray(body))return body;for(const key of ['data','results','states','districts','subdistricts','items'])if(Array.isArray(body?.[key]))return body[key];return [];}
  function directoryName(item){return String(item?.name||item?.name_en||item?.stateName||item?.districtName||item?.subdistrictName||item?.label||'').trim();}
  function directoryCode(item){return String(item?.code??item?.stateCode??item?.districtCode??item?.id??item?.lgdCode??'');}
  function setOptions(select,items,placeholder,selected=''){const current=String(selected||select.value||'');select.innerHTML=`<option value="">${esc(placeholder)}</option>`+items.map(item=>{const name=typeof item==='string'?item:directoryName(item),value=typeof item==='string'?item:name;return `<option value="${esc(value)}" data-code="${esc(typeof item==='string'?'':directoryCode(item))}">${esc(name)}</option>`;}).join('');if(current&&Array.from(select.options).some(o=>o.value.toLowerCase()===current.toLowerCase()))select.value=Array.from(select.options).find(o=>o.value.toLowerCase()===current.toLowerCase()).value;}
  function initIndianAddressControls(form){
    if(!form)return;
    const groups=[['','state','city','pincode'],['permanent','permanentState','permanentCity','permanentPincode'],['business','businessState','businessCity','businessPincode'],['property','propertyState','propertyCity','propertyPincode'],['profile','state','city','postalCode']];
    groups.forEach(([prefix,stateName,cityName,pinName])=>{
      let state=form.elements[stateName],city=form.elements[cityName],pin=form.elements[pinName];if(!pin)return;if(pin?.dataset.addressEnhanced==='1')return;if(pin)pin.dataset.addressEnhanced='1';
      const pinWrap=pin?.closest('label');
      if(pin&&pin.tagName!=='SELECT'){const select=document.createElement('select');select.className='portal-select';select.name=pin.name;select.id=pin.id;select.required=pin.required;select.setAttribute('aria-label',pin.getAttribute('aria-label')||pin.name);const old=pin.value;select.innerHTML='<option value="">Select PIN code</option>';if(old)select.add(new Option(old,old,true,true));select.add(new Option('Not listed — enter manually','__manual__'));pin.replaceWith(select);pin=select;}
      if(state&&state.tagName!=='SELECT'){const select=document.createElement('select');select.className='portal-select';select.name=state.name;select.id=state.id;select.required=state.required;const old=state.value;select.innerHTML='<option value="">Select state / UT</option>';if(old)select.add(new Option(old,old,true,true));state.replaceWith(select);state=select;}
      if(!state&&pin){const label=pinWrap;const wrap=document.createElement('label');wrap.className='portal-app-field';wrap.innerHTML=`<span>State / UT <i>*</i></span><select class="portal-select" name="${esc(stateName)}" required><option value="">Select state / UT</option></select>`;if(label)label.insertAdjacentElement('beforebegin',wrap);state=wrap.querySelector('select');}
      if(!city&&pin){const label=pinWrap;const wrap=document.createElement('label');wrap.className='portal-app-field';wrap.innerHTML=`<span>Village / town <i>*</i></span><input class="portal-input" name="${esc(cityName)}" required maxlength="120">`;if(label)label.insertAdjacentElement('beforebegin',wrap);city=wrap.querySelector('input');}
      if(!pin)return;
      const anchor=state?.closest('label')||city?.closest('label')||pinWrap;
      const districtName=prefix?prefix+'District':'district',mandalName=prefix?prefix+'Mandal':'mandal';
      let district=form.elements[districtName],mandal=form.elements[mandalName];
      if(!district){const wrap=document.createElement('label');wrap.className='portal-app-field';wrap.innerHTML=`<span>District <i>*</i></span><select class="portal-select" name="${districtName}" required><option value="">Select district</option></select>`;anchor?.insertAdjacentElement('afterend',wrap);district=wrap.querySelector('select');}
      if(!mandal){const wrap=document.createElement('label');wrap.className='portal-app-field';wrap.innerHTML=`<span>Mandal / taluk <i>*</i></span><select class="portal-select" name="${mandalName}" required><option value="">Select mandal / taluk</option></select>`;district.closest('label').insertAdjacentElement('afterend',wrap);mandal=wrap.querySelector('select');}
      const originalState=state?.value||'',originalDistrict=district.value||'',originalMandal=mandal.value||'',originalPin=pin.value||'',originalCity=city?.value||'';
      const grid=pin.closest('.portal-form-grid');if(grid){const house=form.elements[prefix==='profile'?'addressLine1':(prefix?prefix+'Address':'currentAddress')],street=form.elements[prefix==='profile'?'addressLine2':(prefix?prefix+'Street':'currentStreet')];[house,street,state,district,mandal,city,pin].filter(field=>field?.closest('.portal-form-grid')===grid).forEach(field=>grid.appendChild(field.closest('label')));if(!prefix&&form.elements.residenceType?.closest('.portal-form-grid')===grid)grid.appendChild(form.elements.residenceType.closest('label'));}
      const setPinManual=()=>{if(pin.value!=='__manual__')return;const input=document.createElement('input');input.className='portal-input';input.name=pin.name;input.id=pin.id;input.required=pin.required;input.maxLength=6;input.inputMode='numeric';input.pattern='[1-9][0-9]{5}';input.dataset.addressEnhanced='1';input.placeholder='Enter 6-digit PIN code';pin.replaceWith(input);pin=input;input.addEventListener('input',()=>input.value=input.value.replace(/\D/g,'').slice(0,6));};
      pin.addEventListener('change',setPinManual);
      (async()=>{try{
        if(!indiaStatesPromise)indiaStatesPromise=fetchDirectory(INDIA_LGD_API+'/states?limit=100');const states=await indiaStatesPromise;if(!state)return;setOptions(state,states,'Select state / UT',originalState);
        const makeManual=(select,label)=>{if(!select||select.value!=='__manual__')return select;const input=document.createElement('input');input.className='portal-input';input.name=select.name;input.id=select.id;input.required=select.required;input.placeholder='Enter '+label;select.replaceWith(input);return input;};
        state.addEventListener('change',()=>{if(state.value==='__manual__')state=makeManual(state,'state / UT');});district.addEventListener('change',()=>{if(district.value==='__manual__')district=makeManual(district,'district');});mandal.addEventListener('change',()=>{if(mandal.value==='__manual__')mandal=makeManual(mandal,'mandal / taluk');});
        const loadDistricts=async()=>{const stateOpt=state.options?.[state.selectedIndex],code=stateOpt?.dataset.code;if(!state.value)return setOptions(district,[],'Select state first');const districts=await fetchDirectory(INDIA_LGD_API+'/districts?stateCode='+encodeURIComponent(code||state.value)+'&limit=500');setOptions(district,districts,'Select district',originalDistrict);};
        const loadMandals=async()=>{const districtOpt=district.options[district.selectedIndex],code=districtOpt?.dataset.code;if(!district.value)return setOptions(mandal,[],'Select district first');const list=await fetchDirectory(INDIA_LGD_API+'/subdistricts?districtCode='+encodeURIComponent(code||district.value)+'&limit=1000');setOptions(mandal,list,'Select mandal / taluk',originalMandal);};
        state.addEventListener('change',async()=>{setOptions(district,[],'Loading districts…');setOptions(mandal,[],'Select district first');try{await loadDistricts();}catch(error){district.innerHTML='<option value="">Select district</option><option value="__manual__">Not listed — enter district manually</option>';}});
        district.addEventListener('change',async()=>{setOptions(mandal,[],'Loading mandals…');try{await loadMandals();}catch(error){mandal.innerHTML='<option value="">Select mandal / taluk</option><option value="__manual__">Not listed — enter mandal manually</option>';}});
        mandal.addEventListener('change',async()=>{if(city&&mandal.value)city.value=mandal.value;setOptions(pin,[],'Loading PIN codes…');try{const data=await fetch('https://api.postalpincode.in/postoffice/'+encodeURIComponent(mandal.value));const json=await data.json();const offices=json?.[0]?.PostOffice||[];const pins=[...new Set(offices.map(o=>String(o.Pincode||'')).filter(v=>/^\d{6}$/.test(v)))].map(v=>({name:v,code:v}));setOptions(pin,pins,'Select PIN code',originalPin);if(pins.length===1)pin.value=pins[0].name;}catch(error){pin.innerHTML='<option value="">PIN lookup unavailable</option>';pin.add(new Option('Not listed — enter manually','__manual__'));}});
        if(originalState){await loadDistricts();if(originalDistrict){district.value=originalDistrict;await loadMandals();if(originalMandal)mandal.value=originalMandal;}}
        if(originalCity&&city)city.value=originalCity;if(originalPin&&!Array.from(pin.options).some(o=>o.value===originalPin))pin.add(new Option(originalPin,originalPin,true,true));
      }catch(error){/* External directory unavailable: convert selectors to manual inputs so the form remains usable. */
        const fallback=(field,label,pattern,maxLength)=>{if(!field||field.tagName!=='SELECT')return field;const input=document.createElement('input');input.className='portal-input';input.name=field.name;input.id=field.id;input.required=field.required;input.placeholder='Enter '+label;if(pattern)input.pattern=pattern;if(maxLength)input.maxLength=maxLength;field.replaceWith(input);return input;};
        state=fallback(state,'state / UT');district=fallback(district,'district');mandal=fallback(mandal,'mandal / taluk');pin=fallback(pin,'PIN code','[1-9][0-9]{5}',6);
      }})();
    });
  }

  function appField([name,label,type='text',required=0,extra={}]) {
    const req=!!required, id='app_'+name, options=APP_SELECTS[name]||[];
    const attrs = `${req?'required':''} ${extra.min!==undefined?`min="${extra.min}"`:''} ${extra.max!==undefined?`max="${extra.max}"`:''} ${extra.pattern?`pattern="${extra.pattern}"`:''} ${extra.maxlength?`maxlength="${extra.maxlength}"`:''} ${extra.inputmode?`inputmode="${extra.inputmode}"`:''} ${extra.placeholder?`placeholder="${esc(extra.placeholder)}"`:''}`;
    let control='';
    if(type==='select') control=`<select class="portal-select" id="${id}" name="${name}" ${req?'required':''}><option value="">Select an option</option>${options.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`;
    else if(type==='checkbox') control=`<span class="portal-check-control"><input id="${id}" name="${name}" type="checkbox" value="true"><span>Yes</span></span>`;
    else if(type==='textarea') control=`<textarea class="portal-textarea" id="${id}" name="${name}" rows="2" ${attrs}></textarea>`;
    else control=`<input class="portal-input" id="${id}" name="${name}" type="${type}" ${attrs} ${type==='number'?'step="any"':''}>`;
    return `<label class="portal-app-field" data-app-field="${name}"><span>${esc(label)}${req?' <i>*</i>':''}</span>${control}</label>`;
  }
  function appFieldGroup(fields){return `<div class="portal-form-grid">${fields.map(field=>appField(field)).join('')}</div>`;}
  async function renderNewApplication(content, isInsurance) {
    let type = isInsurance ? 'insurance' : 'loan';
    content.innerHTML = takeFlash() + panel(role === 'employee' ? 'Add a lead' : 'Submit new application', `
      <p class="portal-form-note"><span class="portal-form-note-icon" aria-hidden="true">ⓘ</span><span>Provide the applicant's details and the information relevant to the selected product. Your application will be saved securely in your portal.</span></p>
      <div class="portal-type-toggle" role="radiogroup" aria-label="Application type">
        <button type="button" class="portal-type-card ${type === 'loan' ? 'is-active' : ''}" data-type="loan" role="radio" aria-checked="${type === 'loan'}"><strong>Loan</strong><span>Personal, home, business, vehicle, agriculture and more</span></button>
        <button type="button" class="portal-type-card ${type === 'insurance' ? 'is-active' : ''}" data-type="insurance" role="radio" aria-checked="${type === 'insurance'}"><strong>Insurance</strong><span>Life, health, term, motor and business cover</span></button>
      </div><div id="applicationFormWrap"></div>`);

    let selectedCustomerId=null;
    const drawForm = async () => {
      selectedCustomerId=null;
      const insurance=type==='insurance', products=insurance?INSURANCE_PRODUCTS:APP_LOAN_TYPES;
      const staffCustomerFields=role!=='customer'&&insurance?`<div class="portal-customer-picker"><label for="applicationCustomerName">${role==='employee'?'Find existing lead (optional)':'Find existing customer (optional)'}<input class="portal-input" name="customerName" id="applicationCustomerName" maxlength="120" placeholder="Start typing a name, mobile number or email" autocomplete="off" aria-autocomplete="list" aria-controls="applicationCustomerSuggestions"></label><div class="portal-customer-suggestions" id="applicationCustomerSuggestions" role="listbox" aria-label="${role==='employee'?'Existing leads':'Existing customers'}" hidden></div><p class="portal-field-help">${role==='employee'?'Optional: select an existing lead to reuse saved contact details, or enter a new lead.':'Optional: select a customer to reuse saved contact details, or continue with a new customer.'}</p></div>`:'';
      const leadSourceField=role!=='customer'?`<div class="portal-form-grid"><label>Lead source<select class="portal-select" name="leadSource"><option>Employee</option><option>Website</option><option>Google</option><option>Referral</option><option>Campaign</option><option>Partner</option><option>Walk-in</option><option>Other</option></select></label><label>Source / campaign details (optional)<input class="portal-input" name="leadSourceDetail" maxlength="160" placeholder="Campaign, partner or referral name"></label></div>`:'';
      $('#applicationFormWrap').innerHTML = insurance ? `
        <form class="portal-form" id="newApplication">
          ${staffCustomerFields}
          ${leadSourceField}
          ${role!=='customer'?'<div class="portal-customer-contact-fields"><label>Mobile number<input class="portal-input" name="customerPhone" required inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit mobile"></label><label>Email (optional)<input class="portal-input" name="customerEmail" type="email"></label></div>':''}
          <label>Type of insurance<select class="portal-select" name="product" required><option value="">Select an option</option>${products.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>
          <label>Cover amount (₹)<input class="portal-input" name="amount" type="number" min="0"></label>
          <label>City / district<input class="portal-input" name="city" required maxlength="120"></label>
          <label>Additional information<textarea class="portal-textarea" name="notes" rows="3" maxlength="2000"></textarea></label>
          <p id="applicationError" class="form-error portal-application-error" role="alert" aria-live="assertive"></p><button class="portal-button primary" type="submit">Submit insurance application</button>
        </form>` : `
        <form class="portal-form portal-full-application" id="newApplication" novalidate>
          ${staffCustomerFields}
          ${leadSourceField}
          <section class="portal-application-step"><div class="portal-step-heading"><span>01</span><div><h3>Loan selection &amp; applicant details</h3><p>Tell us who is applying and how much funding is required.</p></div></div>
            ${appFieldGroup([['loanType','Loan type','select',1],['loanAmount','Required loan amount (₹)','number',1,{min:10000}],['fullName','Full name as per PAN','text',1,{pattern:'[A-Za-z\\s.]+',maxlength:120}],['panNumber','PAN number','text',1,{pattern:'[A-Z]{5}[0-9]{4}[A-Z]{1}',maxlength:10,placeholder:'ABCDE1234F'}],['aadhaarNumber','Aadhaar number','text',1,{pattern:'[2-9]{1}[0-9]{11}',maxlength:12,inputmode:'numeric',placeholder:'12-digit Aadhaar number'}],['dob','Date of birth','date',1],['gender','Gender','select',1],['mobile','Mobile number','tel',1,{pattern:'[6-9][0-9]{9}',maxlength:10,inputmode:'numeric'}],['email','Email address','email',1]])}
            <p class="portal-field-help">PAN and Aadhaar are collected for application KYC. Aadhaar should be shared only for this application and will be encrypted before storage.</p>
          </section>
          <section class="portal-application-step"><div class="portal-step-heading"><span>02</span><div><h3>Address details</h3><p>Provide your current residence and permanent address, if different.</p></div></div>
            ${appFieldGroup([['currentAddress','Flat / house number','text',1,{maxlength:180}],['currentStreet','Street / locality','text',1,{maxlength:180}],['pincode','PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}],['city','Village / town','text',1,{maxlength:120}],['state','State / UT','select',1],['residenceType','Residence type','select',1]])}
            <label class="portal-app-checkbox"><input type="checkbox" id="sameAsCurrentAddress" name="sameAsCurrentAddress" checked> Permanent address is the same as current address</label>
            <div id="permanentAddressFields" hidden>${appFieldGroup([['permanentAddress','Flat / house number','text',1,{maxlength:180}],['permanentStreet','Street / locality','text',1,{maxlength:180}],['permanentPincode','Permanent PIN code','text',1,{pattern:'[1-9][0-9]{5}',maxlength:6,inputmode:'numeric'}],['permanentCity','Village / town','text',1],['permanentState','State / UT','select',1]])}</div>
          </section>
          <section class="portal-application-step"><div class="portal-step-heading"><span>03</span><div><h3>Loan-specific &amp; financial details</h3><p>Only the fields relevant to your selected loan type are shown.</p></div></div>
            <div id="dynamicLoanFields"></div>
            ${appFieldGroup([['existingEmi','Total existing monthly EMIs (₹)','number',0,{min:0}]])}
          </section>
          <section class="portal-application-step"><div class="portal-step-heading"><span>04</span><div><h3>Declaration &amp; submission</h3><p>Review the information and provide your consent to proceed.</p></div></div>
            <label class="portal-app-checkbox" for="applicationConsent"><input type="checkbox" name="consent" id="applicationConsent" required><span class="portal-consent-copy">I confirm that the information provided is accurate and authorise Sobhakrita Fintech Solutions Private Limited and its authorised representatives to use it for processing this application, contacting me, and conducting KYC and credit bureau verification where applicable. I have read the <a href="/privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="/terms-conditions.html" target="_blank" rel="noopener">Terms &amp; Conditions</a>.</span></label>
            <p class="portal-field-help">Submitting this application does not guarantee approval. The lender makes the final credit decision. Loan tenure and terms are determined during assessment.</p>
            <p id="applicationError" class="form-error portal-application-error" role="alert" aria-live="assertive"></p><button class="portal-button primary" type="submit">Submit application</button>
          </section>
        </form>`;

      const form=$('#newApplication');
      initIndianAddressControls(form);
      if(role!=='customer'&&(form.elements.customerName||form.elements.fullName)){
        let nameInput=insurance?form.elements.customerName:form.elements.fullName;
        let picker=form.querySelector('.portal-customer-picker');
        if(!insurance&&nameInput){picker=document.createElement('div');picker.className='portal-customer-picker portal-customer-picker-inline';picker.innerHTML=`<div class="portal-customer-suggestions" id="applicationCustomerSuggestions" role="listbox" aria-label="${role==='employee'?'Existing leads':'Existing customers'}" hidden></div><p class="portal-field-help">Start typing a name to find an existing ${role==='employee'?'lead':'customer'} (optional). You can also enter a new applicant.</p>`;nameInput.closest('label')?.insertAdjacentElement('afterend',picker);}
        const suggestionBox=$('#applicationCustomerSuggestions',form);let searchTimer=null;
        const clearSelectedPrefill=(preserve)=>{
          if(!selectedCustomerId)return;
          selectedCustomerId=null;form.querySelector('.portal-customer-selected-note')?.remove();
          ['panNumber','aadhaarNumber','dob','gender','mobile','email','currentAddress','currentStreet','pincode','city','state','district','mandal','residenceType','permanentAddress','permanentStreet','permanentPincode','permanentCity','permanentState','permanentDistrict','permanentMandal'].forEach(key=>{if(key!==preserve&&form.elements[key])form.elements[key].value='';});
          if(!insurance&&form.elements.sameAsCurrentAddress){form.elements.sameAsCurrentAddress.checked=true;form.elements.sameAsCurrentAddress.dispatchEvent(new Event('change',{bubbles:true}));}
        };
        nameInput.addEventListener('input',()=>{
          clearSelectedPrefill(insurance?'customerName':'fullName');
          selectedCustomerId=null;
          clearTimeout(searchTimer);const term=nameInput.value.trim();
          if(term.length<2){suggestionBox.hidden=true;suggestionBox.innerHTML='';return;}
          searchTimer=setTimeout(async()=>{try{
            const found=await api('/api/portal?action=search-customers&term='+encodeURIComponent(term));
            if(nameInput.value.trim()!==term)return;
            suggestionBox.innerHTML=(found.customers||[]).map(customer=>`<button type="button" class="portal-customer-suggestion" role="option" data-customer-id="${Number(customer.id)}"><strong>${esc(customer.full_name)}</strong><span>${esc(customer.phone||'')}${customer.email?' · '+esc(customer.email):''}</span></button>`).join('')||`<p class="portal-customer-no-suggestions">No matching ${role==='employee'?'lead':'customer'} found. You can continue with a new ${role==='employee'?'lead':'customer'}.</p>`;
            suggestionBox.hidden=false;
            $$('.portal-customer-suggestion',suggestionBox).forEach(button=>button.addEventListener('click',async()=>{
              const customerId=Number(button.dataset.customerId);button.disabled=true;
              try{
                const profile=await api('/api/portal?action=customer-profile&customerId='+customerId), customer=profile.customer||{}, applicant=profile.applicant||{};
                selectedCustomerId=Number(customer.id);nameInput.value=customer.full_name||'';
                if(insurance){if(form.elements.customerPhone)form.elements.customerPhone.value=customer.phone||'';if(form.elements.customerEmail)form.elements.customerEmail.value=customer.email||'';}
                if(!insurance){
                  const prefill=['fullName','panNumber','aadhaarNumber','dob','gender','mobile','email','currentAddress','currentStreet','pincode','city','state','district','mandal','residenceType','permanentAddress','permanentStreet','permanentPincode','permanentCity','permanentState','permanentDistrict','permanentMandal'];
                  prefill.forEach(key=>{if(form.elements[key]&&applicant[key]!==undefined&&applicant[key]!==null){const field=form.elements[key],value=String(applicant[key]);if(field.tagName==='SELECT'&&value&&!Array.from(field.options).some(option=>option.value.toLowerCase()===value.toLowerCase()))field.add(new Option(value,value));field.value=value;}});
                  if(form.elements.fullName&&!applicant.fullName)form.elements.fullName.value=customer.full_name||'';
                  if(form.elements.mobile&&!applicant.mobile)form.elements.mobile.value=customer.phone||'';
                  if(form.elements.email&&!applicant.email)form.elements.email.value=customer.email||'';
                  if(form.elements.sameAsCurrentAddress){form.elements.sameAsCurrentAddress.checked=applicant.sameAsCurrentAddress!==false;form.elements.sameAsCurrentAddress.dispatchEvent(new Event('change',{bubbles:true}));}
                }
                suggestionBox.hidden=true;suggestionBox.innerHTML='';
                const notice=document.createElement('p');notice.className='portal-customer-selected-note';notice.textContent=(role==='employee'?'Existing lead selected. Basic lead details have been filled in; loan-specific details remain blank.':'Existing customer selected. Basic customer details have been filled in; loan-specific details remain blank.');
                const prior=form.querySelector('.portal-customer-selected-note');if(prior)prior.remove();picker?.appendChild(notice);
              }catch(error){selectedCustomerId=null;const msg=document.createElement('p');msg.className='portal-customer-no-suggestions';msg.textContent=(error.message||'Could not load customer details. Please try again.')+(error.requestId?' (Request ID: '+error.requestId+')':'');suggestionBox.replaceChildren(msg);suggestionBox.hidden=false;}
            }));
          }catch(_){suggestionBox.hidden=true;suggestionBox.innerHTML='';}},220);
        });
        form.addEventListener('click',event=>{if(!event.target.closest('.portal-customer-picker'))suggestionBox.hidden=true;});
      }
      if(!insurance){
        const loanSelect=form.elements.loanType;
        const renderLoanFields=()=>{
          const loan=loanSelect.value, target=$('#dynamicLoanFields');
          let fields=APP_LOAN_FIELDS[loan]||[];
          if(loan==='Home Loan') fields=[...fields,['coApplicantName','Co-applicant full name','text',1],['coApplicantRelation','Co-applicant relationship','select',1],['coApplicantPan','Co-applicant PAN','text',1,{pattern:'[A-Z]{5}[0-9]{4}[A-Z]{1}',maxlength:10}],['coApplicantIncome','Co-applicant income (₹)','number',1]];
          target.innerHTML=fields.length?appFieldGroup(fields):'<p class="portal-field-help">Select a loan type to see the information needed for that product.</p>';
          if(loan==='Education Loan'){
            const dest=form.elements.studyDestination, country=form.querySelector('[data-app-field="countryName"]');
            const updateCountry=()=>{if(country){const visible=dest.value==='Abroad';country.hidden=!visible;const input=country.querySelector('input');if(input)input.required=visible;}};
            dest?.addEventListener('change',updateCountry);updateCountry();
          }
          if(loan==='Home Loan'){
            const checkbox=form.elements.hasCoApplicant, dependent=['coApplicantName','coApplicantRelation','coApplicantPan','coApplicantIncome'];
            const updateCo=()=>dependent.forEach(name=>{const wrap=form.querySelector(`[data-app-field="${name}"]`);if(wrap){wrap.hidden=!checkbox.checked;const input=wrap.querySelector('input,select');if(input)input.required=checkbox.checked;}});
            checkbox?.addEventListener('change',updateCo);updateCo();
          }
        };
        loanSelect.addEventListener('change',()=>{renderLoanFields();initIndianAddressControls(form);});renderLoanFields();initIndianAddressControls(form);
        const updatePermanentAddress=()=>{
          const same=form.elements.sameAsCurrentAddress.checked,wrap=$('#permanentAddressFields');wrap.hidden=same;
          wrap.querySelectorAll('input,textarea,select').forEach(input=>{input.required=!same;});
        };
        form.elements.sameAsCurrentAddress.addEventListener('change',updatePermanentAddress);updatePermanentAddress();
        const normalizeSensitiveInput=event=>{
          const input=event.target,name=input.name;
          if(['panNumber','coApplicantPan','gstNumber'].includes(name))input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,name==='gstNumber'?15:10);
          if(['aadhaarNumber','mobile','pincode','permanentPincode','coApplicantMobile','businessPincode','propertyPincode'].includes(name))input.value=input.value.replace(/\D/g,'').slice(0,name.toLowerCase().includes('pincode')?6:12);
        };
        form.addEventListener('input',normalizeSensitiveInput);
        const updateDobValidity=()=>{
          const value=form.elements.dob.value;if(!value){form.elements.dob.setCustomValidity('');return;}const dob=new Date(value+'T00:00:00'),now=new Date();let age=now.getFullYear()-dob.getFullYear();const m=now.getMonth()-dob.getMonth();if(m<0||(m===0&&now.getDate()<dob.getDate()))age--;
          form.elements.dob.setCustomValidity(loanSelect.value==='Education Loan'?'':(age<21?'Applicant must be at least 21 years old.':''));
        };
        form.elements.dob.addEventListener('change',updateDobValidity);loanSelect.addEventListener('change',updateDobValidity);
      }
      form.onsubmit=async event=>{
        event.preventDefault();const error=$('#applicationError');error.textContent='';
        form.querySelectorAll('.portal-inline-validation-error').forEach(node=>node.remove());
        form.querySelectorAll('[aria-invalid="true"]').forEach(node=>node.removeAttribute('aria-invalid'));
        const renderFieldError=(field,message)=>{if(!field)return;field.setAttribute('aria-invalid','true');const host=field.closest('label')||field.parentElement;let p=host?.querySelector(':scope > .portal-inline-validation-error');if(!p){p=document.createElement('p');p.className='form-error portal-inline-validation-error';p.setAttribute('role','alert');host?.appendChild(p);}p.textContent=message;};
        if(!insurance&&form.elements.dob)updateDobValidity();
        const valid=form.checkValidity();
        if(!valid){const invalidFields=Array.from(form.querySelectorAll('input,select,textarea')).filter(field=>!field.checkValidity());invalidFields.forEach(field=>renderFieldError(field,field.validationMessage||'Please check this field.'));const firstInvalid=invalidFields[0];if(firstInvalid){firstInvalid.scrollIntoView({block:'center',behavior:'smooth'});}return;}
        if(!insurance){
          const loan=form.elements.loanType.value, dob=new Date(form.elements.dob.value+'T00:00:00');let age=new Date().getFullYear()-dob.getFullYear();const mm=new Date().getMonth()-dob.getMonth();if(mm<0||(mm===0&&new Date().getDate()<dob.getDate()))age--;
          if(loan!=='Education Loan'&&age<21){const dobField=form.elements.dob;const message='Applicant must be at least 21 years old.';dobField.setCustomValidity(message);renderFieldError(dobField,message);dobField.scrollIntoView({block:'center',behavior:'smooth'});dobField.setCustomValidity('');return;}
          if(loan==='Education Loan'&&!form.elements.coApplicantName.value.trim()){error.textContent='Enter the co-applicant details for an education loan.';return;}
        }
        const btn=form.querySelector('[type="submit"]');btn.disabled=true;btn.textContent='Submitting…';
        try{
          let request;
          if(insurance){request={action:'create-application',applicationType:'insurance',product:form.elements.product.value,amount:form.elements.amount.value,city:form.elements.city.value,notes:form.elements.notes.value,customerId:selectedCustomerId||undefined,customerName:form.elements.customerName?.value,customerPhone:form.elements.customerPhone?.value,customerEmail:form.elements.customerEmail?.value,leadSource:form.elements.leadSource?.value,leadSourceDetail:form.elements.leadSourceDetail?.value};}
          else{
            const value=name=>form.elements[name]?.value??'';
            const applicant={fullName:value('fullName').trim(),panNumber:value('panNumber').toUpperCase(),aadhaarNumber:value('aadhaarNumber'),dob:value('dob'),gender:value('gender'),mobile:value('mobile'),email:value('email').trim(),currentAddress:[value('currentAddress'),value('currentStreet'),value('city'),value('district'),value('mandal'),value('state')].filter(Boolean).join(', '),currentHouseNumber:value('currentAddress').trim(),currentStreet:value('currentStreet').trim(),district:value('district'),mandal:value('mandal'),pincode:value('pincode'),city:value('city').trim(),state:value('state').trim(),residenceType:value('residenceType'),sameAsCurrentAddress:form.elements.sameAsCurrentAddress.checked,permanentAddress:form.elements.sameAsCurrentAddress.checked?[value('currentAddress'),value('currentStreet'),value('city'),value('district'),value('mandal'),value('state')].filter(Boolean).join(', '):[value('permanentAddress'),value('permanentStreet'),value('permanentCity'),value('permanentDistrict'),value('permanentMandal'),value('permanentState')].filter(Boolean).join(', '),permanentHouseNumber:form.elements.sameAsCurrentAddress.checked?value('currentAddress'):value('permanentAddress'),permanentStreet:form.elements.sameAsCurrentAddress.checked?value('currentStreet'):value('permanentStreet'),permanentDistrict:form.elements.sameAsCurrentAddress.checked?value('district'):value('permanentDistrict'),permanentMandal:form.elements.sameAsCurrentAddress.checked?value('mandal'):value('permanentMandal'),permanentPincode:form.elements.sameAsCurrentAddress.checked?value('pincode'):value('permanentPincode'),permanentCity:form.elements.sameAsCurrentAddress.checked?value('city'):value('permanentCity'),permanentState:form.elements.sameAsCurrentAddress.checked?value('state'):value('permanentState'),existingEmi:value('existingEmi')||'0',consent:form.elements.consent.checked};
            const active=Array.from($('#dynamicLoanFields').querySelectorAll('input,select,textarea')).filter(el=>!el.closest('[hidden]'));
            const loanDetails={};active.forEach(el=>{if(el.type==='checkbox')loanDetails[el.name]=el.checked;else if(el.value!=='')loanDetails[el.name]=el.value;});
            request={action: 'create-application',applicationType:'loan',loanType:value('loanType'),loanAmount:value('loanAmount'),applicant,loanDetails,customerId:selectedCustomerId||undefined,customerName:value('fullName'),customerPhone:value('mobile'),customerEmail:value('email'),consentVersion:'loan-application-v1',leadSource:value('leadSource'),leadSourceDetail:value('leadSourceDetail')};
          }
          let result;
          try{result=await api('/api/portal',{method:'POST',body:JSON.stringify(request)});}
          catch(submitError){
            if(!Array.isArray(submitError.duplicateApplications)||!submitError.duplicateApplications.length)throw submitError;
            const duplicateList=submitError.duplicateApplications.map(item=>`${item.referenceNumber} — ${item.status} — Owner: ${item.assignedEmployee||'Unassigned'}`).join('\n');
            if(submitError.ownerConflict){$('#applicationError').textContent=submitError.message;return;}
            const duplicateWarning=submitError.message?.includes('mobile number or email address')?'Warning: a possible duplicate lead exists for this mobile number or email address. Please review the existing application(s) before proceeding.':`Warning: this ${role==='employee'?'lead':'customer'} already has an open loan request with the same loan type and amount.`;const proceed=window.confirm(`${duplicateWarning}\n\nExisting application(s):\n${duplicateList}\n\nDo you still want to create another application? Choose OK only if this is intentional.`);
            if(!proceed){form.reset();selectedCustomerId=null;const suggestions=$('#applicationCustomerSuggestions');if(suggestions){suggestions.hidden=true;suggestions.innerHTML='';}form.querySelector('.portal-customer-selected-note')?.remove();if(!insurance&&form.elements.loanType){form.elements.loanType.value='';form.elements.loanType.dispatchEvent(new Event('change',{bubbles:true}));}if(!insurance&&form.elements.sameAsCurrentAddress)form.elements.sameAsCurrentAddress.dispatchEvent(new Event('change',{bubbles:true}));error.textContent='Submission cancelled. The form has been cleared because an open loan request already exists.';error.scrollIntoView({block:'center',behavior:'smooth'});btn.disabled=false;btn.textContent=insurance?'Submit insurance application':'Submit application';return;}
            request.confirmDuplicate=true;
            result=await api('/api/portal',{method:'POST',body:JSON.stringify(request)});
          }
          content.innerHTML=panel('Application submitted',`<div class="portal-success-panel"><span class="portal-success-icon">✓</span><h3>Your application has been received</h3><p>Reference number: <strong>${esc(result.referenceNumber)}</strong></p><p>You can track its progress and respond to document requests from Applications.</p><div class="portal-actions"><button class="portal-button primary" type="button" data-go="applications">View applications</button><button class="portal-button" type="button" data-go="new-application">Submit another application</button></div></div>`);
          $$('[data-go]',content).forEach(button=>button.onclick=()=>navigate(button.dataset.go));
        }catch(err){error.textContent=(err.message || 'We could not submit the application. Please review the details and try again.')+(err.requestId?' Request ID: '+err.requestId:'');error.scrollIntoView({block:'center',behavior:'smooth'});btn.disabled=false;btn.textContent=insurance?'Submit insurance application':'Submit application';}
      };
    };
    await drawForm();
    $$('[data-type]',content).forEach(button=>button.onclick=async()=>{type=button.dataset.type==='insurance'?'insurance':'loan';$$('[data-type]',content).forEach(card=>{const selected=card===button;card.classList.toggle('is-active',selected);card.setAttribute('aria-checked',selected?'true':'false');});await drawForm();});
  }

  /* ---------- Pending actions ---------- */
  async function renderPendingActions(content) {
    const body=await api('/api/portal?action=pending-actions');const actions=body.actions||[];
    const rows=actions.map((item,i)=>`<article class="portal-pending-action portal-pending-action-compact"><div class="portal-pending-action-main"><span class="portal-pending-action-icon" aria-hidden="true">${item.status==='Uploaded'?'✓':'↑'}</span><div class="portal-pending-summary"><strong>${esc(item.reference_number||'Application')}</strong><p><span class="portal-pending-kind">Document request</span> · ${esc(item.document_name||'Action required')}</p><small>${esc(item.customer_name||'')}${item.due_at?` · Due ${esc(fmt(item.due_at))}`:''}</small></div></div><div class="portal-pending-action-actions"><span class="portal-hr-status ${String(item.status).toLowerCase()}">${esc(item.status)}</span><button type="button" class="portal-button portal-button-quiet" data-pending-view="${i}">View details</button></div>${role==='customer'?`<form class="portal-upload portal-pending-upload" data-pending-upload><input type="hidden" name="requestId" value="${Number(item.request_id)}"><label class="portal-file-picker">Choose file<input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required></label><button class="portal-button primary" type="submit">Upload document</button><p class="form-error upload-error" role="alert"></p></form>`:''}</article>`).join('');
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">ACTION CENTRE</span><h2>Pending actions</h2><p>${role==='customer'?'Documents requested by your advisor that need your response.':role==='employee'?'Lead document requests and uploads that need follow-up.':'Customer document requests and uploads that need follow-up.'}</p></div></div><section class="portal-panel portal-hr-card"><div class="portal-pending-list">${rows||'<div class="portal-empty portal-pending-empty">You are all caught up. There are no pending document actions.</div>'}</div></section><div class="portal-leave-modal-backdrop" id="pendingActionModal" hidden><section class="portal-panel portal-hr-card portal-leave-modal portal-pending-detail-modal" role="dialog" aria-modal="true" aria-labelledby="pendingActionTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">PENDING ACTION</span><h2 id="pendingActionTitle">Action details</h2></div><button class="portal-button" type="button" id="closePendingAction" aria-label="Close">×</button></div><div id="pendingActionDetails"></div><div class="portal-form-actions"><button class="portal-button" type="button" id="closePendingActionBottom">Close</button></div></section></div></div>`;
    const modal=$('#pendingActionModal',content),details=$('#pendingActionDetails',content),close=()=>{modal.hidden=true;document.body.classList.remove('portal-modal-open');};$('#closePendingAction',content).onclick=close;$('#closePendingActionBottom',content).onclick=close;
    $$('[data-pending-view]',content).forEach(b=>b.onclick=()=>{const x=actions[Number(b.dataset.pendingView)];if(!x)return;details.innerHTML=`<dl class="portal-detail-grid"><div class="portal-detail-item"><span>Application number</span><strong>${esc(x.reference_number||'—')}</strong></div><div class="portal-detail-item"><span>Lead / customer</span><strong>${esc(x.customer_name||'—')}</strong></div><div class="portal-detail-item"><span>Action type</span><strong>Document request</strong></div><div class="portal-detail-item"><span>Requested document</span><strong>${esc(x.document_name||'—')}</strong></div><div class="portal-detail-item"><span>Status</span><strong>${esc(x.status||'—')}</strong></div><div class="portal-detail-item"><span>Due date</span><strong>${esc(x.due_at?fmt(x.due_at):'Not specified')}</strong></div><div class="portal-detail-item"><span>Instructions</span><strong>${esc(x.instructions||'No instructions provided')}</strong></div><div class="portal-detail-item"><span>Review note</span><strong>${esc(x.review_note||'—')}</strong></div></dl><p class="portal-muted">${esc(x.status==='Uploaded'?'The requested document has been uploaded and is awaiting review.':role==='customer'?'Upload the requested document using the form on this page.':'Waiting for the lead/customer to complete this action.')}</p>`;modal.hidden=false;document.body.classList.add('portal-modal-open');});
    $$('.portal-pending-upload',content).forEach(form=>form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button[type=submit]');b.disabled=true;try{const r=await fetch('/api/documents',{method:'POST',body:new FormData(form),credentials:'same-origin'});const out=await r.json().catch(()=>({}));if(!r.ok||!out.ok)throw new Error(out.error||'Upload failed.');flash='Document uploaded. Your advisor has been notified.';navigate('pending-actions');}catch(err){form.querySelector('.upload-error').textContent=err.message;b.disabled=false;}});
  }

  /* ---------- Documents ---------- */
  async function renderDocuments(content) {
    const body = await api('/api/portal?action=documents');
    const documents = body.documents || [];
    const requested = documents.filter(document => document.id && document.status !== 'Accepted');
    const uploaded = documents.filter(document => document.document_id);
    const requestRows = requested.map(document => `<tr>
      <td><strong>${esc(document.document_name)}</strong>${document.instructions ? `<br><small>${esc(document.instructions)}</small>` : ''}</td>
      <td>${esc(document.reference_number || '—')}</td><td><span class="status-pill">${esc(document.status)}</span></td>
      <td>${document.due_at ? esc(fmt(document.due_at)) : '—'}</td><td><form class="portal-upload">
        <input type="hidden" name="requestId" value="${document.id}"><input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png" aria-label="Choose ${esc(document.document_name)}" required>
        <button class="portal-button primary" type="submit">${document.document_id ? 'Replace document' : 'Upload requested document'}</button><p class="form-error upload-error" role="alert"></p></form></td></tr>`).join('');
    const libraryRows = uploaded.map(document => `<tr>
      <td><div class="portal-file-name"><span class="portal-file-icon" aria-hidden="true">${String(document.mime_type || '').includes('pdf') ? 'PDF' : 'IMG'}</span><span><strong>${esc(document.original_name)}</strong><small>${esc(document.category || document.document_name || 'Personal document')}</small></span></div></td>
      <td>${esc(document.reference_number || 'Personal library')}</td><td>${esc(fmt(document.uploaded_at))}</td>
      <td>${esc(document.size_label || (document.size_bytes ? `${(Number(document.size_bytes) / (1024 * 1024)).toFixed(2)} MB` : '—'))}</td><td><div class="portal-document-actions"><a class="portal-download" href="/api/documents?id=${document.document_id}">Download</a>${documentDeleteAction(document)}</div></td></tr>`).join('');
    content.innerHTML = takeFlash() + `
      <section class="portal-page-intro"><p class="portal-eyebrow">Your secure files</p><h2>${location.hash==='#pending-actions'?'Pending actions':'Document library'}</h2><p>${location.hash==='#pending-actions'?'Documents and other items waiting for your response. Upload requested files here; the assigned employee will be notified.':'Upload documents securely and respond to requests from your advisor.'}</p></section>
      ${panel('Upload a document', `<form class="portal-library-upload" id="libraryUpload">
        <div class="portal-upload-copy"><span class="portal-upload-symbol" aria-hidden="true">↑</span><div><strong>Add to your document library</strong><p>PDF, JPG or PNG · Maximum 8 MB per file</p></div></div>
        <div class="portal-form-grid">
          <label>Document category<select class="portal-select" name="category" required><option value="">Choose category</option><option>Identity proof</option><option>Address proof</option><option>Income proof</option><option>Bank statement</option><option>Photograph</option><option>Tax document</option><option>Other</option></select></label>
          <label>Document name<input class="portal-input" name="documentName" maxlength="160" placeholder="e.g. Aadhaar card" required></label>
        </div>
        <label class="portal-file-picker">Choose file<input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required></label>
        <p class="form-error" id="libraryUploadError" role="alert"></p><button class="portal-button primary" type="submit">Upload to library</button></form>`)}
      ${panel('Uploaded documents', `<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Document</th><th>Related to</th><th>Uploaded</th><th>Size</th><th>Action</th></tr></thead><tbody>${libraryRows || '<tr><td colspan="5" class="portal-empty">No documents uploaded yet. Add a document using the form above.</td></tr>'}</tbody></table></div>`)}`;
    $$('.portal-upload', content).forEach(form => form.onsubmit = async event => {
      event.preventDefault();
      try {
        const response = await fetch('/api/documents', { method: 'POST', body: new FormData(form), credentials: 'same-origin' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Upload failed.');
        flash = 'Requested document uploaded successfully.'; navigate('documents');
      } catch (error) {
        const message = $('.upload-error', form);
        if (message) message.textContent = error.message;
        else alert(error.message);
      }
    });
    $('#libraryUpload').onsubmit = async event => {
      event.preventDefault();
      const errorNode = $('#libraryUploadError'); errorNode.textContent = '';
      const form = event.currentTarget, file = form.querySelector('[name="document"]').files[0];
      if (!file) { errorNode.textContent = 'Choose a document to upload.'; return; }
      if (file.size > 8 * 1024 * 1024) { errorNode.textContent = 'Files must be 8 MB or smaller.'; return; }
      try {
        const data = new FormData(form); data.append('action', 'library');
        const response = await fetch('/api/documents', { method: 'POST', body: data, credentials: 'same-origin' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Upload failed.');
        flash = 'Document added to your secure library.'; navigate('documents');
      } catch (error) { errorNode.textContent = error.message; }
    };
    $$('[data-delete-document]', content).forEach(button => button.onclick = async () => { const confirmation = await showPortalActionDialog({ title: 'Delete document', message: 'Delete this uploaded document? This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' });
if (!confirmation || !confirmation.confirmed) return; button.disabled = true; try { await api('/api/documents?id=' + encodeURIComponent(button.dataset.deleteDocument), { method: 'DELETE' }); flash = 'Document deleted.'; navigate('documents'); } catch (error) { alert(error.message); button.disabled = false; } });
  }

  /* ---------- Profile ---------- */
  async function renderProfile(content, profileView = 'profile') {
    const body = await api('/api/portal?action=profile');
    const profile = body.profile;
    user.photo = !!profile.photo;
    user.photo_version = profile.photo_version || 0;

    const employeeProfile = role !== 'customer';
    const employment = employeeProfile ? panel('Employment details', `<div class="portal-profile-grid">
      <div><span>Employee ID</span><strong>${esc(profile.employee_code || ('EMP' + String(profile.id).padStart(5,'0')))}</strong></div>
      <div><span>Designation</span><strong>${esc(profile.designation || 'Employee')}</strong></div><div><span>Job title</span><strong>${esc(profile.job_title || 'Not specified')}</strong></div>
      <div><span>Team</span><strong>${esc(profile.team_name || 'Operations')}</strong></div>
      <div><span>Employment type</span><strong>${esc(profile.employment_type || 'Full-time')}</strong></div>
      <div><span>Date of joining</span><strong>${esc(profile.date_of_joining ? fmt(profile.date_of_joining) : 'Not added')}</strong></div>
      <div><span>ESIC number</span><strong>${esc(profile.esic_number || 'Not added')}</strong></div>
      <div><span>UAN / PF number</span><strong>${esc(profile.uan_number || 'Not added')}</strong></div>
    </div><p class="portal-muted">Employment identifiers and joining details are managed by an administrator.</p>`) : '';
    const customerNumber = !employeeProfile ? panel('Customer identification', `<div class="portal-profile-grid"><div><span>Customer number</span><strong>${esc('CUST' + String(profile.id).padStart(6,'0'))}</strong></div></div><p class="portal-muted">Use this customer number when contacting Sobhakrita support.</p>`) : '';
    const personal = employeeProfile ? panel('Personal information', `<form class="portal-form portal-profile-edit-form" id="profileForm">
      <div class="portal-panel-head"><p class="portal-muted">Your saved personal, address and emergency contact details.</p><button class="portal-icon-button" type="button" id="editPersonalInformation" aria-label="Edit personal information" title="Edit personal information">✎</button></div>
      <div class="portal-form-grid"><label>Full name<input class="portal-input" name="fullName" required maxlength="120" value="${esc(profile.full_name)}" readonly></label>
      <label>Email<input class="portal-input" name="email" type="email" maxlength="190" required value="${esc(profile.email || '')}" readonly></label>
      <label>Mobile number<input class="portal-input" name="phone" type="tel" required maxlength="20" value="${esc(profile.phone)}" readonly></label>
      <label>Date of birth<input class="portal-input" name="dateOfBirth" type="date" value="${esc(profile.date_of_birth ? String(profile.date_of_birth).slice(0,10) : '')}" readonly></label>
      <label>Gender (optional)<select class="portal-select" name="gender" disabled><option value="">Prefer not to say</option>${['Female','Male','Non-binary','Other'].map(g=>`<option ${profile.gender===g?'selected':''}>${g}</option>`).join('')}</select></label></div>
      <label>Personal biography<textarea class="portal-textarea" name="biography" rows="3" maxlength="4000" placeholder="A short introduction, skills or interests" readonly>${esc(profile.biography||'')}</textarea></label>
      <h3>Address details</h3><div class="portal-form-grid"><label>Flat / house number<input class="portal-input" name="addressLine1" maxlength="190" value="${esc(profile.address_line1||'')}" readonly></label><label>Street / locality<input class="portal-input" name="addressLine2" maxlength="190" value="${esc(profile.address_line2||'')}" readonly></label><label>Village / town<input class="portal-input" name="city" maxlength="100" value="${esc(profile.city||'')}" readonly></label><label>District<select class="portal-select" name="profileDistrict" disabled><option value="${esc(profile.district||'')}">${esc(profile.district||'Select district')}</option></select></label><label>Mandal / taluk<select class="portal-select" name="profileMandal" disabled><option value="${esc(profile.mandal||'')}">${esc(profile.mandal||'Select mandal / taluk')}</option></select></label><label>State / UT<input class="portal-input" name="state" maxlength="100" value="${esc(profile.state||'')}" readonly></label><label>PIN code<input class="portal-input" name="postalCode" maxlength="20" value="${esc(profile.postal_code||'')}" readonly></label></div>
      <h3>Emergency contact</h3><div class="portal-form-grid"><label>Contact name<input class="portal-input" name="emergencyContactName" maxlength="120" value="${esc(profile.emergency_contact_name||'')}" readonly></label><label>Relationship<select class="portal-select" name="emergencyContactRelationship" disabled><option value="">Select relationship</option>${['Father','Mother','Spouse','Son','Daughter','Brother','Sister','Guardian','Relative','Friend','Other'].map(item=>`<option value="${item}" ${profile.emergency_contact_relationship===item?'selected':''}>${item}</option>`).join('')}</select></label><label>Contact phone<input class="portal-input" name="emergencyContactPhone" type="tel" maxlength="20" value="${esc(profile.emergency_contact_phone||'')}" readonly></label></div>
      <div class="portal-form-actions" id="profileFormActions" hidden><button class="portal-button primary" type="submit">Save personal details</button><button class="portal-button" type="button" id="cancelProfileEdit">Cancel</button></div><p id="profileError" class="form-error"></p>
    </form>`) : panel('Account details', `<form class="portal-form portal-profile-edit-form" id="profileForm"><div class="portal-panel-head"><p class="portal-muted">Your account contact details.</p><button class="portal-icon-button" type="button" id="editPersonalInformation" aria-label="Edit account details" title="Edit account details">✎</button></div><div class="portal-form-grid"><label>Full name<input class="portal-input" name="fullName" required maxlength="120" value="${esc(profile.full_name)}" readonly></label><label>Email<input class="portal-input" name="email" type="email" maxlength="190" value="${esc(profile.email || '')}" readonly></label><label>Mobile number<input class="portal-input" name="phone" type="tel" required maxlength="20" value="${esc(profile.phone)}" readonly></label></div><div class="portal-form-actions" id="profileFormActions" hidden><button class="portal-button primary" type="submit">Save changes</button><button class="portal-button" type="button" id="cancelProfileEdit">Cancel</button></div><p id="profileError" class="form-error"></p></form>`);
    const profileHeader = panel('Profile', `
      <div class="portal-photo-row">${avatarMarkup('portal-avatar-lg')}<div class="portal-photo-copy"><strong>Profile photo</strong><p class="portal-muted">JPG, PNG or WebP · up to 4 MB</p><div class="portal-actions"><label class="portal-button" for="photoInput">${profile.photo ? 'Change photo' : 'Upload photo'}</label><input id="photoInput" type="file" accept="image/jpeg,image/png,image/webp" hidden>${profile.photo ? '<button class="portal-button" id="removePhoto" type="button">Remove</button>' : ''}</div><p id="photoError" class="form-error"></p></div></div>`);
    content.innerHTML = takeFlash() + (profileView === 'employment'
      ? panel('My employment', '<p class="portal-muted">Employment details and identifiers managed by your administrator.</p>') + employment
      : profileView === 'personal-information'
        ? personal
        : profileHeader + customerNumber + employment + personal);

    bindAvatarFallbacks();

    const profileFormForEdit = $('#profileForm', content);
    const cancelProfile = $('#cancelProfileEdit', content);
    const editPersonal = $('#editPersonalInformation', content);
    const profileActions = $('#profileFormActions', content);
    const setProfileEditing = editing => {
      if (!profileFormForEdit) return;
      profileFormForEdit.querySelectorAll('input, textarea').forEach(field => {
        if (field.type !== 'file') field.readOnly = !editing;
      });
      profileFormForEdit.querySelectorAll('select').forEach(field => { field.disabled = !editing; });
      if (profileActions) profileActions.hidden = !editing;
      if (editPersonal) editPersonal.hidden = editing;
      profileFormForEdit.classList.toggle('is-editing', editing);
    };
    if (editPersonal) editPersonal.onclick = () => { if (profileFormForEdit && employeeProfile) initIndianAddressControls(profileFormForEdit); setProfileEditing(true); };
    if (cancelProfile) cancelProfile.onclick = () => {
      if (profileFormForEdit) { profileFormForEdit.reset(); initIndianAddressControls(profileFormForEdit); }
      setProfileEditing(false);
      const error = $('#profileError', content); if (error) error.textContent = '';
    };

    const photoInput = $('#photoInput',content);
    if (photoInput) photoInput.onchange = async event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const error = $('#photoError');
      error.textContent = '';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        error.textContent = 'Choose a JPG, PNG or WebP image.';
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        error.textContent = 'Choose an image smaller than 4 MB.';
        return;
      }
      const data = new FormData();
      data.append('photo', file);
      try {
        const response = await fetch('/api/profile-photo', { method: 'POST', body: data, credentials: 'same-origin' });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Upload failed.');
        user.photo = true;
        user.photo_version = result.photo_version;
        updateTopAvatar();
        flash = 'Profile photo updated.';
        navigate('profile');
      } catch (err) {
        error.textContent = err.message;
      }
    };

    const removeButton = $('#removePhoto');
    if (removeButton) {
      removeButton.onclick = async () => {
        try {
          const response = await fetch('/api/profile-photo', { method: 'DELETE', credentials: 'same-origin' });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.ok) throw new Error(result.error || 'Could not remove the photo.');
          user.photo = false;
          user.photo_version = 0;
          updateTopAvatar();
          flash = 'Profile photo removed.';
          navigate('profile');
        } catch (err) {
          alert(err.message);
        }
      };
    }

    const profileForm = $('#profileForm',content);
    if (profileForm) profileForm.onsubmit = async event => {
      event.preventDefault();
      const error = $('#profileError');
      error.textContent = '';
      try {
        const fields = formData(event.currentTarget);
        fields.district=fields.profileDistrict||'';fields.mandal=fields.profileMandal||'';delete fields.profileDistrict;delete fields.profileMandal;
        await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'update-profile', ...fields }) });
        user.full_name = fields.fullName;
        user.email = fields.email;
        user.phone = fields.phone;
        const nameNode = root.querySelector('.portal-user strong');
        if (nameNode) nameNode.textContent = fields.fullName;
        updateTopAvatar();
        flash = 'Profile updated.';
        navigate(profileView);
      } catch (err) {
        error.textContent = err.message;
      }
    };


  }

  async function renderKyc(content) {
    const body = await api('/api/portal?action=account-reference-details');
    const d = body.details || {};
    const hasDetails = !!(d.aadhaarName || d.aadhaarNumber || d.panName || d.panNumber);
    const masked = value => {
      const digits = String(value || '').replace(/\s+/g, '');
      return digits.length > 4 ? '•••• •••• ' + digits.slice(-4) : (digits || '—');
    };
    const form = `<section class="portal-panel portal-edit-details">
      <div class="portal-panel-head"><div><h3>KYC reference details</h3><p class="portal-muted">Stored for your reference only. No identity verification is performed here.</p></div><button class="portal-icon-button" type="button" id="editKycDetails" aria-label="Edit KYC details" title="Edit KYC details" ${hasDetails?'':'hidden'}>✎</button></div>
      <form class="portal-form" id="kycForm">
        <div class="portal-form-grid">
          <label>Name as on Aadhaar<input class="portal-input" name="aadhaarName" maxlength="120" value="${esc(d.aadhaarName||'')}" ${hasDetails?'readonly':''}></label>
          <label>Aadhaar number<input class="portal-input" name="aadhaarNumber" inputmode="numeric" maxlength="12" autocomplete="off" value="${esc(d.aadhaarNumber||'')}" ${hasDetails?'readonly':''}></label>
          <label>Name as on PAN<input class="portal-input" name="panName" maxlength="120" value="${esc(d.panName||'')}" ${hasDetails?'readonly':''}></label>
          <label>PAN number<input class="portal-input" name="panNumber" maxlength="10" autocapitalize="characters" value="${esc(d.panNumber||'')}" ${hasDetails?'readonly':''}></label>
        </div>
        <p class="portal-field-help">Reference storage only. No Aadhaar OTP, PAN or identity verification is performed.</p>
        <div class="portal-form-actions" id="kycFormActions" ${hasDetails?'hidden':''}><button class="portal-button primary" type="submit">Save KYC details</button>${hasDetails?'<button class="portal-button" type="button" id="cancelKycEdit">Cancel</button>':''}</div>
        <p class="form-error" id="kycError" role="alert"></p>
      </form>
    </section>`;
    content.innerHTML = takeFlash() + `<div class="portal-page-stack">${panel('KYC details', '<p class="portal-muted">Keep your Aadhaar and PAN details here for reference. Verification is not available on this page.</p>')}${form}</div>`;
    const edit=$('#editKycDetails',content),cancel=$('#cancelKycEdit',content),formNode=$('#kycForm',content),kycActions=$('#kycFormActions',content);
    const originalKyc=Object.fromEntries(new FormData(formNode).entries());
    const setKycEditing=editing=>{formNode.querySelectorAll('input').forEach(field=>field.readOnly=!editing);if(kycActions)kycActions.hidden=!editing;if(edit)edit.hidden=editing;};
    if(edit)edit.onclick=()=>setKycEditing(true);
    $$('[data-kyc-reveal]',content).forEach(button=>button.onclick=()=>{const value=button.closest('.portal-detail-item').querySelector('.portal-kyc-secret');const shown=button.dataset.shown==='1';value.textContent=shown?masked(value.dataset.value):value.dataset.value;button.dataset.shown=shown?'0':'1';button.setAttribute('aria-label',shown?'Show number':'Hide number');button.title=shown?'Show':'Hide';});
    $$('[data-kyc-copy]',content).forEach(button=>button.onclick=async()=>{const value=button.closest('.portal-detail-item').querySelector('.portal-kyc-secret').dataset.value;try{await copyText(value);button.title='Copied';button.setAttribute('aria-label','Copied');setTimeout(()=>{button.title='Copy';button.setAttribute('aria-label','Copy number');},1500);}catch(e){alert(e.message);}});
    if(cancel)cancel.onclick=()=>{for(const [key,value] of Object.entries(originalKyc))if(formNode.elements[key])formNode.elements[key].value=value;$('#kycError',content).textContent='';setKycEditing(false);};
    formNode.onsubmit=async e=>{e.preventDefault();const error=$('#kycError',content),submit=formNode.querySelector('[type=submit]');error.textContent='';const values=formData(formNode);values.aadhaarName=String(values.aadhaarName||'').trim();values.panName=String(values.panName||'').trim();values.aadhaarNumber=String(values.aadhaarNumber||'').replace(/\D/g,'');values.panNumber=String(values.panNumber||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(values.aadhaarNumber&&!/^\d{12}$/.test(values.aadhaarNumber)){error.textContent='Enter a valid 12-digit Aadhaar number.';return;}if(values.panNumber&&!/^[A-Z]{5}\d{4}[A-Z]$/.test(values.panNumber)){error.textContent='Enter a valid PAN format (ABCDE1234F).';return;}if(submit){submit.disabled=true;submit.textContent='Saving…';}try{const saved=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-account-reference-details',section:'kyc',...values})});if(!saved||saved.ok!==true)throw new Error(saved?.message||'KYC details could not be saved.');flash='KYC reference details saved successfully.';await navigate('kyc');}catch(err){error.textContent=err.message||'Unable to save KYC details. Please try again.';if(submit){submit.disabled=false;submit.textContent='Save KYC details';}}};
  }

  async function renderChangePassword(content) {
    content.innerHTML = takeFlash() + panel('Change password', `<p class="portal-muted">Use at least 12 characters. Your new password must differ from your current password.</p><form class="portal-form" id="passwordForm"><div class="portal-form-grid"><label>Current password<input class="portal-input" name="currentPassword" type="password" autocomplete="current-password" required></label><label class="portal-password-strength-field">New password<input class="portal-input" name="newPassword" type="password" minlength="12" autocomplete="new-password" required><span class="portal-password-meter" id="passwordStrengthMeter" aria-label="Password strength"><i></i><i></i><i></i><i></i></span><small id="passwordStrengthLabel" class="portal-password-strength-label" aria-live="polite">Enter a password · 12 characters minimum</small></label><label>Confirm new password<input class="portal-input" name="confirmPassword" type="password" minlength="12" autocomplete="new-password" required></label></div><button class="portal-button primary" type="submit">Update password</button><p id="passwordError" class="form-error" role="alert"></p></form>`);
    const passwordInput=$('[name="newPassword"]',$('#passwordForm',content)),meter=$('#passwordStrengthMeter',content),strengthLabel=$('#passwordStrengthLabel',content);passwordInput.addEventListener('input',()=>{const value=passwordInput.value;let score=0;if(value.length>=12)score++;if(/[a-z]/.test(value)&&/[A-Z]/.test(value))score++;if(/\d/.test(value))score++;if(/[^A-Za-z0-9]/.test(value))score++;const level=value.length<12?0:score<=2?1:score===3?2:3;meter.dataset.level=String(level);strengthLabel.textContent=!value?'Enter a password · 12 characters minimum':value.length<12?`${12-value.length} more character(s) required`:['','Weak','Normal','Strong'][level];});
    $('#passwordForm',content).onsubmit=async e=>{e.preventDefault();const f=formData(e.currentTarget),error=$('#passwordError',content);error.textContent='';if(f.newPassword.length<12){error.textContent='Use a password with at least 12 characters.';return;}if(f.newPassword===f.currentPassword){error.textContent='Your new password must be different from your current password.';return;}if(f.newPassword!==f.confirmPassword){error.textContent='The new passwords do not match.';return;}try{await api('/api/auth',{method:'POST',body:JSON.stringify({action:'change-password',currentPassword:f.currentPassword,newPassword:f.newPassword})});flash='Password updated.';navigate('change-password');}catch(err){error.textContent=err.message;}};
  }

  /* ---------- Cross-branch Lead Inventory (company leadership) ---------- */
  async function renderLeadIntelligence(content) {
    if (!(role === 'admin' || ['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation))) { content.innerHTML=panel('Access restricted','<p class="portal-muted">Lead Intelligence is available to Managing Director, Regional Manager and Branch Manager.</p>'); return; }
    const period=new Date().toISOString().slice(0,7);
    content.innerHTML='<p class="portal-muted">Loading lead intelligence…</p>';
    const data=await api('/api/portal?action=lead-intelligence&period='+period);
    renderLeadIntelligenceWithData(content,data);
  }

  function renderLeadIntelligenceWithData(content,data) {
    const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
    const percent=(n,d)=>d?Number((Number(n||0)*100/Number(d)).toFixed(1)):0;
    const bar=(value,max)=>`<div class="portal-lead-intel-bar"><i style="width:${Math.max(0,Math.min(100,max?Number(value||0)*100/max:0))}%"></i></div>`;
    content.innerHTML=takeFlash()+`<div class="portal-hr-welcome"><div><span class="portal-eyebrow">BUSINESS INTELLIGENCE</span><h2>Lead Intelligence &amp; Performance</h2><p>Measure acquisition sources, lost-lead reasons, employee productivity and branch / regional target achievement.</p></div><button class="portal-button" type="button" data-view="lead-inventory">Open Lead Inventory →</button></div>
      <div class="portal-toolbar portal-lead-intel-filter"><label>Target month<input class="portal-input" id="liPeriod" type="month" value="${esc(data.period)}"></label><span class="portal-muted">Target actuals are based on disbursed loan amounts in the selected month.</span></div>
      <section class="portal-lead-kpis"><article class="portal-lead-kpi"><span>Total leads</span><strong>${Number(data.summary.total||0).toLocaleString('en-IN')}</strong></article><article class="portal-lead-kpi"><span>Converted</span><strong>${Number(data.summary.converted||0).toLocaleString('en-IN')}</strong></article><article class="portal-lead-kpi"><span>Conversion rate</span><strong>${Number(data.summary.conversionRate||0).toFixed(1)}%</strong></article><article class="portal-lead-kpi"><span>Disbursed</span><strong>${Number(data.summary.disbursed||0).toLocaleString('en-IN')}</strong></article><article class="portal-lead-kpi"><span>Lost leads</span><strong>${Number(data.summary.lost||0).toLocaleString('en-IN')}</strong></article><article class="portal-lead-kpi"><span>Open exceptions</span><strong>${Number(data.summary.openAlerts||0).toLocaleString('en-IN')}</strong></article><article class="portal-lead-kpi"><span>SLA exceptions</span><strong>${Number(data.summary.slaBreaches||0).toLocaleString('en-IN')}</strong></article></section>
      <section class="portal-lead-chart-grid"><article class="portal-panel portal-exec-chart portal-lead-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">ACQUISITION MIX</span><h2>Lead source attribution</h2><p class="portal-muted">Lead volume with approved conversion and disbursal outcomes by source. Website enquiry conversions are approximate mobile matches within 90 days.</p></div></div>${(()=>{const rows=data.sources||[],max=Math.max(1,...rows.map(x=>Number(x.leads||0)));return rows.length?`<div class="portal-intel-hbar-list">${rows.map(x=>`<div class="portal-intel-hbar-row"><div class="portal-intel-hbar-label"><strong>${esc(x.source)}</strong><b>${Number(x.leads)} leads</b></div><div class="portal-intel-hbar-track"><i style="width:${Math.max(2,Number(x.leads||0)*100/max)}%"></i></div><div class="portal-intel-chart-meta"><span>Converted <b>${Number(x.conversions)}</b></span><span>Disbursed <b>${Number(x.disbursed)}</b></span><span>Conversion <b>${percent(x.conversions,x.leads)}%</b></span></div></div>`).join('')}</div>`:'<div class="portal-chart-empty"><span>▥</span><strong>No source data yet</strong><p>Capture a source when creating a lead to populate this chart.</p></div>';})()}</article>
      <article class="portal-panel portal-exec-chart portal-lead-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">REJECTION INSIGHTS</span><h2>Lost lead reasons</h2><p class="portal-muted">Structured reasons captured when leads are rejected or withdrawn.</p></div></div>${(()=>{const rows=data.lostReasons||[],max=Math.max(1,...rows.map(x=>Number(x.total||0)));return rows.length?`<div class="portal-intel-hbar-list portal-intel-reasons">${rows.map(x=>`<div class="portal-intel-hbar-row"><div class="portal-intel-hbar-label"><strong>${esc(x.reason)}</strong><b>${Number(x.total)} leads</b></div><div class="portal-intel-hbar-track reason"><i style="width:${Math.max(2,Number(x.total||0)*100/max)}%"></i></div></div>`).join('')}</div>`:'<div class="portal-chart-empty"><span>◷</span><strong>No lost lead reasons recorded</strong><p>Reason trends will appear as rejected or withdrawn leads are classified.</p></div>';})()}</article></section>
      ${(()=>{const staff=(data.employees||[]).filter(x=>Number(x.assigned_leads)>0);const ranked=[...staff].sort((a,b)=>Number(b.conversion_rate)-Number(a.conversion_rate)||Number(b.disbursed)-Number(a.disbursed));const top=ranked.slice(0,5),low=[...ranked].reverse().slice(0,5);const max=Math.max(1,...staff.map(x=>Number(x.conversion_rate||0)));return `<section class="portal-panel portal-performance-panel"><div class="portal-panel-head"><div><span class="portal-eyebrow">FRONTLINE PRODUCTIVITY</span><h2>Employee performance</h2><p class="portal-muted">Only active frontline employees with assigned leads are ranked. Managers and HR are shown as reporting SPOCs in the branch and region views, not as lead owners.</p></div></div><div class="portal-lead-insight-grid"><div class="portal-performance-chart portal-intel-employee-chart"><h3>Conversion leaderboard</h3><p class="portal-muted">Ranked by conversion rate, with disbursed volume as the tie-breaker.</p>${ranked.map((x,i)=>`<div class="portal-rank-row"><div class="portal-rank-meta"><span class="portal-rank-number">${String(i+1).padStart(2,'0')}</span><strong>${esc(x.full_name)}</strong><b>${Number(x.conversion_rate).toFixed(1)}%</b></div><div class="portal-rank-track"><i style="width:${Math.max(2,Number(x.conversion_rate||0)*100/max)}%"></i></div><small>${Number(x.assigned_leads)} assigned · ${Number(x.approved)} approved · ${Number(x.disbursed)} disbursed · ${Number(x.lost)} lost</small></div>`).join('')||'<p class="portal-empty">No assigned frontline leads in this period. Rankings will appear when leads are assigned.</p>'}</div><div class="portal-performer-columns"><div><h3>Top performers</h3>${top.map((x,i)=>`<div class="portal-performer-item"><span class="portal-performer-medal">${i+1}</span><div><strong>${esc(x.full_name)}</strong><small>${Number(x.disbursed)} disbursed · ${Number(x.conversion_rate).toFixed(1)}% conversion</small></div></div>`).join('')||'<p class="portal-muted">No data yet.</p>'}</div><div><h3>Needs attention · lowest conversion</h3>${low.map(x=>`<div class="portal-performer-item"><span class="portal-performer-medal muted">!</span><div><strong>${esc(x.full_name)}</strong><small>${Number(x.disbursed)} disbursed · ${Number(x.conversion_rate).toFixed(1)}% conversion</small></div></div>`).join('')||'<p class="portal-muted">No data yet.</p>'}</div></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Assigned leads</th><th>Approved</th><th>Disbursed</th><th>Lost</th><th>Conversion</th></tr></thead><tbody>${staff.map(x=>`<tr><td><strong>${esc(x.full_name)}</strong><small class="portal-table-sub">${esc(x.employee_code||'')}</small></td><td>${Number(x.assigned_leads)}</td><td>${Number(x.approved)}</td><td>${Number(x.disbursed)}</td><td>${Number(x.lost)}</td><td><strong>${Number(x.conversion_rate).toFixed(1)}%</strong></td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No assigned frontline employees for this period.</td></tr>'}</tbody></table></div></section>`;})()}
      <section class="portal-panel"><div class="portal-panel-head"><div><h2>Employee disbursal target attainment</h2><p class="portal-muted">Individual monthly disbursed value against the employee target.</p></div></div><div class="portal-target-actual-list portal-intel-target-list">${(data.employeeTargets||[]).filter(x=>(data.employees||[]).some(e=>Number(e.id)===Number(x.id)&&Number(e.assigned_leads)>0)).map(x=>`<div class="portal-target-actual"><div><strong>${esc(x.full_name)}</strong><span>${money(x.achieved_amount)} / ${money(x.target_amount)} · ${percent(x.achieved_amount,x.target_amount)}%</span></div>${bar(x.achieved_amount,x.target_amount)}</div>`).join('')||'<p class="portal-empty">No employee target data for employees with assigned leads.</p>'}</div></section>
      <div class="portal-lead-insight-grid"><section class="portal-panel"><div class="portal-panel-head"><div><h2>Branch target vs actual</h2><p class="portal-muted">Branch disbursed value, achievement and accountable Branch Manager (SPOC).</p></div></div><div class="portal-target-actual-list portal-intel-target-list">${(data.branches||[]).map(x=>`<div class="portal-target-actual portal-target-spoc"><div><strong>${esc(x.name)}</strong><span>Branch Manager: ${esc(x.branch_manager_name||'Not assigned')}</span><span>${money(x.achieved_amount)} / ${money(x.target_amount)} · ${percent(x.achieved_amount,x.target_amount)}%</span></div>${bar(x.achieved_amount,x.target_amount)}</div>`).join('')||'<p class="portal-empty">No branch target data.</p>'}</div></section>
      <section class="portal-panel"><div class="portal-panel-head"><div><h2>Regional target vs actual</h2><p class="portal-muted">Regional disbursed value, achievement and accountable Regional Manager (SPOC).</p></div></div><div class="portal-target-actual-list portal-intel-target-list">${(data.regions||[]).map(x=>`<div class="portal-target-actual portal-target-spoc"><div><strong>${esc(x.name)}</strong><span>Regional Manager: ${esc(x.regional_manager_name||'Not assigned')}</span><span>${money(x.achieved_amount)} / ${money(x.target_amount)} · ${percent(x.achieved_amount,x.target_amount)}%</span></div>${bar(x.achieved_amount,x.target_amount)}</div>`).join('')||'<p class="portal-empty">No regional target data.</p>'}</div></section></div>
      <div class="portal-actions"><button class="portal-button primary" type="button" data-view="lead-sla">Configure SLA &amp; allocation →</button><button class="portal-button" type="button" data-view="lead-followups">Review customer follow-ups →</button></div>`;
    $('#liPeriod',content).onchange=async e=>{const month=e.target.value;if(!/^\d{4}-\d{2}$/.test(month))return;content.innerHTML='<p class="portal-muted">Refreshing…</p>';try{const next=await api('/api/portal?action=lead-intelligence&period='+month);renderLeadIntelligenceWithData(content,next);}catch(error){content.innerHTML=panel('Unable to load intelligence',`<p class="portal-muted">${esc(error.message)}</p>`);}};
  }

  async function renderLeadOperations(content, sectionKey = 'sla') {
    const activeRoute = ({sla:'lead-sla',allocation:'lead-allocation',exceptions:'lead-exceptions',duplicates:'lead-duplicates',reports:'lead-reports'})[sectionKey] || 'lead-sla';
    if (!(role === 'admin' || ['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation))) { content.innerHTML=panel('Access restricted','<p class="portal-muted">Lead Operations is available to Managing Director, Regional Manager and Branch Manager.</p>'); return; }
    const data=await api('/api/portal?action=lead-operations');
    const reportData=sectionKey==='reports'&&data.canConfigure?await api('/api/portal?action=lead-report-schedules').catch(error=>({schedules:[],history:[],loadError:error.message})):({schedules:[],history:[]});
    const reportTypes=[['lead_summary','Lead summary by application status'],['lead_aging','Active lead ageing'],['sla_breaches','SLA breach report'],['followups','Management follow-up status'],['conversion','Conversion and application outcomes'],['source_performance','Lead source performance'],['employee_performance','Employee performance'],['branch_performance','Branch-wise performance'],['region_performance','Region-wise performance']];
    const reportScheduleSection=data.canConfigure?`<section class="portal-panel"><div class="portal-panel-head"><div><h2>Scheduled management reports</h2><p class="portal-muted">Create independent report schedules. Each schedule can include one or more report types, its own frequency, recipients, scope and file format. The Managing Director email is always included.</p></div></div>${reportData.loadError?`<p class="form-error">${esc(reportData.loadError)}. Apply the scheduled-report migration and reload.</p>`:''}<form id="leadReportScheduleForm" class="portal-form" data-id=""><div class="portal-form-grid"><label>Configuration name<input class="portal-input" name="name" maxlength="100" required placeholder="Weekly regional performance"></label><label>Frequency<select class="portal-select" name="frequency"><option value="daily">Daily</option><option value="weekly" selected>Weekly</option><option value="monthly">Monthly</option></select></label><label>Send time (India)<input class="portal-input" type="time" name="runTime" value="09:00" required></label><label data-report-weekday-wrap>Day of week<select class="portal-select" name="dayOfWeek"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="0">Sunday</option></select></label><label data-report-monthday-wrap>Day of month<input class="portal-input" type="number" name="dayOfMonth" min="1" max="28" value="1"></label><label>File format<select class="portal-select" name="outputFormat"><option value="both">Excel and PDF</option><option value="excel">Excel only</option><option value="pdf">PDF only</option></select></label><label>Report scope<select class="portal-select" name="scopeType"><option value="all">All organisation</option><option value="region">One region</option><option value="branch">One branch</option></select></label><label data-report-scope-wrap>Region / branch<select class="portal-select" name="scopeId"><option value="0">Select a region or branch</option>${(data.regions||[]).map(x=>`<option data-scope-kind="region" value="region:${Number(x.id)}">Region · ${esc(x.name)}</option>`).join('')}${(data.branches||[]).map(x=>`<option data-scope-kind="branch" value="branch:${Number(x.id)}">Branch · ${esc(x.name)}</option>`).join('')}</select></label></div><fieldset class="portal-form-fieldset"><legend>Report types (select one or more)</legend><div class="portal-form-grid">${reportTypes.map(([value,label])=>`<label class="portal-checkbox-label"><input type="checkbox" name="reportTypes" value="${value}"> ${label}</label>`).join('')}</div></fieldset><label>Additional email recipients<textarea class="portal-textarea" name="recipientEmails" rows="2" placeholder="manager@example.com, finance@example.com"></textarea><small class="portal-field-help">Up to 20 additional addresses, separated by commas or semicolons. The Managing Director's registered work email is always copied.</small></label><label class="portal-checkbox-label"><input type="checkbox" name="enabled" value="1" checked> Enable this schedule</label><div class="portal-actions"><button class="portal-button primary" type="submit" id="leadReportSaveButton">Create report schedule</button><button class="portal-button" type="reset" id="leadReportResetButton">Clear form</button></div><p class="form-error" id="leadReportScheduleError" role="alert"></p></form><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Schedule</th><th>Reports</th><th>Frequency</th><th>Scope</th><th>Next run</th><th>Last result</th><th>Status / actions</th></tr></thead><tbody>${(reportData.schedules||[]).map(x=>`<tr><td><strong>${esc(x.name)}</strong><small class="portal-table-sub">${esc(x.output_format.toUpperCase())} · ${esc(x.run_time)}</small></td><td>${(x.report_types||[]).map(t=>esc(reportTypes.find(r=>r[0]===t)?.[1]||t)).join('<br>')}</td><td>${esc(x.frequency)}</td><td>${esc(x.scope_type==='all'?'All organisation':x.scope_type==='region'?'Region · '+((data.regions||[]).find(r=>Number(r.id)===Number(x.scope_id))?.name||'ID '+x.scope_id):'Branch · '+((data.branches||[]).find(b=>Number(b.id)===Number(x.scope_id))?.name||'ID '+x.scope_id))}</td><td>${x.enabled?esc(fmt(x.next_run_at)||'Queued'):'—'}</td><td>${x.last_success_at?'Sent '+esc(fmt(x.last_success_at)):x.last_error?`<span class="form-error">${esc(x.last_error)}</span>`:'Not sent yet'}</td><td><span class="portal-hr-status ${x.enabled?'active':'pending'}">${x.enabled?'Enabled':'Paused'}</span><div class="portal-actions"><button class="portal-button portal-button-quiet" type="button" data-report-edit="${Number(x.id)}">Edit</button><button class="portal-button portal-button-quiet" type="button" data-report-toggle="${Number(x.id)}">${x.enabled?'Pause':'Enable'}</button><button class="portal-button portal-button-quiet" type="button" data-report-delete="${Number(x.id)}">Delete</button></div></td></tr>`).join('')||'<tr><td colspan="7" class="portal-empty">No report schedules configured. Create one above.</td></tr>'}</tbody></table></div><h3>Report execution history</h3><p class="portal-muted">Shows sent reports, retry attempts and failures. The latest 100 executions are shown.</p><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Started</th><th>Schedule</th><th>Attempt</th><th>Recipients</th><th>Rows</th><th>Result</th><th>Details</th></tr></thead><tbody>${(reportData.history||[]).map(x=>`<tr><td>${esc(fmt(x.started_at))}</td><td>${esc(x.schedule_name)}</td><td>${Number(x.attempt_number)}</td><td title="${esc(x.recipient_emails||'')}">${Number(x.recipient_count)} · ${esc(x.recipient_emails||'')}</td><td>${Number(x.row_count)}</td><td>${esc(x.status)}</td><td>${esc(x.error_message||'—')}</td></tr>`).join('')||'<tr><td colspan="7" class="portal-empty">No report runs recorded yet.</td></tr>'}</tbody></table></div></section>`:'';
    content.innerHTML=takeFlash()+`<div class="portal-hr-welcome"><div><span class="portal-eyebrow">LEAD GOVERNANCE</span><h2>Lead Operations &amp; Controls</h2><p>${data.canConfigure?'Configure turnaround commitments, automatic allocation, management exceptions and scheduled reporting.':'Monitor SLA exceptions, duplicate leads and follow-ups within your assigned organizational scope.'}</p></div></div>
      <section class="portal-panel"><div class="portal-panel-head"><div><h2>Stage SLA configuration</h2><p class="portal-muted">Set the maximum hours allowed in each active stage and the escalation threshold. Breaches are monitored every five minutes.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Stage</th><th>Target hours</th><th>Escalate after (hours)</th><th>Enabled</th><th>Action</th></tr></thead><tbody>${(data.policies||[]).map(x=>`<tr><td><strong>${esc(x.status_name)}</strong></td><td><input class="portal-input" type="number" min="1" max="720" value="${Number(x.target_hours)}" data-sla-target="${Number(x.id)}"></td><td><input class="portal-input" type="number" min="1" max="720" value="${Number(x.escalation_hours)}" data-sla-escalation="${Number(x.id)}"></td><td><input type="checkbox" ${Number(x.is_active)?'checked':''} data-sla-enabled="${Number(x.id)}"></td><td><button class="portal-button portal-button-quiet" type="button" data-save-sla="${Number(x.id)}" data-status="${esc(x.status_name)}">Save</button></td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">Apply the lead operations database migration to configure SLA policies.</td></tr>'}</tbody></table></div></section>
      <div class="portal-lead-insight-grid"><section class="portal-panel"><div class="portal-panel-head"><div><h2>Automatic lead allocation</h2><p class="portal-muted">New customer-portal leads can be assigned to active employees using workload balancing or round-robin.</p></div></div><form id="leadAllocationForm" class="portal-form"><div class="portal-form-grid"><input type="hidden" name="scopeType" value="global"><input type="hidden" name="scopeId" value="0"><label>Route to region (optional)<select class="portal-select" name="targetRegionId"><option value="0">All regions</option>${(data.regions||[]).map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><label>Route to branch (optional)<select class="portal-select" name="targetBranchId"><option value="0">All branches</option>${(data.branches||[]).map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><p class="portal-field-help">Choose one routing scope. Employees on leave or exited are excluded; active workload determines the next assignee.</p><label>Allocation strategy<select class="portal-select" name="strategy"><option value="least_loaded">Least open leads first</option><option value="round_robin">Round-robin</option></select></label><label>Maximum open leads per employee<input class="portal-input" name="maxOpenLeads" type="number" min="0" max="10000" value="0"><small class="portal-field-help">0 means no cap.</small></label><label><input type="checkbox" name="enabled" value="1"> Enable this rule</label></div><button class="portal-button primary" type="submit">Save allocation rule</button><p class="form-error" id="allocationError" role="alert"></p></form><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Routing scope</th><th>Strategy</th><th>Open lead cap</th><th>Status</th></tr></thead><tbody>${(data.rules||[]).map(x=>`<tr><td>${x.target_branch_id?`Branch · ${esc((data.branches||[]).find(b=>Number(b.id)===Number(x.target_branch_id))?.name||x.target_branch_id)}`:x.target_region_id?`Region · ${esc((data.regions||[]).find(r=>Number(r.id)===Number(x.target_region_id))?.name||x.target_region_id)}`:'All organisation'}</td><td>${esc(x.strategy.replace('_',' '))}</td><td>${Number(x.max_open_leads)||'No cap'}</td><td>${Number(x.enabled)?'Enabled':'Paused'}</td></tr>`).join('')||'<tr><td colspan="4" class="portal-empty">No allocation rules configured.</td></tr>'}</tbody></table></div></section>
      </div>${reportScheduleSection}
      <section class="portal-panel"><div class="portal-panel-head"><div><h2>Management exception queue</h2><p class="portal-muted">SLA breaches, stale leads, unassigned leads and overdue follow-ups.</p></div><button class="portal-button" type="button" data-view="lead-followups">Customer follow-ups →</button></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Severity</th><th>Exception</th><th>Lead</th><th>Owner</th><th>Created</th><th>Action</th></tr></thead><tbody>${(data.alerts||[]).map(x=>`<tr><td><span class="portal-hr-status ${String(x.severity).toLowerCase()}">${esc(x.severity)}</span></td><td><strong>${esc(x.title)}</strong><small class="portal-table-sub">${esc(x.message)}</small></td><td>${esc(x.reference_number||'—')} · ${esc(x.customer_name||'')}</td><td>${esc(x.assigned_employee_name||'Unassigned')}</td><td>${esc(fmt(x.created_at))}</td><td>${x.status!=='Resolved'?`${x.reference_number?`<button class="portal-button portal-button-quiet" type="button" data-alert-followup="${esc(x.reference_number)}" data-owner="${Number(x.assigned_employee_id||0)}">Create follow-up</button> `:''}<button class="portal-button portal-button-quiet" type="button" data-resolve-alert="${Number(x.id)}">Resolve</button>`:esc(x.status)}</td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No management exceptions. The scheduler will populate this queue.</td></tr>'}</tbody></table></div></section>
      <div class="portal-lead-insight-grid"><section class="portal-panel"><div class="portal-panel-head"><div><h2>Potential duplicate leads · mobile</h2><p class="portal-muted">Active applications sharing the same mobile number. Only the last four digits are shown.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Mobile ending</th><th>Active applications</th><th>References</th><th>Current owners</th><th>Latest submission</th></tr></thead><tbody>${(data.duplicates||[]).map(x=>`<tr><td>•••• ${esc(x.phone_last4)}</td><td>${Number(x.total)}</td><td>${esc(x.references_list||'')}</td><td>${esc(x.owners||'Unassigned')}</td><td>${esc(fmt(x.latest_at))}</td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">No mobile duplicates detected.</td></tr>'}</tbody></table></div></section><section class="portal-panel"><div class="portal-panel-head"><div><h2>Potential duplicate leads · email</h2><p class="portal-muted">Active applications sharing an email address. Email values are masked.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Email</th><th>Active applications</th><th>References</th><th>Current owners</th><th>Latest submission</th></tr></thead><tbody>${(data.emailDuplicates||[]).map(x=>`<tr><td>${esc(x.email_masked)}</td><td>${Number(x.total)}</td><td>${esc(x.references_list||'')}</td><td>${esc(x.owners||'Unassigned')}</td><td>${esc(fmt(x.latest_at))}</td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">No email duplicates detected.</td></tr>'}</tbody></table></div></section></div>`;
    // Keep the legacy combined route working, but render only the selected governance section.
    const pageTitles = {sla:'SLA Policies',allocation:'Automatic Lead Allocation',exceptions:'Management Exceptions',duplicates:'Duplicate Lead Detection',reports:'Scheduled Management Reports'};
    const pageDescriptions = {sla:'Review turnaround targets and escalation thresholds for each application stage.',allocation:'Configure workload-balanced or round-robin assignment rules for new leads.',exceptions:'Review SLA breaches, stale leads, unassigned leads and overdue follow-ups.',duplicates:'Review possible duplicate applications sharing a mobile number or email address.',reports:'Create and manage independent scheduled management report configurations and execution history.'};
    const headerNode = content.querySelector('.portal-hr-welcome');
    const directPanels = [...content.querySelectorAll(':scope > .portal-panel')];
    let selectedNodes = [];
    if (sectionKey === 'sla') selectedNodes = directPanels.filter(node => node.querySelector('h2')?.textContent.trim() === 'Stage SLA configuration').slice(0,1);
    if (sectionKey === 'allocation') { const form = $('#leadAllocationForm', content); if (form) selectedNodes = [form.closest('section')]; }
    if (sectionKey === 'reports') { const form = $('#leadReportScheduleForm', content); if (form) selectedNodes = [form.closest('section')]; }
    if (sectionKey === 'exceptions') { const node = [...content.querySelectorAll('section.portal-panel')].find(x => x.querySelector('h2')?.textContent.trim() === 'Management exception queue'); if (node) selectedNodes = [node]; }
    if (sectionKey === 'duplicates') { const grids = [...content.querySelectorAll('.portal-lead-insight-grid')]; const grid = grids.find(x => [...x.querySelectorAll('h2')].some(h => h.textContent.includes('Potential duplicate leads'))); if (grid) selectedNodes = [...grid.children]; }
    if (headerNode) {
      const heading = headerNode.querySelector('h2'); const description = headerNode.querySelector('p');
      if (heading) heading.textContent = pageTitles[sectionKey] || 'Lead Governance';
      if (description) description.textContent = pageDescriptions[sectionKey] || '';
    }
    if (sectionKey === 'reports' && !data.canConfigure) {
      content.innerHTML = takeFlash() + '<section class="portal-panel"><h2>Access restricted</h2><p class="portal-muted">Scheduled management report configurations are managed by the Managing Director.</p></section>';
      return;
    }
    if (!selectedNodes.length) {
      content.innerHTML = takeFlash() + '<section class="portal-panel"><h2>Section unavailable</h2><p class="portal-muted">This governance section could not be loaded. Refresh the page or contact support if the issue continues.</p></section>';
      return;
    }
    const keptHeader = headerNode;
    const flashNode = content.querySelector('.portal-message');
    content.replaceChildren();
    if (flashNode) content.appendChild(flashNode);
    if (keptHeader) content.appendChild(keptHeader);
    selectedNodes.forEach(node => content.appendChild(node));

    if(!data.canConfigure && ['sla','allocation'].includes(sectionKey)){
      const notice=document.createElement('div');notice.className='portal-panel portal-sod-notice';notice.innerHTML='<strong>Central governance controls</strong><p class="portal-muted">SLA policy, global automatic-allocation rules and company-wide scheduled reports are controlled by the Managing Director. You can monitor exceptions and manage follow-ups within your authorized scope.</p>';
      content.querySelector('.portal-hr-welcome')?.after(notice);
      content.querySelectorAll('[data-save-sla],#leadAllocationForm').forEach(el=>{el.hidden=true;});content.querySelectorAll('[data-sla-target],[data-sla-escalation],[data-sla-enabled]').forEach(el=>el.disabled=true);
      const allocationSection=$('#leadAllocationForm',content)?.closest('section');if(allocationSection)allocationSection.querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
    }
    content.querySelectorAll('[data-save-sla]').forEach(btn=>btn.onclick=async()=>{const id=btn.dataset.saveSla;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-lead-sla-policy',statusName:btn.dataset.status,targetHours:Number(content.querySelector(`[data-sla-target="${id}"]`).value),escalationHours:Number(content.querySelector(`[data-sla-escalation="${id}"]`).value),isActive:content.querySelector(`[data-sla-enabled="${id}"]`).checked?1:0})});flash='SLA policy saved.';navigate(activeRoute);}catch(error){alert(error.message);}});
    const allocationForm=$('#leadAllocationForm',content);if(allocationForm){allocationForm.elements.targetRegionId.onchange=()=>{if(allocationForm.elements.targetRegionId.value!=='0')allocationForm.elements.targetBranchId.value='0';};allocationForm.elements.targetBranchId.onchange=()=>{if(allocationForm.elements.targetBranchId.value!=='0')allocationForm.elements.targetRegionId.value='0';};allocationForm.onsubmit=async e=>{e.preventDefault();const v=formData(allocationForm);const err=$('#allocationError',content);err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-lead-allocation-rule',...v,targetRegionId:Number(v.targetRegionId||0),targetBranchId:Number(v.targetBranchId||0),enabled:allocationForm.elements.enabled.checked?1:0})});flash='Automatic allocation rule saved.';navigate(activeRoute);}catch(error){err.textContent=error.message;}};}
    const reportForm=$('#leadReportScheduleForm',content);
    if(reportForm){
      const syncReportFields=()=>{const freq=reportForm.elements.frequency.value;reportForm.querySelector('[data-report-weekday-wrap]').hidden=freq!=='weekly';reportForm.querySelector('[data-report-monthday-wrap]').hidden=freq!=='monthly';const scope=reportForm.elements.scopeType.value;const scopeWrap=reportForm.querySelector('[data-report-scope-wrap]');scopeWrap.hidden=scope==='all';const scopeSelect=reportForm.elements.scopeId;[...scopeSelect.options].forEach(o=>{if(o.dataset.scopeKind)o.hidden=o.dataset.scopeKind!==scope;});if(scope==='all')scopeSelect.value='0';else if(!scopeSelect.selectedOptions[0]||scopeSelect.selectedOptions[0].dataset.scopeKind!==scope)scopeSelect.value='0';};
      reportForm.elements.frequency.onchange=syncReportFields;reportForm.elements.scopeType.onchange=syncReportFields;syncReportFields();
      reportForm.onreset=()=>{setTimeout(()=>{reportForm.dataset.id='';$('#leadReportSaveButton',content).textContent='Create report schedule';syncReportFields();},0);};
      reportForm.onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;const err=$('#leadReportScheduleError',content);err.textContent='';const payload={action:'lead-report-schedules',id:Number(f.dataset.id||0)||undefined,name:f.elements.name.value.trim(),frequency:f.elements.frequency.value,runTime:f.elements.runTime.value,dayOfWeek:Number(f.elements.dayOfWeek.value),dayOfMonth:Number(f.elements.dayOfMonth.value),outputFormat:f.elements.outputFormat.value,scopeType:f.elements.scopeType.value,scopeId:Number(String(f.elements.scopeId.value||'0').split(':').pop()||0),recipientEmails:f.elements.recipientEmails.value,enabled:f.elements.enabled.checked,reportTypes:[...f.querySelectorAll('input[name="reportTypes"]:checked')].map(x=>x.value)};try{await api('/api/portal',{method:'POST',body:JSON.stringify(payload)});flash='Scheduled management report configuration saved.';navigate(activeRoute);}catch(error){err.textContent=error.message;}};
      const findSchedule=id=>(reportData.schedules||[]).find(x=>Number(x.id)===Number(id));
      content.querySelectorAll('[data-report-edit]').forEach(btn=>btn.onclick=()=>{const x=findSchedule(btn.dataset.reportEdit);if(!x)return;reportForm.dataset.id=x.id;const f=reportForm;f.elements.name.value=x.name;f.elements.frequency.value=x.frequency;f.elements.runTime.value=String(x.run_time||'09:00').slice(0,5);f.elements.dayOfWeek.value=String(x.day_of_week);f.elements.dayOfMonth.value=String(x.day_of_month);f.elements.outputFormat.value=x.output_format;f.elements.scopeType.value=x.scope_type;f.elements.scopeId.value=x.scope_type==='all'?'0':`${x.scope_type}:${x.scope_id}`;f.elements.recipientEmails.value=x.recipient_emails||'';f.elements.enabled.checked=!!x.enabled;f.querySelectorAll('input[name="reportTypes"]').forEach(c=>c.checked=(x.report_types||[]).includes(c.value));$('#leadReportSaveButton',content).textContent='Update report schedule';syncReportFields();f.scrollIntoView({behavior:'smooth',block:'center'});});
      content.querySelectorAll('[data-report-toggle]').forEach(btn=>btn.onclick=async()=>{const x=findSchedule(btn.dataset.reportToggle);if(!x)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'lead-report-schedules',id:x.id,name:x.name,reportTypes:x.report_types,frequency:x.frequency,runTime:String(x.run_time).slice(0,5),dayOfWeek:Number(x.day_of_week),dayOfMonth:Number(x.day_of_month),outputFormat:x.output_format,scopeType:x.scope_type,scopeId:Number(x.scope_id||0),recipientEmails:x.recipient_emails||'',enabled:!x.enabled})});flash=x.enabled?'Report schedule paused.':'Report schedule enabled.';navigate(activeRoute);}catch(error){alert(error.message);}});
      content.querySelectorAll('[data-report-delete]').forEach(btn=>btn.onclick=async()=>{if(!(await showPortalActionDialog({title:'Delete report schedule',message:'Delete this report schedule? Its execution history will be retained.',confirmLabel:'Delete',tone:'danger'}))?.confirmed)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'lead-report-schedule-delete',id:Number(btn.dataset.reportDelete)})});flash='Report schedule deleted.';navigate(activeRoute);}catch(error){alert(error.message);}});
    }
    content.querySelectorAll('[data-alert-followup]').forEach(btn=>btn.onclick=async()=>{const due=await showPortalInputDialog({title:'Create follow-up',message:'Choose when the follow-up is due.',label:'Follow-up date and time',type:'datetime-local',required:true,confirmLabel:'Continue'});if(!due)return;const note=await showPortalInputDialog({title:'Follow-up action',message:'Describe the customer follow-up action.',label:'Action',value:'Call customer regarding SLA-breached application',required:true,confirmLabel:'Continue'});if(!note)return;const candidates=data.employees||[];const defaultOwner=candidates.some(x=>Number(x.id)===Number(btn.dataset.owner))?Number(btn.dataset.owner):Number(candidates[0]?.id||0);const assigneeChoice=candidates.length?await showPortalInputDialog({title:'Assign follow-up',message:'Assign to employee: '+candidates.map(x=>`${x.id} - ${x.full_name}`).join(', '),label:'Employee ID',type:'number',value:String(defaultOwner),required:true,confirmLabel:'Create follow-up'}):String(defaultOwner);if(!assigneeChoice)return;const dueUtc=new Date(due).toISOString().slice(0,16);try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'create-lead-followup',referenceNumber:btn.dataset.alertFollowup,dueAt:dueUtc,note,employeeId:Number(assigneeChoice)})});flash='Follow-up created for '+btn.dataset.alertFollowup+'.';navigate(activeRoute);}catch(error){alert(error.message);}});
    content.querySelectorAll('[data-resolve-alert]').forEach(btn=>btn.onclick=async()=>{try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'resolve-lead-alert',id:Number(btn.dataset.resolveAlert)})});flash='Management exception resolved.';navigate(activeRoute);}catch(error){alert(error.message);}});
  }

  async function renderManagementFollowups(content) {
    const data=await api('/api/portal?action=management-followups');
    const counts=data.counts||{};const rows=data.followups||[];
    const statusLabel=x=>Number(x.is_overdue)&&x.status!=='Resolved'?'Overdue':x.status;
    const badge=x=>{const st=statusLabel(x);const cls=st==='Resolved'?'success':st==='Overdue'?'danger':st==='Open'?'warning':st==='Response Submitted'?'info':'neutral';return `<span class="portal-hr-status ${cls}">${esc(st)}</span>`;};
    const chartStatuses=[['Open',Number(counts.open||0)],['Acknowledged',Number(counts.acknowledged||0)],['In Progress',Number(counts.inProgress||0)],['Response Submitted',Number(counts.responseSubmitted||0)],['Overdue',Number(counts.overdue||0)],['Resolved',Number(counts.resolved||0)]];
    const chartMax=Math.max(1,...chartStatuses.map(x=>x[1]));
    const monthLabels=[];for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;monthLabels.push({key,label:d.toLocaleDateString('en-IN',{month:'short'})});}
    const monthly=monthLabels.map(m=>({...m,count:rows.filter(x=>String(x.created_at||'').slice(0,7)===m.key).length}));const monthMax=Math.max(1,...monthly.map(x=>x.count));
    const avgAge=rows.length?Math.round(rows.reduce((sum,x)=>sum+Math.max(0,(Date.now()-new Date(x.created_at||Date.now()).getTime())/86400000),0)/rows.length):0;
    content.innerHTML=takeFlash()+`<div class="portal-hr-welcome"><div><span class="portal-eyebrow">OPERATIONS MONITOR</span><h2>${data.canManage?'Management Follow-ups':'My Management Follow-ups'}</h2><p>${data.canManage?'Monitor acknowledgement, progress, overdue actions and closure quality in one operational dashboard.':'Track management instructions assigned to you and submit progress updates.'}</p></div><div class="portal-actions">${data.canManage?'<button class="portal-button" type="button" data-view="lead-inventory">Lead Inventory</button><button class="portal-button" type="button" data-view="lead-sla">Lead Operations</button>':''}</div></div>
      <div class="portal-grafana-dashboard"><section class="portal-grafana-panel portal-grafana-status-panel"><div class="portal-grafana-panel-head"><div><span>STATUS DISTRIBUTION</span><h3>Work queue by state</h3></div><small>Current snapshot</small></div><div class="portal-grafana-bars">${chartStatuses.map(([label,value])=>`<div class="portal-grafana-bar-row"><span>${esc(label)}</span><div class="portal-grafana-track"><i class="status-${label.toLowerCase().replace(/\s+/g,'-')}" style="width:${Math.round(value/chartMax*100)}%"></i></div><b>${value}</b></div>`).join('')}</div></section>
      <section class="portal-grafana-panel"><div class="portal-grafana-panel-head"><div><span>INCOMING WORK</span><h3>Instructions created · 6 months</h3></div><small>Monthly volume</small></div><div class="portal-grafana-columns">${monthly.map(m=>`<div class="portal-grafana-column-wrap"><b>${m.count}</b><div class="portal-grafana-column-track"><i style="height:${Math.max(m.count?6:0,Math.round(m.count/monthMax*100))}%"></i></div><span>${esc(m.label)}</span></div>`).join('')}</div></section>
      <section class="portal-grafana-panel portal-grafana-summary-panel"><div class="portal-grafana-panel-head"><div><span>QUEUE HEALTH</span><h3>Attention required</h3></div></div><div class="portal-grafana-health-grid"><div><span>Overdue</span><strong class="is-alert">${Number(counts.overdue||0)}</strong><small>Needs follow-up</small></div><div><span>Awaiting response</span><strong>${Number(counts.open||0)+Number(counts.acknowledged||0)+Number(counts.inProgress||0)}</strong><small>Open work items</small></div><div><span>Average age</span><strong>${avgAge}<em> days</em></strong><small>Based on current register</small></div><div><span>Resolved</span><strong class="is-good">${Number(counts.resolved||0)}</strong><small>Closed items</small></div></div></section></div>
      <section class="portal-panel"><div class="portal-panel-head"><div><h2>Follow-up register</h2><p class="portal-muted">Every instruction is retained with its employee response and resolution history.</p></div><select class="portal-select" id="managementFollowupFilter"><option value="">All statuses</option><option>Open</option><option>Acknowledged</option><option>In Progress</option><option>Response Submitted</option><option>Resolved</option></select></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Sent</th><th>Application</th><th>Employee</th><th>Instruction</th><th>Employee response</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(fmt(x.created_at))}</td><td><strong>${esc(x.reference_number)}</strong><small class="portal-table-sub">${esc(x.customer_name||'')}</small></td><td>${esc(x.employee_name)}</td><td>${esc(x.message)}</td><td>${esc(x.response_text||'Awaiting response')}</td><td>${badge(x)}</td><td>${data.canManage?(x.status!=='Resolved'?`<button class="portal-button portal-button-quiet" type="button" data-resolve-management-followup="${Number(x.id)}">Resolve</button>`:'—'):(x.status==='Open'?`<button class="portal-button portal-button-quiet" data-followup-action="acknowledge" data-followup-id="${Number(x.id)}">Acknowledge</button>`:x.status==='Acknowledged'?`<button class="portal-button portal-button-quiet" data-followup-action="progress" data-followup-id="${Number(x.id)}">Start work</button>`:x.status==='Resolved'?'Closed':`<button class="portal-button portal-button-quiet" data-followup-action="respond" data-followup-id="${Number(x.id)}">Submit response</button>`)}</td></tr>`).join('')||'<tr><td colspan="7" class="portal-empty">No management follow-ups found.</td></tr>'}</tbody></table></div></section>`;
    const filter=content.querySelector('#managementFollowupFilter');filter.onchange=()=>{const value=filter.value;content.querySelectorAll('tbody tr').forEach(row=>{row.hidden=!!value&&!row.cells[5]?.textContent.includes(value);});};
    content.querySelectorAll('[data-followup-action]').forEach(btn=>btn.onclick=async()=>{try{let response='';if(btn.dataset.followupAction==='respond'){response=await showPortalInputDialog({title:'Progress update',message:'Enter your progress update for management.',label:'Update',required:true,confirmLabel:'Submit update'})||'';if(!response.trim())return;}await api('/api/portal',{method:'POST',body:JSON.stringify({action:'update-management-followup',id:Number(btn.dataset.followupId),operation:btn.dataset.followupAction,response})});flash='Your follow-up has been updated.';navigate('management-followups');}catch(error){alert(error.message);}});
    content.querySelectorAll('[data-resolve-management-followup]').forEach(btn=>btn.onclick=async()=>{const note=await showPortalInputDialog({title:'Resolve follow-up',message:'Add a resolution note.',label:'Resolution note',value:'Verified by management',confirmLabel:'Resolve'});if(note===null)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'update-management-followup',id:Number(btn.dataset.resolveManagementFollowup),operation:'resolve',response:note})});flash='Management follow-up resolved.';navigate('management-followups');}catch(error){alert(error.message);}});
  }

  async function renderLeadFollowups(content) {
    if (!['employee','admin'].includes(role)) { content.innerHTML=panel('Access restricted','<p class="portal-muted">Lead follow-ups are available to staff.</p>'); return; }
    const data=await api('/api/portal?action=lead-followups');
    content.innerHTML=takeFlash()+`<div class="portal-hr-welcome"><div><span class="portal-eyebrow">CUSTOMER ENGAGEMENT</span><h2>Lead Follow-ups &amp; Reminders</h2><p>Enter an application reference to automatically retrieve its current assigned employee. Schedule the reminder for that owner.</p></div><button class="portal-button" type="button" data-view="lead-inventory">Lead Inventory →</button></div><section class="portal-panel"><h2>Create customer follow-up</h2><form id="leadFollowupForm" class="portal-form"><div class="portal-form-grid"><label>Application reference<input class="portal-input" name="referenceNumber" id="leadFollowupReference" required placeholder="SFSL2026000001" autocomplete="off"></label><label>Assigned to<input class="portal-input" id="leadFollowupAssignedTo" value="Enter an application reference" readonly><input type="hidden" name="employeeId" id="leadFollowupEmployeeId"></label><label>Reminder date and time<input class="portal-input" type="datetime-local" name="dueAt" required></label></div><p class="portal-muted" id="leadFollowupLookupStatus" aria-live="polite">The assigned employee will be populated automatically.</p><label>Follow-up action<textarea class="portal-textarea" name="note" rows="2" maxlength="1000" required placeholder="Call customer to confirm pending documents…"></textarea></label><p class="form-error" id="leadFollowupError" role="alert"></p><button class="portal-button primary" type="submit">Schedule reminder</button></form></section><section class="portal-panel"><div class="portal-panel-head"><div><h2>Follow-up register</h2><p class="portal-muted">Pending reminders are notified automatically at the scheduled time.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Due</th><th>Lead</th><th>Owner</th><th>Action</th><th>Status</th><th></th></tr></thead><tbody>${(data.followups||[]).map(x=>`<tr><td>${esc(fmt(x.due_at))}</td><td><strong>${esc(x.reference_number)}</strong><small class="portal-table-sub">${esc(x.customer_name)}</small></td><td>${esc(x.employee_name)}</td><td>${esc(x.note)}</td><td>${esc(x.status)}</td><td>${x.status==='Pending'?`<button class="portal-button portal-button-quiet" data-complete-followup="${Number(x.id)}" type="button">Mark completed</button>`:''}</td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No follow-up reminders yet.</td></tr>'}</tbody></table></div></section>`;
    const referenceInput=$('#leadFollowupReference',content),assignedInput=$('#leadFollowupAssignedTo',content),employeeIdInput=$('#leadFollowupEmployeeId',content),lookupStatus=$('#leadFollowupLookupStatus',content);let lookupTimer=null,lastLookup='';
    const lookupLead=async()=>{const ref=referenceInput.value.trim();if(!ref){assignedInput.value='Enter an application reference';employeeIdInput.value='';lookupStatus.textContent='The assigned employee will be populated automatically.';lastLookup='';return;}if(ref===lastLookup)return;assignedInput.value='Looking up…';lookupStatus.textContent='Checking application and access scope…';employeeIdInput.value='';try{const result=await api('/api/portal?action=lead-followup-application&reference='+encodeURIComponent(ref));const app=result.application;assignedInput.value=app.assigned_employee_name||'Unassigned';employeeIdInput.value=Number(app.assigned_employee_id||0);lookupStatus.textContent=app.assigned_employee_id?`Application found · ${app.status}. Assigned owner confirmed.`:'Application found, but no employee is assigned. Assign an owner before creating a follow-up.';lastLookup=ref;}catch(err){assignedInput.value='Not found';lookupStatus.textContent=err.message;lastLookup='';}};
    referenceInput.addEventListener('input',()=>{clearTimeout(lookupTimer);lastLookup='';employeeIdInput.value='';assignedInput.value='';lookupStatus.textContent='Searching application…';lookupTimer=setTimeout(lookupLead,350);});referenceInput.addEventListener('change',lookupLead);referenceInput.addEventListener('blur',lookupLead);
    $('#leadFollowupForm',content).onsubmit=async e=>{e.preventDefault();const error=$('#leadFollowupError',content);error.textContent='';try{if(!employeeIdInput.value){await lookupLead();}if(!employeeIdInput.value)throw new Error('A valid application with an assigned employee is required.');const values=formData(e.currentTarget);values.dueAt=new Date(values.dueAt).toISOString().slice(0,16);values.employeeId=Number(employeeIdInput.value);await api('/api/portal',{method:'POST',body:JSON.stringify({action:'create-lead-followup',...values})});flash='Customer follow-up reminder scheduled for '+assignedInput.value+'.';navigate('lead-followups');}catch(err){error.textContent=err.message;}};
        content.querySelectorAll('[data-complete-followup]').forEach(btn=>btn.onclick=async()=>{try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'complete-lead-followup',id:Number(btn.dataset.completeFollowup)})});flash='Follow-up marked completed.';navigate('lead-followups');}catch(error){alert(error.message);}});
  }

  async function renderLeadInventory(content) {
    if (!(role === 'admin' || ['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation))) {
      content.innerHTML = panel('Access restricted','<p class="portal-muted">Lead Inventory is available to Managing Director, Regional Manager and Branch Manager.</p>');
      return;
    }
    const state={page:1,pageSize:25,region:'',branch:'',status:'',from:'',to:''};
    const statuses=['Submitted','Assigned','Under Review','In Progress','Documents Required','Awaiting Customer','Verification','On Hold','Processing','Forwarded to Lender','With Bank','Approved','Agreement Pending','Disbursal in Progress','Disbursed','Rejected','Withdrawn','Closed'];
    content.innerHTML=`<div class="portal-lead-inventory-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">PORTFOLIO OPERATIONS</span><h2>Lead Inventory</h2><p>${role==='admin'||user?.designation==='Managing Director'?'Explore applications across all regions and branches.':user?.designation==='Regional Manager'?'Review and allocate applications across branches in your assigned region.':'Review and allocate applications within your assigned branch.'} Filter, review and export the matching lead set in your authorized scope.</p></div></div>
      <section class="portal-panel portal-lead-inventory"><div class="portal-panel-head"><div><h2>All leads</h2><p class="portal-muted" id="leadInventorySummary">Loading portfolio…</p></div><div class="portal-actions"><button class="portal-button" type="button" id="leadExportXlsx">Download Excel</button><button class="portal-button" type="button" id="leadExportPdf">Download PDF</button></div></div>
      <p class="portal-muted" id="leadInventoryFeedback" role="status" aria-live="polite"></p><div class="portal-toolbar portal-lead-inventory-filters"><label>Region<select class="portal-select" id="liRegion"><option value="">All regions</option></select></label><label>Branch<select class="portal-select" id="liBranch"><option value="">All branches</option></select></label><label>Status<select class="portal-select" id="liStatus"><option value="">All statuses</option>${statuses.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><label>From date<input class="portal-input" id="liFrom" type="date"></label><label>To date<input class="portal-input" id="liTo" type="date"></label><button class="portal-button" id="liApply" type="button">Apply filters</button><button class="portal-button" id="liReset" type="button">Reset</button></div>
      <div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Reference</th><th>Applicant</th><th>Product</th><th>Region</th><th>Branch</th><th>Assigned to</th><th>Source</th><th>Status</th><th>SLA due</th><th>Submitted</th><th>Action</th></tr></thead><tbody id="leadInventoryRows"><tr><td colspan="11" class="portal-empty">Loading leads…</td></tr></tbody></table></div>
      <div class="portal-pagination" id="leadInventoryPagination"></div></section>
      <div class="portal-modal-backdrop" id="leadBreachFollowupModal" hidden aria-hidden="true"><section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="leadBreachFollowupTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">SLA BREACH ESCALATION</span><h2 id="leadBreachFollowupTitle">Employee follow-up</h2><p class="portal-muted">Application and ownership details are read-only. Send an instruction to the assigned employee.</p></div><button class="portal-icon-button" type="button" id="closeLeadBreachFollowup" aria-label="Close">×</button></div><form id="leadBreachFollowupForm" class="portal-form"><div class="portal-form-grid"><label>Application number<input class="portal-input" id="breachFollowupReference" readonly></label><label>Assigned to<input class="portal-input" id="breachFollowupEmployee" readonly></label><label>Current status<input class="portal-input" id="breachFollowupStatus" readonly></label><label>Breach status<input class="portal-input" value="SLA BREACHED" readonly></label></div><label>Reason / requested action<input class="portal-input" id="breachFollowupReason" readonly></label><label>Message to employee<textarea class="portal-textarea" id="breachFollowupMessage" rows="4" maxlength="1500" required placeholder="Enter the action required from the assigned employee…"></textarea></label><p class="form-error" id="breachFollowupError" role="alert"></p><div class="portal-actions"><button class="portal-button" type="button" id="cancelLeadBreachFollowup">Cancel</button><button class="portal-button primary" type="submit">Send notification</button></div></form></section></div></div>`;
    const $id=id=>document.getElementById(id);
    let regions=[],branches=[];
    const query=()=>new URLSearchParams({page:String(state.page),pageSize:String(state.pageSize),regionId:state.region,branchId:state.branch,status:state.status,from:state.from,to:state.to}).toString();
    const load=async()=>{
      $id('leadInventoryRows').innerHTML='<tr><td colspan="11" class="portal-empty">Loading leads…</td></tr>';
      try{
        const data=await api('/api/portal?action=lead-inventory&'+query());
        regions=data.regions||regions;branches=data.branches||branches;
        if(!$id('liRegion').dataset.ready){$id('liRegion').innerHTML='<option value="">All regions</option>'+regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('');$id('liRegion').dataset.ready='1';}
        if(!$id('liBranch').dataset.ready){$id('liBranch').innerHTML='<option value="">All branches</option>'+branches.map(x=>`<option value="${Number(x.id)}" data-region="${Number(x.region_id||0)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('');$id('liBranch').dataset.ready='1';}
        $id('leadInventorySummary').textContent=`${Number(data.total||0).toLocaleString('en-IN')} leads · Page ${data.page} of ${Math.max(1,data.totalPages)}`;
        $id('leadInventoryRows').innerHTML=data.rows.length?data.rows.map(a=>`<tr><td>${esc(a.reference_number||'—')}</td><td>${esc(a.customer_name||'—')}</td><td>${esc(a.product_name||a.application_type||'—')}</td><td>${esc(a.region_name||'Unassigned')}</td><td>${esc(a.branch_name||'Unassigned')}</td><td>${esc(a.assigned_employee_name||'Unassigned')}</td><td>${esc(a.lead_source||'Unknown')}</td><td><span class="portal-status">${esc(a.status||'—')}</span>${a.lost_reason?`<small class="portal-table-sub">${esc(a.lost_reason)}</small>`:''}</td><td>${esc(a.sla_due_at?fmt(a.sla_due_at):'—')}${a.sla_breached_at?'<small class="portal-table-sub portal-text-danger">Breached</small>':''}</td><td>${esc(a.submitted_at?new Date(a.submitted_at).toLocaleDateString('en-IN'):'—')}</td><td>${a.sla_breached_at&&a.assigned_employee_id?`<button class="portal-button portal-button-quiet" type="button" data-breach-followup="${esc(a.reference_number)}" data-owner="${Number(a.assigned_employee_id||0)}" data-owner-name="${esc(a.assigned_employee_name||'Unassigned')}" data-status="${esc(a.status||'')}" data-due="${esc(a.sla_due_at||'')}" data-reason="${esc(a.sla_breach_reason||'SLA target exceeded for the current application stage.')}">Follow up</button>`:a.sla_breached_at?'Owner required':'—'}</td></tr>`).join(''):'<tr><td colspan="11" class="portal-empty">No leads match the selected filters.</td></tr>';
        $id('leadInventoryPagination').innerHTML=`<span>Showing ${data.total?((data.page-1)*data.pageSize+1):0}–${Math.min(data.page*data.pageSize,data.total)} of ${data.total}</span><div><button class="portal-button" id="liPrev" type="button" ${data.page<=1?'disabled':''}>Previous</button><button class="portal-button" id="liNext" type="button" ${data.page>=data.totalPages?'disabled':''}>Next</button></div>`;
        if($id('liPrev'))$id('liPrev').onclick=()=>{state.page--;load();};if($id('liNext'))$id('liNext').onclick=()=>{state.page++;load();};
      }catch(e){$id('leadInventoryRows').innerHTML=`<tr><td colspan="11" class="portal-empty">${esc(e.message)}</td></tr>`;}
    };
    const breachModal=$id('leadBreachFollowupModal');
    let breachFollowupOpener=null;
    const closeBreachModal=()=>{breachModal.hidden=true;breachModal.setAttribute('aria-hidden','true');document.body.classList.remove('portal-modal-open');$id('breachFollowupMessage').value='';$id('breachFollowupError').textContent='';if(breachFollowupOpener?.isConnected)breachFollowupOpener.focus();};
    const openBreachFollowup=button=>{const ref=button.dataset.breachFollowup,owner=button.dataset.ownerName||'Unassigned',status=button.dataset.status||'—',due=button.dataset.due?fmt(button.dataset.due):'Not recorded';if(!ref)return;breachFollowupOpener=button;$id('breachFollowupReference').value=ref;$id('breachFollowupEmployee').value=owner;$id('breachFollowupStatus').value=status;$id('breachFollowupReason').value=button.dataset.reason||`SLA breached for stage “${status}”. SLA due: ${due}. Please review the delay and take immediate action.`;$id('breachFollowupMessage').value=`Please review the SLA breach for application ${ref}, update the customer and take immediate action. ${status} stage was due by ${due}.`;$id('leadBreachFollowupForm').dataset.reference=ref;breachModal.hidden=false;breachModal.setAttribute('aria-hidden','false');document.body.classList.add('portal-modal-open');requestAnimationFrame(()=>$id('breachFollowupMessage').focus());};
    // Delegate clicks from the stable inventory container so actions continue working after every filter/page refresh.
    content.addEventListener('click',event=>{const button=event.target.closest('[data-breach-followup]');if(button&&content.contains(button)){event.preventDefault();openBreachFollowup(button);return;}if(event.target===breachModal)closeBreachModal();if(event.target.closest('#closeLeadBreachFollowup,#cancelLeadBreachFollowup'))closeBreachModal();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!breachModal.hidden)closeBreachModal();});
    $id('leadBreachFollowupForm').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]'),error=$id('breachFollowupError');error.textContent='';button.disabled=true;const originalLabel=button.textContent;button.textContent='Sending…';try{const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'send-lead-followup-message',referenceNumber:form.dataset.reference,message:$id('breachFollowupMessage').value.trim()})});closeBreachModal();$id('leadInventoryFeedback').innerHTML=`Follow-up #${result.followupId} recorded and sent to ${esc(result.employeeName)}. <a href="#management-followups" data-view="management-followups">View Open Follow-ups</a>`;}catch(err){error.textContent=err.message;}finally{button.disabled=false;button.textContent=originalLabel;}};
    const syncBranches=()=>{const region=$id('liRegion').value;Array.from($id('liBranch').options).forEach(o=>{if(o.value)o.hidden=!!region&&o.dataset.region!==region;});if($id('liBranch').selectedOptions[0]?.hidden)$id('liBranch').value='';};
    $id('liRegion').onchange=syncBranches;
    $id('liApply').onclick=()=>{state.region=$id('liRegion').value;state.branch=$id('liBranch').value;state.status=$id('liStatus').value;state.from=$id('liFrom').value;state.to=$id('liTo').value;state.page=1;load();};
    $id('liReset').onclick=()=>{['liRegion','liBranch','liStatus','liFrom','liTo'].forEach(id=>$id(id).value='');syncBranches();state.region=state.branch=state.status=state.from=state.to='';state.page=1;load();};
    const exportFile=format=>{const params=new URLSearchParams({format,regionId:state.region,branchId:state.branch,status:state.status,from:state.from,to:state.to});window.location.href='/api/portal?action=lead-inventory-export&'+params.toString();};
    $id('leadExportXlsx').onclick=()=>exportFile('xlsx');$id('leadExportPdf').onclick=()=>exportFile('pdf');
    await load();
  }

  /* ---------- Support ---------- */
  async function renderQueries(content) {
    const body = await api('/api/portal?action=queries');
    const queries = body.queries || [];
    const isCustomer = role === 'customer';
    let orgFilters={regions:[],branches:[]};if(!isCustomer&&(role==='admin'||user?.designation==='Managing Director'||isHrUser()||user?.designation==='Regional Manager'||user?.designation==='Branch Manager')){try{orgFilters=await api('/api/portal?action=org-directory');}catch(_){}}
    const isRequestAnalytics=currentView==='request-analytics';
    const requestAnalyticsCharts = list => {
      const statuses=['Open','In Progress','Waiting for Customer','Resolved','Closed'];
      const total=list.length, open=list.filter(q=>['Open','In Progress'].includes(q.status)).length, waiting=list.filter(q=>q.status==='Waiting for Customer').length, closed=list.filter(q=>['Resolved','Closed'].includes(q.status)).length;
      const months=Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-(5-i));const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return {key,label:d.toLocaleDateString('en-IN',{month:'short'}),count:list.filter(q=>String(q.created_at||'').slice(0,7)===key).length};});
      const maxMonth=Math.max(1,...months.map(x=>x.count));
      const points=months.map((x,i)=>`${18+i*484/(months.length-1)},${142-(x.count/maxMonth)*112}`).join(' ');
      const statusCounts=[{status:'Open / in progress',count:open},{status:'Waiting for customer',count:waiting},{status:'Resolved / closed',count:closed}];
      const openPct=Math.round(open/Math.max(1,total)*100),closedPct=Math.round(closed/Math.max(1,total)*100),waitingPct=Math.round(waiting/Math.max(1,total)*100);
      return `<section class="portal-exec-chart-grid portal-request-exec-chart-grid">
        <article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Request volume by month</h2><p class="portal-muted">Requests created in the last six months</p></div></div><div class="portal-request-volume-chart">${months.map(x=>`<div class="portal-request-volume-column" title="${x.count} requests in ${x.label}"><strong>${x.count}</strong><i style="height:${Math.max(4,x.count/maxMonth*100)}%"></i><small>${esc(x.label)}</small></div>`).join('')}</div><div class="portal-exec-legend"><span><i class="active"></i>Support requests</span></div></article>
        <article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Request trend</h2><p class="portal-muted">Monthly submission pattern</p></div></div><svg class="portal-exec-line-svg portal-request-line-svg" viewBox="0 0 520 160" role="img" aria-label="Monthly support request trend"><line x1="18" y1="142" x2="502" y2="142"/><line x1="18" y1="88" x2="502" y2="88"/><line x1="18" y1="34" x2="502" y2="34"/><polyline points="${points}"/>${months.map((x,i)=>{const xx=18+i*484/(months.length-1),yy=142-(x.count/maxMonth)*112;return `<circle cx="${xx}" cy="${yy}" r="3.5"><title>${esc(x.label)}: ${x.count} requests</title></circle>`;}).join('')}</svg><div class="portal-exec-axis-labels">${months.map(x=>`<span>${esc(x.label)}</span>`).join('')}</div></article>
        <article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Request status mix</h2><p class="portal-muted">Current workflow distribution</p></div></div><div class="portal-exec-donut-wrap"><div class="portal-exec-donut portal-request-donut" style="--approved:${total?closed/total*100:0}%;--rejected:${total?waiting/total*100:0}%"><div><strong>${total}</strong><small>Requests</small></div></div><div class="portal-exec-legend vertical">${statusCounts.map((x,i)=>`<span><i class="${['active','rejected','approved'][i]}"></i>${esc(x.status)} <b>${x.count}</b></span>`).join('')}</div></div></article>
        <article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Request health indicators</h2><p class="portal-muted">Share of requests in each key workflow group</p></div></div><div class="portal-exec-progress-list"><div><span>Open / in progress</span><strong>${openPct}%</strong><i><b style="width:${openPct}%"></b></i></div><div><span>Waiting for customer</span><strong>${waitingPct}%</strong><i><b style="width:${waitingPct}%"></b></i></div><div><span>Resolved / closed</span><strong>${closedPct}%</strong><i><b style="width:${closedPct}%"></b></i></div></div></article>
      </section>`;
    };

    content.innerHTML = takeFlash() + (isRequestAnalytics ? `<div class="portal-hr-welcome"><div><span class="portal-eyebrow">APPLICATION INTELLIGENCE</span><h2>Request Analytics &amp; Status Overview</h2><p>Filter customer support requests by region, branch, status and submission dates. Charts and records follow the same selection.</p></div><button class="portal-button" type="button" data-view="application-analytics">← Leads Analytics</button></div>` : '') + (isCustomer ? `
      <section class="portal-support-hero">
        <div>
          <p class="portal-eyebrow">Support</p>
          <h2>How can we help?</h2>
          <p>Chat with Sobhi for quick help, or send a request to our team.</p>
        </div>
        <div class="portal-actions">
          <button class="portal-button primary" type="button" data-open-chat>Chat with Sobhi</button>
          <button class="portal-button" type="button" data-go="new-query">+ New request</button>
        </div>
      </section>` : '') + (isRequestAnalytics ? `<section class="portal-request-analytics"><div class="portal-request-metrics">${[['total','Total requests',queries.length],['open','Open',queries.filter(q=>['Open','In Progress'].includes(q.status)).length],['waiting','Waiting for customer',queries.filter(q=>q.status==='Waiting for Customer').length],['closed','Resolved / closed',queries.filter(q=>['Resolved','Closed'].includes(q.status)).length]].map(([key,label,count])=>`<article data-request-metric="${key}"><span>${label}</span><strong>${count}</strong></article>`).join('')}</div><div id="requestAnalyticsCharts">${requestAnalyticsCharts(queries)}</div></section>` : '') + `
      <section class="portal-panel">
        <div class="portal-panel-head">
          <h2>${isCustomer ? 'Your support requests' : isRequestAnalytics?'Request Analytics':'Support requests'}</h2>
          ${!isCustomer && !isRequestAnalytics ? '<button class="portal-button primary" type="button" data-go="new-query">+ New request</button>' : ''}
        </div>
        <div class="portal-toolbar portal-query-filters"><input class="portal-input" id="querySearch" placeholder="Search reference, subject or application" aria-label="Search enquiries">${isRequestAnalytics?`<select class="portal-select" id="queryRegion"><option value="all">All regions</option>${(orgFilters.regions||[]).map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select><select class="portal-select" id="queryBranch"><option value="all">All branches</option>${(orgFilters.branches||[]).map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select>`:''}<select class="portal-select" id="queryStatus" aria-label="Filter enquiries by status"><option value="">Status: Any</option><option>Open</option><option>In Progress</option><option>Waiting for Customer</option><option>Resolved</option><option>Closed</option></select><label class="portal-date-filter">From <input class="portal-input" id="queryFrom" type="date"></label><label class="portal-date-filter">To <input class="portal-input" id="queryTo" type="date"></label></div>
        <div class="portal-table-wrap">
          <table class="portal-table">
            <thead><tr><th>Reference</th><th>Subject</th><th>Application</th><th>Status</th><th>Updated</th>${isRequestAnalytics?'':'<th>Action</th>'}</tr></thead>
            <tbody>${queries.length ? queries.map(query => `
              <tr class="portal-query-row" data-query-row="${query.id}" tabindex="0" aria-label="Open conversation ${esc(query.reference_number)}">
                <td><span class="portal-reference-inline"><button type="button" class="portal-reference-link" data-query="${Number(query.id)}">${esc(query.reference_number)}</button>${copyControl(query.reference_number)}</span></td>
                <td><span class="portal-query-subject">${esc(query.subject)}</span></td>
                <td>${esc(query.application_reference || '—')}</td>
                <td><span class="status-pill">${esc(query.status)}</span></td>
                <td>${esc(fmt(query.updated_at))}</td>
                
              </tr>`).join('')
              : `<tr><td colspan="${isRequestAnalytics?5:6}" class="portal-empty">
                  <p>No support requests yet.</p>
                  <span class="portal-muted">Select New request whenever you need help.</span>
                </td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`;

    const applyQueryFilters=()=>{const term=($('#querySearch',content)?.value||'').trim().toLowerCase(),status=$('#queryStatus',content)?.value||'',from=$('#queryFrom',content)?.value||'',to=$('#queryTo',content)?.value||'',region=$('#queryRegion',content)?.value||'all',branch=$('#queryBranch',content)?.value||'all';$$('[data-query-row]',content).forEach(row=>{const raw=queries.find(q=>Number(q.id)===Number(row.dataset.queryRow))||{};const day=String((isRequestAnalytics?raw.created_at:raw.updated_at)||'').slice(0,10);row.hidden=!!((term&&!row.textContent.toLowerCase().includes(term))||(status&&row.querySelector('.status-pill')?.textContent!==status)||(from&&day<from)||(to&&day>to)||(region!=='all'&&String(raw.region_id||'')!==region)||(branch!=='all'&&String(raw.branch_id||'')!==branch));});if(isRequestAnalytics){const visible=$$('[data-query-row]',content).filter(row=>!row.hidden).map(row=>queries.find(q=>Number(q.id)===Number(row.dataset.queryRow))).filter(Boolean);const values={total:visible.length,open:visible.filter(q=>['Open','In Progress'].includes(q.status)).length,waiting:visible.filter(q=>q.status==='Waiting for Customer').length,closed:visible.filter(q=>['Resolved','Closed'].includes(q.status)).length};Object.entries(values).forEach(([key,value])=>{const node=$(`[data-request-metric="${key}"] strong`,content);if(node)node.textContent=String(value);});const chartHost=$('#requestAnalyticsCharts',content);if(chartHost)chartHost.innerHTML=requestAnalyticsCharts(visible);}};
    ['querySearch','queryStatus','queryFrom','queryTo','queryRegion','queryBranch'].forEach(id=>$('#'+id,content)?.addEventListener(id==='querySearch'?'input':'change',applyQueryFilters));
    $$('[data-go]', content).forEach(button => {
      button.onclick = () => navigate(button.dataset.go);
    });
    $$('[data-query]', content).forEach(button => {
      button.onclick = event => { event.stopPropagation(); queryDetail(Number(button.dataset.query)); };
    });
    $$('[data-query-row]', content).forEach(row => {
      const openConversation = () => queryDetail(Number(row.dataset.queryRow));
      row.addEventListener('click', event => { if (!event.target.closest('button,a,input,select,textarea')) openConversation(); });
      row.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target === row) { event.preventDefault(); openConversation(); } });
    });
  }

  async function renderNewQuery(content) {
    const applicationBody = role === 'customer' ? await api('/api/portal?action=applications') : { applications: [] };
    const customerApplications = applicationBody.applications || [];
    content.innerHTML = panel('New support request', `
      <p class="portal-form-note"><span class="portal-form-note-icon" aria-hidden="true">ⓘ</span><span>Choose the type of assistance you need. Linking an application helps our team assist you more effectively.</span></p>
      <form class="portal-form" id="newQuery">
        <label>Subject<input class="portal-input" name="subject" required maxlength="180" placeholder="Briefly describe your request"></label>
        <label>Category
          <select class="portal-select" name="category" id="newQueryCategory" required>
            <option value="Application status">Application status</option>
            <option value="Documents & Verification">Documents &amp; Verification</option>
            <option value="Eligibility & Loan Details">Eligibility &amp; Loan Details</option>
            <option value="EMI & Repayment">EMI &amp; Repayment</option>
            <option value="Disbursement">Disbursement</option>
            <option value="Insurance & Claims">Insurance &amp; Claims</option>
            <option value="Technical Support">Technical Support</option>
            <option value="Complaint & Feedback">Complaint &amp; Feedback</option>
            <option value="General Enquiry">General Enquiry</option>
          </select>
        </label>
        <label id="newQueryApplicationGroup">Related application
          <select class="portal-select" name="applicationId" id="newQueryApplication">
            <option value="">General Enquiry</option>
            ${customerApplications.map(app => `<option value="${Number(app.id)}">${esc(app.reference_number)} — ${esc(app.product_name || (app.application_type === 'insurance' ? 'Insurance' : 'Loan'))} (${esc(app.status)})</option>`).join('')}
          </select>
          <small class="portal-form-note portal-form-note-inline"><span class="portal-form-note-icon" aria-hidden="true">ⓘ</span><span>Only applications linked to your account are shown. To upload a document, open the relevant application and use its document section.</span></small>
        </label>
        <label>Message<textarea class="portal-textarea" name="message" rows="4" required maxlength="10000" placeholder="Tell us what you need help with…"></textarea></label>
        <button class="portal-button primary" type="submit">Submit request</button>
        <p id="queryError" class="form-error" role="alert"></p>
      </form>`);

    $('#newQuery').onsubmit = async event => {
      event.preventDefault();
      try {
        const result = await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'create-query', ...formData(event.currentTarget) }) });
        content.innerHTML = panel('Request created', `
          <p class="portal-message">Your reference is <strong>${esc(result.referenceNumber)}</strong>. You can follow replies in your support requests.</p>
          <div class="portal-actions">
            <button class="portal-button primary" type="button" data-go="${role === 'customer' ? 'support' : 'queries'}">View support requests</button>
            ${role !== 'customer' ? '<button class="portal-button" type="button" data-go="queries">Back to support requests</button>' : ''}
          </div>`);
        $$('[data-go]', content).forEach(button => {
          button.onclick = () => navigate(button.dataset.go);
        });
      } catch (err) {
        $('#queryError').textContent = err.message;
      }
    };
  }

  /* ---------- Organization roles, branch scope and staff lifecycle ---------- */
  // People &amp; branch structure is now handled by the location filters and employee profile dialog.
  async function renderEmployeeDirectory(content) {
    const body=await api('/api/portal?action=org-directory');
    const permissions=body.permissions||{};const rawEmployees=body.employees||[];const employees=rawEmployees.filter(e=>{const d=String(e.designation||'Employee');if(role==='admin'||permissions.scope==='Managing Director'||permissions.scope==='HR')return true;if(permissions.scope==='Regional Manager')return Number(e.id)===Number(user?.id)||!['HR','Regional Manager','Managing Director'].includes(d);if(permissions.scope==='Branch Manager')return Number(e.id)===Number(user?.id)||!['HR','Branch Manager','Regional Manager','Managing Director'].includes(d);return Number(e.id)===Number(user?.id);});const regions=(body.regions||[]).filter(x=>Number(x.is_active??1)),branches=(body.branches||[]).filter(x=>Number(x.is_active??1));const managerRegionId=Number(user?.region_id||regions[0]?.id||0),managerBranchId=Number(user?.branch_id||branches[0]?.id||0);
    const canEdit=!!(permissions.canChangeDesignation||permissions.scope==='HR'||permissions.scope==='Branch Manager'||permissions.scope==='Regional Manager'||permissions.scope==='Managing Director'||role==='admin');const managerCandidates=permissions.scope==='Branch Manager'?employees.filter(m=>Number(m.id)===Number(user?.id)):permissions.scope==='Regional Manager'?employees.filter(m=>Number(m.id)===Number(user?.id)||m.designation==='Branch Manager'):employees;
    const designations=['Employee','Branch Manager','Regional Manager','HR','Finance/Payroll','Central Operations','IT/Access Administrator','Security/Compliance',...(role==='admin'||user?.designation==='Managing Director'?['Managing Director']:[])];
    const teamOptions=['Operations','Sales','Customer Support','HR','Finance','IT','Compliance','Administration'];
    const regionOptions='<option value="">Unassigned</option>'+regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('');
    const branchOptions='<option value="">Company-wide / unassigned</option>'+branches.map(x=>`<option value="${Number(x.id)}">${esc(x.name)} · SFS${String(x.branch_number||0).padStart(3,'0')}</option>`).join('');
    const employeeRows=employees.map(e=>`<tr data-employee-directory-row data-search="${esc([e.full_name,e.employee_code,e.email,e.designation,e.team_name,e.branch_name,e.region_name].join(' ').toLowerCase())}" data-region="${Number(e.region_id||0)}" data-branch="${Number(e.branch_id||0)}" data-status="${Number(e.is_active)?1:0}">
      <td><strong class="portal-employee-directory-name">${esc(e.full_name)}</strong><br><small>${esc(e.employee_code||'Code pending')} · ${esc(e.email||'')}</small>
      <form class="employee-directory-edit" data-employee-edit="${Number(e.id)}" hidden><div class="portal-form-grid"><label>Designation<select class="portal-select" ${permissions.canChangeDesignation?'name="designation"':''} ${permissions.canChangeDesignation?'':'disabled'}>${designations.map(x=>`<option ${x===(e.designation||'Employee')?'selected':''}>${esc(x)}</option>`).join('')}</select>${permissions.canChangeDesignation?'':`<input type="hidden" name="designation" value="${esc(e.designation||'Employee')}">`}</label><label>Team<select class="portal-select" name="teamName">${teamOptions.map(x=>`<option ${x===(e.team_name||'Operations')?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>Job title<input class="portal-input" name="jobTitle" maxlength="100" value="${esc(e.job_title||e.designation||'Employee')}" required></label><label>Region<select class="portal-select" name="regionId"><option value="">Unassigned</option>${regions.map(x=>`<option value="${Number(x.id)}" ${Number(x.id)===Number(e.region_id)||(['Regional Manager','Branch Manager'].includes(permissions.scope)&&Number(x.id)===managerRegionId)?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label>Branch<select class="portal-select" name="branchId"><option value="">Company-wide / unassigned</option>${branches.map(x=>`<option value="${Number(x.id)}" ${Number(x.id)===Number(e.branch_id)||(permissions.scope==='Branch Manager'&&Number(x.id)===managerBranchId)?'selected':''}>${esc(x.name)} · SFS${String(x.branch_number||0).padStart(3,'0')}</option>`).join('')}</select></label><label>Reporting manager<select class="portal-select" name="managerId"><option value="">No reporting manager</option>${managerCandidates.filter(m=>Number(m.id)!==Number(e.id)&&Number(m.is_active)&&(permissions.scope!=='Regional Manager'||Number(m.id)===Number(user?.id)||(m.designation==='Branch Manager'&&Number(m.branch_id||0)===Number(e.branch_id||0)))).map(m=>`<option value="${Number(m.id)}" ${Number(m.id)===Number(e.manager_id)||(Number(m.id)===Number(user?.id)&&!managerCandidates.some(x=>Number(x.id)===Number(e.manager_id)))?'selected':''}>${esc(m.full_name)} · ${esc(m.designation||'Employee')}</option>`).join('')}</select></label><label class="portal-form-wide">Reason for change<input class="portal-input" name="reason" required maxlength="1000" placeholder="Reason for organizational change"></label></div><p class="form-error" role="alert"></p><div class="portal-form-actions"><button class="portal-button primary" type="submit">Save changes</button><button class="portal-button" type="button" data-cancel-employee-edit>Cancel</button></div></form></td>
      <td><strong>${esc(e.designation||e.job_title||'Employee')}</strong><br><small>${esc(e.team_name||'Operations')}</small></td><td>${esc(e.branch_name||'Company-wide')}<br><small>${esc(e.region_name||'No region')}</small></td><td>${esc(e.manager_name||'—')}</td><td><span class="portal-hr-status ${Number(e.is_active)?'approved':'pending'}">${Number(e.is_active)?'Active':'Inactive'}</span></td><td><div class="portal-actions"><button class="portal-button portal-button-quiet" type="button" data-view-employee="${Number(e.id)}">View details</button>${canEdit&&Number(e.id)!==Number(user?.id)?`<button class="portal-button" type="button" data-edit-employee-row="${Number(e.id)}" ${Number(e.is_active)?'':'disabled'}>Edit</button>`:''}${permissions.canDeactivate?`<button class="portal-button ${Number(e.is_active)?'portal-button-danger':''}" type="button" data-toggle-employee="${Number(e.id)}" data-active="${Number(e.is_active)?0:1}">${Number(e.is_active)?'Deactivate':'Reactivate'}</button>`:''}</div></td></tr>`).join('');
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-panel portal-hr-card portal-employee-directory-hero"><div class="portal-panel-head"><div><span class="portal-eyebrow">WORKFORCE ADMINISTRATION</span><h2>Employee Directory</h2><p class="portal-muted">Explore your workforce by region and branch. Open an employee profile to review employment information and reporting relationships.</p></div><button class="portal-button primary" type="button" data-view="employee-create" ${permissions.canCreate?'':'hidden'}>＋ Add employee</button></div><div class="portal-kpi-grid"><article class="portal-kpi"><span>Employees in scope</span><strong>${employees.length}</strong></article><article class="portal-kpi"><span>Active employees</span><strong>${employees.filter(x=>Number(x.is_active)).length}</strong></article><article class="portal-kpi"><span>Inactive employees</span><strong>${employees.filter(x=>!Number(x.is_active)).length}</strong></article><article class="portal-kpi"><span>Active branches</span><strong>${branches.length}</strong></article></div></section>
    <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Employee records</h2><p class="portal-muted">Records are read-only until Edit is selected. Salary and customer KYC data are not displayed.</p></div></div><div class="portal-employee-filters"><input id="employeeDirectorySearch" class="portal-input" type="search" placeholder="Search name, code, email or designation" aria-label="Search employees"><select id="employeeRegionFilter" class="portal-select" aria-label="Filter by region"><option value="all">All regions</option>${regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('')}</select><select id="employeeBranchFilter" class="portal-select" aria-label="Filter by branch"><option value="all">All branches</option>${branches.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select><select id="employeeStatusFilter" class="portal-select" aria-label="Filter by employee status"><option value="all">All statuses</option><option value="1">Active</option><option value="0">Inactive</option></select></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Designation / team</th><th>Branch / region</th><th>Reports to</th><th>Status</th><th>Actions</th></tr></thead><tbody>${employeeRows||'<tr><td colspan="6" class="portal-empty">No employees match your access scope.</td></tr>'}</tbody></table></div></section>
    <div class="portal-employee-detail-backdrop" id="employeeDetailModal" hidden><section class="portal-employee-detail-modal" role="dialog" aria-modal="true" aria-labelledby="employeeDetailTitle"><header class="portal-employee-profile-header"><div class="portal-employee-profile-avatar" id="employeeDetailAvatar" aria-hidden="true">EP</div><div class="portal-employee-profile-heading"><span class="portal-eyebrow">WORKFORCE PROFILE</span><h2 id="employeeDetailTitle">Employee details</h2><p id="employeeDetailSubtitle"></p><div class="portal-employee-profile-badges" id="employeeDetailBadges"></div></div><button class="portal-employee-modal-close" type="button" id="closeEmployeeDetail" aria-label="Close employee details">×</button></header><div class="portal-employee-detail-tabs" role="tablist" aria-label="Employee profile sections"><button type="button" class="active" data-employee-tab="details" role="tab" aria-selected="true">Employment &amp; Personal</button><button type="button" data-employee-tab="org" role="tab" aria-selected="false">Reporting structure</button></div><div id="employeeDetailBody" class="portal-employee-detail-body"></div></section></div></div>`;
    const search=$('#employeeDirectorySearch',content),regionFilter=$('#employeeRegionFilter',content),branchFilter=$('#employeeBranchFilter',content),statusFilter=$('#employeeStatusFilter',content);
    const applyDirectoryFilters=()=>$$('[data-employee-directory-row]',content).forEach(row=>row.hidden=!(row.dataset.search.includes(search.value.trim().toLowerCase())&&(regionFilter.value==='all'||row.dataset.region===regionFilter.value)&&(branchFilter.value==='all'||row.dataset.branch===branchFilter.value)&&(statusFilter.value==='all'||row.dataset.status===statusFilter.value)));
    search.addEventListener('input',applyDirectoryFilters);[regionFilter,branchFilter,statusFilter].forEach(el=>el.addEventListener('change',applyDirectoryFilters));
    const detailModal=$('#employeeDetailModal',content),detailBody=$('#employeeDetailBody',content);let selectedEmployee=null;
    const renderEmployeeTab=tab=>{if(!selectedEmployee)return;$$('[data-employee-tab]',detailModal).forEach(b=>{const active=b.dataset.employeeTab===tab;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));});const e=selectedEmployee;if(tab==='details'){detailBody.innerHTML=`<div class="portal-employee-detail-grid"><article><span>Employee code</span><strong>${esc(e.employee_code||'Not assigned')}</strong></article><article><span>Employment status</span><strong>${esc(e.employment_status||(Number(e.is_active)?'Active':'Inactive'))}</strong></article><article><span>Designation</span><strong>${esc(e.designation||e.job_title||'Employee')}</strong></article><article><span>Department / team</span><strong>${esc(e.team_name||'Operations')}</strong></article><article><span>Branch</span><strong>${esc(e.branch_name||'Company-wide')}</strong></article><article><span>Region</span><strong>${esc(e.region_name||'Unassigned')}</strong></article><article><span>Work email</span><strong>${esc(e.email||'—')}</strong></article><article><span>Phone</span><strong>${esc(e.phone||'—')}</strong></article><article><span>Joining date</span><strong>${esc(String(e.date_of_joining||'').slice(0,10)||'—')}</strong></article><article><span>Reports to</span><strong>${esc(e.manager_name||'No reporting manager')}</strong></article></div>`;}else{const chain=[];let manager=employees.find(x=>Number(x.id)===Number(e.manager_id)),seen=new Set();while(manager&&!seen.has(Number(manager.id))){seen.add(Number(manager.id));chain.unshift(manager);manager=employees.find(x=>Number(x.id)===Number(manager.manager_id));}const collectReports=(managerId,depth=1,seen=new Set())=>employees.filter(x=>Number(x.manager_id)===Number(managerId)&&!seen.has(Number(x.id))).flatMap(x=>{const nextSeen=new Set(seen);nextSeen.add(Number(x.id));return [{...x,reportDepth:depth},...collectReports(x.id,depth+1,nextSeen)];});const reports=collectReports(e.id,1,new Set([Number(e.id)]));detailBody.innerHTML=`<div class="portal-employee-org-summary"><div><span>Reporting chain</span><div class="portal-employee-chain">${chain.map(x=>`<article><strong>${esc(x.full_name)}</strong><small>${esc(x.designation||x.job_title||'Employee')}</small></article><b aria-hidden="true">↓</b>`).join('')}<article class="current"><strong>${esc(e.full_name)}</strong><small>${esc(e.designation||e.job_title||'Employee')}</small></article></div></div><div class="portal-reporting-tree-panel"><span class="portal-reporting-tree-label">Reporting structure</span><div class="portal-employee-reportees portal-reporting-tree"><article class="portal-reporting-tree-node current"><strong>${esc(e.full_name)}</strong><small>${esc(e.designation||e.job_title||'Employee')} · ${esc(e.branch_name||'Company-wide')}</small></article>${reports.length?`<div class="portal-reporting-tree-children">${(function renderTree(managerId,depth=1,seen=new Set([Number(e.id)])){return employees.filter(x=>Number(x.manager_id)===Number(managerId)&&!seen.has(Number(x.id))).map(x=>{const next=new Set(seen);next.add(Number(x.id));return `<div class="portal-reporting-tree-branch"><article class="portal-reporting-tree-node"><strong>${esc(x.full_name)}</strong><small>${esc(x.designation||x.job_title||'Employee')} · ${esc(x.branch_name||'Company-wide')}</small></article>${depth<12?renderTree(x.id,depth+1,next):''}</div>`;}).join('');})(e.id) }</div>`:'<p class="portal-muted portal-tree-empty">This employee has no direct or indirect reportees.</p>'}</div></div></div>`;}};
    $$('[data-view-employee]',content).forEach(btn=>btn.onclick=()=>{selectedEmployee=employees.find(e=>Number(e.id)===Number(btn.dataset.viewEmployee));if(!selectedEmployee)return;$('#employeeDetailTitle',content).textContent=selectedEmployee.full_name;$('#employeeDetailSubtitle',content).textContent=`${selectedEmployee.employee_code||'No employee code'} · ${selectedEmployee.email||'No work email'}`;$('#employeeDetailAvatar',content).textContent=String(selectedEmployee.full_name||'Employee').trim().split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase();$('#employeeDetailBadges',content).innerHTML=`<span>${esc(selectedEmployee.designation||selectedEmployee.job_title||'Employee')}</span><span class="${Number(selectedEmployee.is_active)?'is-active':'is-inactive'}">${Number(selectedEmployee.is_active)?'Active':'Inactive'}</span><span>${esc(selectedEmployee.branch_name||'Company-wide')}</span>`;renderEmployeeTab('details');detailModal.hidden=false;document.body.classList.add('portal-modal-open');});
    $('#closeEmployeeDetail',content).onclick=()=>{detailModal.hidden=true;document.body.classList.remove('portal-modal-open');};detailModal.addEventListener('click',e=>{if(e.target===detailModal){detailModal.hidden=true;document.body.classList.remove('portal-modal-open');}});$$('[data-employee-tab]',detailModal).forEach(btn=>btn.onclick=()=>renderEmployeeTab(btn.dataset.employeeTab));
    $$('[data-edit-employee-row]',content).forEach(btn=>btn.onclick=()=>{const form=content.querySelector(`[data-employee-edit="${btn.dataset.editEmployeeRow}"]`);form.hidden=!form.hidden;btn.textContent=form.hidden?'Edit':'Close edit';});
    $$('[data-cancel-employee-edit]',content).forEach(btn=>btn.onclick=()=>{const form=btn.closest('form');form.hidden=true;const trigger=content.querySelector(`[data-edit-employee-row="${form.dataset.employeeEdit}"]`);if(trigger)trigger.textContent='Edit';});
    $$('.employee-directory-edit',content).forEach(form=>form.onsubmit=async e=>{e.preventDefault();const err=form.querySelector('.form-error');err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-update-employee',employeeId:Number(form.dataset.employeeEdit),...formData(form)})});flash='Employee record updated and audit trail recorded.';navigate('organization-management');}catch(error){err.textContent=error.message;}});
    $$('[data-toggle-employee]',content).forEach(btn=>btn.onclick=async()=>{const active=Number(btn.dataset.active),employeeId=Number(btn.dataset.toggleEmployee),employeeName=btn.closest('tr')?.querySelector('.portal-employee-directory-name')?.textContent?.trim()||'this employee';const decision=await showPortalActionDialog({title:`${active?'Reactivate':'Deactivate'} employee`,message:`${active?'Reactivate':'Deactivate'} ${employeeName}? ${active?'The employee will be able to access the account again.':'The employee will lose access to the employee portal.'}`,confirmLabel:active?'Reactivate employee':'Deactivate employee',tone:active?'success':'danger',requireReason:true,reasonLabel:'Reason for status change'});if(!decision?.confirmed)return;btn.disabled=true;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-set-status',employeeId,active,reason:decision.reason})});flash=`Employee ${active?'reactivated':'deactivated'} successfully.`;navigate('organization-management');}catch(error){btn.disabled=false;await showPortalNotice('Could not update employee status',error.message);}});
  }

  async function renderCareersManagement(content, careersView = 'careers-management') {
    if (!isHrUser()) throw new Error('Careers and recruitment management is restricted to HR.');
    const data=await api('/api/portal?action=careers-management');
    const openings=data.openings||[],candidates=data.candidates||[];
    const stages=['Applied','Screening','Shortlisted','Interview Scheduled','Interview Completed','Reference Check','Offer Recommended','Hired','Rejected','Talent Pool'];
    const safeDate=value=>String(value||'').slice(0,10);
    const candidateValue=(c,...keys)=>{for(const key of keys){const value=c.payload?.[key];if(value!=null&&String(value).trim())return String(value);}return '';};
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-hr-welcome"><div><span class="portal-eyebrow">PEOPLE &amp; CULTURE</span><h2>Career Management</h2><p>Manage vacancies and candidate selection in separate work areas.</p></div><div class="portal-hr-hero-metric"><strong>${openings.filter(x=>Number(x.is_published)).length}</strong><span>Published roles</span></div></section>
      <div class="portal-hr-stat-grid"><article class="portal-hr-stat blue"><span>Open roles</span><strong>${openings.filter(x=>Number(x.is_published)).length}</strong><small>Visible on public Careers page</small></article><article class="portal-hr-stat mint"><span>Applicants</span><strong>${candidates.length}</strong><small>All received applications</small></article><article class="portal-hr-stat violet"><span>Interviews scheduled</span><strong>${candidates.filter(x=>x.stage==='Interview Scheduled').length}</strong><small>Candidate follow-up required</small></article><article class="portal-hr-stat coral"><span>Awaiting screening</span><strong>${candidates.filter(x=>['Applied','Screening'].includes(x.stage)).length}</strong><small>Initial review queue</small></article></div>
      <section class="portal-panel portal-hr-card" data-career-section="vacancies"><div class="portal-panel-head"><div><h2>Create a vacancy</h2><p class="portal-muted">Published roles appear automatically on the public Careers page. Do not include confidential salary or internal approval notes in the public description.</p></div></div><form class="portal-form" id="careerOpeningForm"><div class="portal-form-grid"><label>Job title<input class="portal-input" name="title" maxlength="160" required placeholder="e.g. Credit Analyst"></label><label>Department<input class="portal-input" name="department" maxlength="120" placeholder="e.g. Credit Operations"></label><label>Location<input class="portal-input" name="location" maxlength="160" required value="Chittoor, Andhra Pradesh"></label><label>Employment type<select class="portal-select" name="employmentType"><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label><label>Closing date (optional)<input class="portal-input" type="date" name="closingDate"></label><label>Publish now<select class="portal-select" name="isPublished"><option value="true">Yes — publish vacancy</option><option value="false">No — save as draft</option></select></label><label class="portal-form-wide">Role description<textarea class="portal-input" name="description" rows="4" minlength="10" maxlength="12000" required placeholder="Responsibilities, day-to-day work and success measures"></textarea></label><label class="portal-form-wide">Required skills / qualifications<textarea class="portal-input" name="qualifications" rows="2" maxlength="6000" placeholder="Experience, education, language or licence requirements"></textarea></label></div><p class="form-error" id="careerOpeningError" role="alert"></p><button class="portal-button primary" type="submit">Publish vacancy</button></form></section>
      <section class="portal-panel portal-hr-card" data-career-section="vacancies"><div class="portal-panel-head"><div><h2>Vacancy register</h2><p class="portal-muted">Manage publication status and closing dates.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Role</th><th>Location</th><th>Type</th><th>Closing date</th><th>Publication</th><th>Action</th></tr></thead><tbody>${openings.map(j=>`<tr><td><strong>${esc(j.title)}</strong><small class="portal-table-sub">${esc(j.department||'General')}</small></td><td>${esc(j.location)}</td><td>${esc(j.employment_type)}</td><td>${esc(safeDate(j.closing_date)||'Until filled')}</td><td><span class="portal-hr-status ${Number(j.is_published)?'approved':'pending'}">${Number(j.is_published)?'Published':'Draft / closed'}</span></td><td><button class="portal-button portal-button-quiet" type="button" data-toggle-career="${Number(j.id)}" data-published="${Number(j.is_published)?'1':'0'}">${Number(j.is_published)?'Unpublish':'Publish'}</button></td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No vacancies yet. Create and publish the first role above.</td></tr>'}</tbody></table></div></section>
      <section class="portal-panel portal-hr-card" data-career-section="candidates"><div class="portal-panel-head"><div><h2>Candidate pipeline</h2><p class="portal-muted">Applications from the public Careers page. Update the stage after each documented action.</p></div><label>Stage <select class="portal-select" id="careerStageFilter"><option value="">All stages</option>${stages.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Candidate</th><th>Applied for</th><th>Contact</th><th>Received</th><th>Pipeline stage</th><th>Interview / interviewer</th><th>HR notes</th><th>Save</th></tr></thead><tbody>${candidates.map(c=>`<tr data-career-candidate data-stage="${esc(c.stage)}"><td><strong>${esc(c.customer_name||candidateValue(c,'name','full_name')||'Candidate')}</strong><small class="portal-table-sub">${esc(candidateValue(c,'experience')||'Experience not provided')} · ${esc(candidateValue(c,'location')||'Location not provided')}</small></td><td>${esc(candidateValue(c,'role')||'Open application')}</td><td>${esc(c.email||candidateValue(c,'email')||'—')}<br>${esc(c.phone||candidateValue(c,'phone')||'—')} ${candidateValue(c,'resume_link')?`<br><a class="portal-inline-link" href="${esc(candidateValue(c,'resume_link'))}" target="_blank" rel="noopener noreferrer">CV / profile link</a>`:''}</td><td>${esc(fmt(c.created_at))}</td><td><select class="portal-select" data-stage-select="${Number(c.id)}">${stages.map(x=>`<option ${x===c.stage?'selected':''}>${esc(x)}</option>`).join('')}</select></td><td><input class="portal-input" type="datetime-local" data-interview-at="${Number(c.id)}" value="${esc(c.interview_at?String(c.interview_at).replace(' ','T').slice(0,16):'')}"><input class="portal-input" data-interviewer="${Number(c.id)}" value="${esc(c.assigned_interviewer||'')}" placeholder="Interviewer name"></td><td><textarea class="portal-input" data-candidate-notes="${Number(c.id)}" rows="2" maxlength="4000" placeholder="Screening summary / decision rationale">${esc(c.notes||'')}</textarea></td><td><button class="portal-button primary" type="button" data-save-candidate="${Number(c.id)}">Save stage</button></td></tr>`).join('')||'<tr><td colspan="8" class="portal-empty">No career applications have been received yet.</td></tr>'}</tbody></table></div></section></div>`;
    content.querySelectorAll('[data-career-section]').forEach(section=>{const selected=careersView==='career-vacancies'?'vacancies':careersView==='career-candidates'?'candidates':'';if(selected) section.hidden=section.dataset.careerSection!==selected;});
    if(careersView==='career-vacancies'||careersView==='career-candidates'){const welcome=content.querySelector('.portal-hr-welcome');if(welcome){const heading=welcome.querySelector('h2');const copy=welcome.querySelector('p');if(heading)heading.textContent=careersView==='career-vacancies'?'Vacancy Management':'Candidate Pipeline';if(copy)copy.textContent=careersView==='career-vacancies'?'Create, edit and publish job openings for the public Careers page.':'Review applicants, schedule interviews and record hiring decisions.';}const stats=content.querySelector('.portal-hr-stat-grid');if(stats)stats.hidden=true;}
    const form=$('#careerOpeningForm',content);if(form)form.onsubmit=async e=>{e.preventDefault();const error=$('#careerOpeningError',content);error.textContent='';const f=formData(form);try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-opening-save',...f,isPublished:f.isPublished==='true'})});flash='Vacancy saved. Published roles are now available on the public Careers page.';navigate('careers-management');}catch(err){error.textContent=err.message;}};
    $$('[data-toggle-career]',content).forEach(button=>button.onclick=async()=>{const job=openings.find(x=>Number(x.id)===Number(button.dataset.toggleCareer));if(!job)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-opening-save',id:Number(job.id),title:job.title,department:job.department,location:job.location,employmentType:job.employment_type,description:job.description,qualifications:job.qualifications,closingDate:safeDate(job.closing_date),isPublished:button.dataset.published!=='1'})});flash='Vacancy publication status updated.';navigate('careers-management');}catch(err){alert(err.message);}});
    $$('[data-save-candidate]',content).forEach(button=>button.onclick=async()=>{const id=Number(button.dataset.saveCandidate),stage=content.querySelector(`[data-stage-select="${id}"]`).value,interviewAt=content.querySelector(`[data-interview-at="${id}"]`).value,interviewer=content.querySelector(`[data-interviewer="${id}"]`).value,notes=content.querySelector(`[data-candidate-notes="${id}"]`).value;try{const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-candidate-stage',submissionId:id,stage,interviewAt,interviewer,notes})});flash=result.message||'Candidate updated.';navigate('careers-management');}catch(err){alert(err.message);}});
    const filter=$('#careerStageFilter',content);filter.onchange=()=>content.querySelectorAll('[data-career-candidate]').forEach(row=>row.hidden=!!filter.value&&row.dataset.stage!==filter.value);
  }

  async function renderEmployeeCreate(content) {
    const body=await api('/api/portal?action=org-directory');const employees=body.employees||[],regions=(body.regions||[]).filter(x=>Number(x.is_active)),branches=(body.branches||[]).filter(x=>Number(x.is_active)),permissions=body.permissions||{};
    if(!permissions.canCreate||!(isHrUser()||user?.designation==='Managing Director'))throw new Error('Employee creation is restricted to HR and the Managing Director.');
    const designations=['Employee','Branch Manager','Regional Manager','HR','Finance/Payroll','Central Operations','IT/Access Administrator','Security/Compliance',...(role==='admin'||user?.designation==='Managing Director'?['Managing Director']:[])].filter(x=>user?.designation!=='HR'||x!=='Managing Director');
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">MY TEAM</span><h2>Add employee</h2><p class="portal-muted">${user?.designation==='Managing Director'?'Create and activate the employee record directly. HR will coordinate appointment documentation.':'Submit a new hire for Managing Director approval. The account remains inactive until approval.'}</p></div></div><form id="employeeCreateForm" class="portal-form"><div class="portal-form-grid"><label>First name<input class="portal-input" name="firstName" required maxlength="60" autocomplete="given-name"></label><label>Last name<input class="portal-input" name="lastName" required maxlength="60" autocomplete="family-name"></label><label>Work email<input class="portal-input" type="email" name="email" required maxlength="190" readonly aria-describedby="workEmailHint"><small id="workEmailHint" class="portal-muted">Generated automatically as firstname.lastname@sobhakrita.com.</small></label><label>Mobile number<input class="portal-input" name="phone" required inputmode="tel" minlength="10" maxlength="15"></label><label>Designation<select class="portal-select" name="designation" required>${designations.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><label>Department / team<select class="portal-select" name="teamName">${['Operations','Sales','Customer Support','HR','Finance','IT','Compliance','Administration'].map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><label>Job title<input class="portal-input" name="jobTitle" value="Employee" maxlength="100" required><small class="portal-muted">Descriptive title only; permissions and region/branch allocation use Designation.</small></label><label>Region<select class="portal-select" name="regionId"><option value="">Company-wide / unassigned</option>${regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('')}</select></label><label>Branch<select class="portal-select" name="branchId"><option value="">Company-wide / unassigned</option>${branches.map(x=>`<option value="${Number(x.id)}">${esc(x.name)} · SFS${String(x.branch_number||0).padStart(3,'0')}</option>`).join('')}</select></label><label>Reporting manager<select class="portal-select" name="managerId" required><option value="">Select designation and branch first</option>${employees.filter(x=>Number(x.is_active)).map(x=>`<option value="${Number(x.id)}" data-designation="${esc(x.designation||'Employee')}" data-branch="${Number(x.branch_id||0)}" data-region="${Number(x.region_id||0)}">${esc(x.full_name)} · ${esc(x.designation||'Employee')}${x.email?` · ${esc(x.email)}`:''}</option>`).join('')}</select><small class="portal-muted" data-manager-hint>Choose the role and location to populate the appropriate reporting line.</small></label><label>Employment type<select class="portal-select" name="employmentType">${['Full-time','Part-time','Contract','Intern','Consultant'].map(x=>`<option>${x}</option>`).join('')}</select></label><label>Annual CTC (₹)<input class="portal-input" name="annualCtc" type="number" min="1" step="0.01" required></label><label>Monthly CTC (₹)<input class="portal-input" name="monthlyCtc" type="number" min="0.01" step="0.01" readonly required></label><label>Date of joining<input class="portal-input" name="dateOfJoining" type="date" required></label><div class="portal-form-field"><span class="portal-label">Temporary sign-in password</span><div class="portal-readonly-note"><strong>Generated automatically</strong><span>A unique one-time password is generated securely. ${user?.designation==='Managing Director'?'The account is activated immediately; credentials are emailed to the selected reporting manager.':'Credentials are emailed to the selected reporting manager after MD approval. The account remains inactive until approval.'} The employee must change the password at first sign-in.</span></div></div><label class="portal-form-wide">Onboarding reason<input class="portal-input" name="reason" required maxlength="1000" value="Approved employee onboarding"></label></div><p class="portal-muted">Employee code is assigned automatically. Annual CTC is used to calculate monthly CTC. ${user?.designation==='Managing Director'?'This employee will be added and activated immediately.':'The account remains inactive until the Managing Director approves the onboarding request.'}</p><p class="form-error" id="employeeCreateError" role="alert"></p><div class="portal-form-actions"><button class="portal-button primary" type="submit">${user?.designation==='Managing Director'?'Add Employee':'Submit for MD approval'}</button><button class="portal-button" type="button" data-view="organization-management">Cancel</button></div></form></section>`;
    const form=$('#employeeCreateForm',content);const emailPart=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'');const updateWorkEmail=()=>{const first=emailPart(form.elements.firstName.value),last=emailPart(form.elements.lastName.value);form.elements.email.value=first&&last?`${first}.${last}@sobhakrita.com`:'';};form.elements.firstName.addEventListener('input',updateWorkEmail);form.elements.lastName.addEventListener('input',updateWorkEmail);form.elements.annualCtc.addEventListener('input',()=>{const annual=Number(form.elements.annualCtc.value||0);form.elements.monthlyCtc.value=annual>0?(annual/12).toFixed(2):'';});form.elements.regionId.addEventListener('change',()=>{const rid=form.elements.regionId.value;Array.from(form.elements.branchId.options).forEach(option=>{if(!option.value){option.hidden=false;return;}const br=branches.find(x=>Number(x.id)===Number(option.value));option.hidden=!!rid&&br&&Number(br.region_id)!==Number(rid);});if(form.elements.branchId.selectedOptions[0]?.hidden)form.elements.branchId.value='';});form.elements.branchId.addEventListener('change',()=>{const br=branches.find(x=>Number(x.id)===Number(form.elements.branchId.value));if(br)form.elements.regionId.value=String(br.region_id||'');refreshReportingManagers();});
    const refreshReportingManagers=()=>{const select=form.elements.managerId,designation=form.elements.designation.value,branchId=Number(form.elements.branchId.value||0),regionId=Number(form.elements.regionId.value||0),active=employees.filter(x=>Number(x.is_active));let candidates=[];if(designation==='Regional Manager'){candidates=active.filter(x=>x.designation==='Managing Director'||x.role==='admin');}else if(designation==='HR'&&user?.designation==='Managing Director'){candidates=active.filter(x=>Number(x.id)===Number(user.id));}else if(designation==='Branch Manager'){candidates=active.filter(x=>x.designation==='Regional Manager'&&(Number(x.region_id||0)===regionId||branches.some(br=>Number(br.id)===Number(x.branch_id||0)&&Number(br.region_id||0)===regionId)));}else{const branch=branches.find(br=>Number(br.id)===branchId),assignedManagerId=Number(branch?.branch_manager_id||0);candidates=active.filter(x=>['Branch Manager','Regional Manager'].includes(x.designation)&&(Number(x.branch_id||0)===branchId||Number(x.id)===assignedManagerId));}
      const previous=select.value;select.innerHTML='<option value="">Select reporting manager</option>'+candidates.map(x=>`<option value="${Number(x.id)}">${esc(x.full_name)} · ${esc(x.designation||'Employee')}${x.email?` · ${esc(x.email)}`:''}</option>`).join('');if(candidates.length===1)select.value=String(candidates[0].id);else if(candidates.some(x=>String(x.id)===previous))select.value=previous;const hint=form.querySelector('[data-manager-hint]');if(hint)hint.textContent=designation==='Regional Manager'?'Managing Director is the required reporting manager.':designation==='Branch Manager'?'Choose the Regional Manager responsible for this branch.':candidates.length?'Choose the manager assigned to the selected branch.':'No eligible manager is assigned to this branch yet. Ask the Managing Director to assign a Branch Manager under Organisation Management.';};
    form.elements.designation.addEventListener('change',refreshReportingManagers);form.elements.regionId.addEventListener('change',refreshReportingManagers);refreshReportingManagers();
    form.onsubmit=async e=>{e.preventDefault();const error=$('#employeeCreateError',content);error.textContent='';const selectedDesignation=form.elements.designation.value;if(selectedDesignation==='Regional Manager'&&!form.elements.regionId.value){error.textContent='A Regional Manager must be assigned to a region.';return;}if(selectedDesignation==='Regional Manager'&&form.elements.branchId.value){error.textContent='A Regional Manager is assigned at region level, not to an individual branch.';return;}if(selectedDesignation==='Branch Manager'&&!form.elements.branchId.value){error.textContent='A Branch Manager must be assigned to a branch.';return;}if(!(selectedDesignation==='HR'&&user?.designation==='Managing Director')&&selectedDesignation!=='Regional Manager'&&!form.elements.branchId.value){error.textContent='Select a branch for this designation.';return;}const submit=form.querySelector('button[type="submit"]');const directAdd=user?.designation==='Managing Director';if(submit){submit.disabled=true;submit.textContent=directAdd?'Adding employee…':'Submitting…';}try{const payload=formData(form);delete payload.password;const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-create-employee',...payload})});flash=directAdd?`Employee added and activated successfully. Work email: ${result.email||payload.email||'generated'}. Employee code: ${result.employeeCode||'assigned'}. ${result.message||''}`:`Employee submitted for Managing Director approval. Work email: ${result.email||payload.email||'generated'}. Employee code: ${result.employeeCode||'assigned'}. ${result.message||''}${result.temporaryPassword?` TEMPORARY PASSWORD (share securely with the reporting manager): ${result.temporaryPassword}`:''}`;navigate(directAdd?'organization-management':'employee-onboarding');}catch(err){error.textContent=err.message;}finally{if(submit){submit.disabled=false;submit.textContent=user?.designation==='Managing Director'?'Add Employee':'Submit for MD approval';}}};
  }

  async function renderEmployeeOnboarding(content) {
    if(!['HR','Managing Director'].includes(user?.designation)&&role!=='admin')throw new Error('Employee onboarding is restricted to HR and the Managing Director.');
    const body=await api('/api/portal?action=employee-onboarding-approvals'),requests=body.requests||[],canApprove=!!body.canApprove,canIssue=!!body.canIssueLetter;
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">TALENT &amp; ONBOARDING</span><h2>Employee Onboarding Approvals</h2><p class="portal-muted">HR submits candidate records. The Managing Director approves or rejects activation. HR issues the appointment letter after approval.</p></div><span class="portal-status-pill">${requests.filter(x=>x.status==='Pending MD Approval').length} awaiting decision</span></div></section><section class="portal-panel portal-hr-card"><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Candidate</th><th>Role &amp; location</th><th>Submitted</th><th>Status</th><th>Decision / next action</th></tr></thead><tbody>${requests.map(x=>`<tr><td><strong>${esc(x.full_name)}</strong><br><small>${esc(x.email)} · ${esc(x.phone||'')}</small><br><small>${esc(x.employee_code||'')}</small></td><td>${esc(x.designation||'Employee')}<br><small>${esc(x.branch_name||'Company-wide')} · ${esc(x.region_name||'No region')}</small><br><small>Annual CTC: ₹${Number(x.proposed_annual_ctc||0).toLocaleString('en-IN')} · Monthly: ₹${Number(x.proposed_monthly_ctc||0).toLocaleString('en-IN')}</small></td><td>${esc(String(x.created_at||'').slice(0,10))}<br><small>Submitted by ${esc(x.created_by_name||'HR')}</small></td><td><span class="portal-hr-status ${String(x.status).toLowerCase().replace(/\s+/g,'-')}">${esc(x.status)}</span>${x.review_note?`<br><small>${esc(x.review_note)}</small>`:''}</td><td>${canApprove&&x.status==='Pending MD Approval'?`<div class="portal-actions"><button class="portal-button primary" data-onboarding-decision="Approved" data-approval-id="${Number(x.approval_id)}">Approve &amp; activate</button><button class="portal-button portal-button-danger" data-onboarding-decision="Rejected" data-approval-id="${Number(x.approval_id)}">Reject</button></div>`:''}${canIssue&&x.status==='Approved'?`<button class="portal-button primary" type="button" data-appointment-letter="${Number(x.employee_id)}">${x.appointment_letter_sent_at?'Regenerate &amp; email letter':'Generate &amp; email appointment letter'}</button>${x.appointment_letter_sent_at?`<small>Last sent ${esc(String(x.appointment_letter_sent_at).slice(0,16))}</small>`:''}`:''}${x.status==='Rejected'?'No further action; candidate remains inactive.':''}${x.status==='Approved'&&!canIssue?'Awaiting HR appointment letter.':''}</td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">No onboarding requests found.</td></tr>'}</tbody></table></div></section></div>`;
    $$('[data-onboarding-decision]',content).forEach(button=>button.onclick=async()=>{const decision=button.dataset.onboardingDecision;const dialog=await showPortalActionDialog({title:decision==='Approved'?'Approve employee onboarding':'Reject employee onboarding',message:decision==='Approved'?'Approve this employee and activate their account?':'Reject this onboarding request? The employee account will remain inactive.',confirmLabel:decision==='Approved'?'Approve & activate':'Reject request',cancelLabel:'Cancel',showReason:true,requireReason:decision==='Rejected',reasonLabel:decision==='Approved'?'Approval note (optional)':'Rejection note (required)',tone:decision==='Rejected'?'danger':'success'});if(!dialog?.confirmed)return;const note=dialog.reason||'';try{button.disabled=true;await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-employee-onboarding',approvalId:Number(button.dataset.approvalId),decision,note})});flash=decision==='Approved'?'Employee approved and activated. HR can issue the appointment letter.':'Onboarding request rejected; account remains inactive.';navigate('employee-onboarding');}catch(error){alert(error.message);}finally{button.disabled=false;}});
    $$('[data-appointment-letter]',content).forEach(button=>button.onclick=async()=>{button.disabled=true;const old=button.textContent;button.textContent='Generating…';try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate',type:'appointment-letter',employeeId:Number(button.dataset.appointmentLetter)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not generate appointment letter.');flash=result.message;navigate('employee-onboarding');}catch(error){alert(error.message);}finally{button.disabled=false;button.textContent=old;}});
  }

  async function renderBusinessPerformanceDashboard(content, requestedPeriod, requestedFilters = {}) {
    const periodDefault=requestedPeriod||new Date().toISOString().slice(0,7);
    const initialFilters={...requestedFilters};const initialQuery=new URLSearchParams({period:periodDefault});['from','to','regionId','branchId','managerId','employeeId'].forEach(k=>{if(initialFilters[k])initialQuery.set(k,initialFilters[k]);});const data=await api('/api/portal?action=business-performance&'+initialQuery.toString());
    const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
    const health=(ach,target)=>!target?'not-set':ach>=target?'green':ach>=target*.7?'amber':'red';
    const activeEmployees=data.employees||[],activeBranches=data.branches||[],activeRegions=data.regions||[];
    content.innerHTML=takeFlash()+`<div class="portal-hr-page portal-business-performance"><section class="portal-exec-hero"><div><span class="portal-eyebrow">PERFORMANCE &amp; GROWTH</span><h1>Business Performance</h1><p>One performance workspace for employee, branch and regional business. Filter the view rather than switching between duplicate dashboards.</p></div><div class="portal-exec-hero-meta"><span>Reporting period</span><strong>${esc(new Date(periodDefault+'-01T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'}))}</strong></div></section>
      <section class="portal-panel portal-hr-card portal-performance-filter-panel"><div class="portal-performance-filter-heading"><div><span class="portal-eyebrow">REFINE YOUR VIEW</span><h2>Business performance filters</h2><p class="portal-muted">Choose a period and organisational scope. All metrics, charts and the register update together.</p></div><button class="portal-button portal-performance-clear" type="button" id="clearPerformanceFilters">Clear filters</button></div><form id="businessPerformanceFilter" class="portal-performance-filters"><div class="portal-performance-filter-group"><label class="portal-performance-filter-period">Target month<input class="portal-input" type="month" name="period" value="${esc(periodDefault)}"></label><label>From date<input class="portal-input" type="date" name="from" value="${esc(requestedFilters.from||periodDefault+'-01')}"></label><label>To date<input class="portal-input" type="date" name="to" value="${esc(requestedFilters.to||new Date(Date.UTC(Number(periodDefault.slice(0,4)),Number(periodDefault.slice(5,7)),0)).toISOString().slice(0,10))}"></label><label class="portal-performance-filter-scope">Performance view<select class="portal-select" name="scope"><option value="all">All applicable performance</option><option value="employee">Employee</option><option value="branch">Branch</option><option value="region">Region</option></select></label></div><div class="portal-performance-filter-group portal-performance-filter-org"><label data-performance-filter="region">Region<select class="portal-select" name="regionId"><option value="">All regions</option>${activeRegions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}</option>`).join('')}</select></label><label data-performance-filter="branch">Branch<select class="portal-select" name="branchId"><option value="">All branches</option>${activeBranches.map(x=>`<option value="${Number(x.id)}" data-region="${Number(x.region_id)}">${esc(x.name)}</option>`).join('')}</select></label><label data-performance-filter="manager">Manager<select class="portal-select" name="managerId"><option value="">All applicable managers</option>${[...new Map([...((user?.designation==='Managing Director'||role==='admin')?activeRegions.filter(x=>x.regional_manager_id).map(x=>[Number(x.regional_manager_id),{id:Number(x.regional_manager_id),name:x.manager_name||'Regional Manager',designation:'Regional Manager'}]):[]),...activeBranches.filter(x=>x.branch_manager_id).map(x=>[Number(x.branch_manager_id),{id:Number(x.branch_manager_id),name:x.manager_name||'Branch Manager',designation:'Branch Manager'}])]).values()].map(x=>`<option value="${x.id}">${esc(x.name)} · ${esc(x.designation)}</option>`).join('')}</select></label><label data-performance-filter="employee">Employee<select class="portal-select" name="employeeId"><option value="">All employees</option>${activeEmployees.map(x=>`<option value="${Number(x.id)}" data-branch="${Number(x.branch_id||0)}" data-region="${Number(x.region_id||0)}">${esc(x.full_name)}</option>`).join('')}</select></label></div><div class="portal-performance-filter-actions"><span class="portal-performance-filter-hint">Filters are applied to every chart and table below.</span><button class="portal-button primary" type="submit">Apply filters <span aria-hidden="true">→</span></button></div></form></section>
      <div class="portal-exec-metrics" id="performanceMetrics"></div>
      <div class="portal-performance-chart-grid portal-performance-analytics-grid"><section class="portal-panel portal-hr-card portal-performance-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">TARGET ATTAINMENT</span><h2>Achievement by team</h2><p class="portal-muted">Business value compared with assigned targets.</p></div></div><div id="performanceAchievementChart" class="portal-performance-bars"></div></section><section class="portal-panel portal-hr-card portal-performance-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">BUSINESS MIX</span><h2>Business by organisational level</h2><p class="portal-muted">Disbursed value for the selected filters.</p></div></div><div id="performanceMixChart" class="portal-performance-mix"></div></section><section class="portal-panel portal-hr-card portal-performance-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">TARGET HEALTH</span><h2>Target status distribution</h2><p class="portal-muted">How selected records compare with their monthly targets.</p></div></div><div id="performanceStatusChart" class="portal-exec-progress-list"></div></section><section class="portal-panel portal-hr-card portal-performance-chart-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">MONTHLY RESULT</span><h2>Target vs. disbursed</h2><p class="portal-muted">Total planned value compared with achieved business.</p></div></div><div id="performanceComparisonChart" class="portal-performance-comparison"></div></section></div>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">PERFORMANCE REGISTER</span><h2 id="performanceTableTitle">Performance detail</h2><p class="portal-muted">Targets, disbursed business and achievement for the selected month.</p></div>${data.canManageTargets?'<button class="portal-button primary" type="button" data-view="target-planning">＋ Set / revise target</button>':''}</div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Name</th><th>Region</th><th>Branch</th><th>Monthly target</th><th>Disbursed business</th><th>Achievement</th></tr></thead><tbody id="performanceRows"></tbody></table></div></section>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">PERFORMANCE LEGEND</span><h2>Achievement status</h2></div></div><div class="portal-performance-legend"><span class="portal-target-status green"><i></i> Green · 100% or above</span><span class="portal-target-status amber"><i></i> Amber · 70–99%</span><span class="portal-target-status red"><i></i> Red · below 70%</span><span class="portal-target-status not-set"><i></i> Target not set</span></div></section></div>`;
    const form=$('#businessPerformanceFilter',content),rowsNode=$('#performanceRows',content),metricsNode=$('#performanceMetrics',content),achievementNode=$('#performanceAchievementChart',content),mixNode=$('#performanceMixChart',content),statusNode=$('#performanceStatusChart',content),comparisonNode=$('#performanceComparisonChart',content);const isCompanyWide=role==='admin'||data.designation==='Managing Director',isRegional=data.designation==='Regional Manager',isBranch=data.designation==='Branch Manager',isPerformanceManager=isCompanyWide||isRegional||isBranch;const isIndividualPerformance=!isPerformanceManager;const performanceTitle=isIndividualPerformance?'My Performance':isCompanyWide?'Company-wide Business Performance':isRegional?'Regional Business Performance':'Branch Business Performance';const performanceIntro=isIndividualPerformance?'Your personal business results, monthly target and progress over the selected period.':isCompanyWide?'Company-wide results across all regions, branches and employees.':isRegional?'Performance across your assigned region, its branches and employees.':'Performance for your assigned branch and its employees.';const heroTitle=content.querySelector('.portal-exec-hero h1'),heroIntro=content.querySelector('.portal-exec-hero p');if(heroTitle)heroTitle.textContent=performanceTitle;if(heroIntro)heroIntro.textContent=performanceIntro;if(isIndividualPerformance){const mixCard=mixNode.closest('.portal-performance-chart-card'),statusCard=statusNode.closest('.portal-performance-chart-card');if(mixCard)mixCard.hidden=true;if(statusCard)statusCard.hidden=true;const achievementTitle=achievementNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(achievementTitle)achievementTitle.textContent='My target progress';const achievementDesc=achievementNode.closest('.portal-performance-chart-card')?.querySelector('.portal-muted');if(achievementDesc)achievementDesc.textContent='Your disbursed business compared with your assigned monthly target.';const comparisonTitle=comparisonNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(comparisonTitle)comparisonTitle.textContent='My target vs. disbursed';const comparisonDesc=comparisonNode.closest('.portal-performance-chart-card')?.querySelector('.portal-muted');if(comparisonDesc)comparisonDesc.textContent='Track your own target, achieved value and remaining gap.';const tableTitle=$('#performanceTableTitle',content);if(tableTitle)tableTitle.textContent='My performance details';const tableDesc=content.querySelector('#performanceTableTitle')?.closest('.portal-panel-head')?.querySelector('.portal-muted');if(tableDesc)tableDesc.textContent='Your target, disbursed business and achievement for the selected period.';}else{const achievementTitle=achievementNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(achievementTitle)achievementTitle.textContent=isCompanyWide?'Company achievement leaderboard':isRegional?'Branch and employee achievement':'Employee achievement in your branch';const mixTitle=mixNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(mixTitle)mixTitle.textContent=isCompanyWide?'Business contribution by organisational level':isRegional?'Business contribution across your region':'Business contribution in your branch';const statusTitle=statusNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(statusTitle)statusTitle.textContent=isCompanyWide?'Company target health':isRegional?'Regional target health':'Branch target health';const comparisonTitle=comparisonNode.closest('.portal-performance-chart-card')?.querySelector('h2');if(comparisonTitle)comparisonTitle.textContent=isCompanyWide?'Company target vs. disbursed':isRegional?'Regional target vs. disbursed':'Branch target vs. disbursed';}if(!isPerformanceManager){form.elements.scope.value='employee';form.elements.scope.closest('label').hidden=true;form.querySelectorAll('[data-performance-filter]').forEach(label=>label.hidden=true);}else{form.elements.scope.value=requestedFilters.scope||(isBranch?'employee':isRegional?'branch':'all');if(!isCompanyWide){form.elements.scope.querySelector('option[value=region]')?.remove();form.elements.scope.querySelector('option[value=all]').textContent=isRegional?'All branches and employees':'My branch and employees';}if(!isCompanyWide){form.querySelector('[data-performance-filter=region]').hidden=true;form.elements.regionId.value=String(data.regionId||'');}if(isBranch){form.querySelector('[data-performance-filter=branch]').hidden=true;form.elements.branchId.value=String(data.branchId||'');form.querySelector('[data-performance-filter=manager]').hidden=true;} }
    if(isPerformanceManager){form.elements.regionId.value=requestedFilters.regionId||'';form.elements.branchId.value=requestedFilters.branchId||'';form.elements.managerId.value=requestedFilters.managerId||'';form.elements.employeeId.value=requestedFilters.employeeId||'';form.elements.from.value=requestedFilters.from||form.elements.from.value;form.elements.to.value=requestedFilters.to||form.elements.to.value;}
    const updateScopeFields=()=>{if(!isPerformanceManager)return;const scope=form.elements.scope.value;form.querySelector('[data-performance-filter="region"]').hidden=!isCompanyWide;form.querySelector('[data-performance-filter="branch"]').hidden=isBranch||scope==='region';form.querySelector('[data-performance-filter="manager"]').hidden=isBranch;form.querySelector('[data-performance-filter="employee"]').hidden=scope==='region'||scope==='branch';if(scope==='region'){form.elements.branchId.value='';form.elements.employeeId.value='';}else if(scope==='branch'){form.elements.employeeId.value='';}};
    const setSelectOptions=(select,items,labelFn,emptyLabel)=>{const old=select.value;select.innerHTML=`<option value="">${emptyLabel}</option>`+items.map(x=>`<option value="${Number(x.id)}">${esc(labelFn(x))}</option>`).join('');if(items.some(x=>String(x.id)===old))select.value=old;};
    const syncHierarchy=()=>{const regionId=form.elements.regionId.value,branchId=form.elements.branchId.value;const branches=activeBranches.filter(x=>!regionId||Number(x.region_id)===Number(regionId));setSelectOptions(form.elements.branchId,branches,x=>x.name,'All branches');if(branchId&&branches.some(x=>String(x.id)===branchId))form.elements.branchId.value=branchId;const bId=form.elements.branchId.value;const emps=activeEmployees.filter(x=>(!regionId||Number(x.region_id)===Number(regionId))&&(!bId||Number(x.branch_id)===Number(bId)));setSelectOptions(form.elements.employeeId,emps,x=>x.full_name,'All employees');};
    const renderRows=()=>{const scope=form.elements.scope.value,regionId=Number(form.elements.regionId.value||0),branchId=Number(form.elements.branchId.value||0),employeeId=Number(form.elements.employeeId.value||0);let list=[];if(scope==='employee'||(employeeId&&scope!=='branch'&&scope!=='region'))list=activeEmployees.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.branch_id)===branchId)&&(!employeeId||Number(x.id)===employeeId)).map(x=>({...x,displayName:x.full_name}));else if(scope==='branch')list=activeBranches.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.id)===branchId)).map(x=>({...x,displayName:x.name}));else if(scope==='region')list=activeRegions.filter(x=>!regionId||Number(x.id)===regionId).map(x=>({...x,displayName:x.name}));else{list=[...activeEmployees.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.branch_id)===branchId)).map(x=>({...x,displayName:x.full_name,kind:'Employee'})),...activeBranches.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.id)===branchId)).map(x=>({...x,displayName:x.name,kind:'Branch'})),...activeRegions.filter(x=>!regionId||Number(x.id)===regionId).map(x=>({...x,displayName:x.name,kind:'Region'}))];}
      const managerId=Number(form.elements.managerId.value||0);if(managerId){list=list.filter(x=>Number(x.manager_id||x.branch_manager_id||x.regional_manager_id||0)===managerId);}const selectedEmployees=activeEmployees.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.branch_id)===branchId)&&(!employeeId||Number(x.id)===employeeId));const selectedBranches=activeBranches.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.id)===branchId));const selectedRegions=activeRegions.filter(x=>!regionId||Number(x.id)===regionId);let totals;if(scope==='employee')totals=list.reduce((o,x)=>({target:o.target+Number(x.target_amount||0),achieved:o.achieved+Number(x.achieved_amount||0)}),{target:0,achieved:0});else if(scope==='branch')totals=list.reduce((o,x)=>({target:o.target+Number(x.target_amount||0),achieved:o.achieved+Number(x.achieved_amount||0)}),{target:0,achieved:0});else if(scope==='region')totals=list.reduce((o,x)=>({target:o.target+Number(x.target_amount||0),achieved:o.achieved+Number(x.achieved_amount||0)}),{target:0,achieved:0});else{const targetSource=employeeId?selectedEmployees:branchId?selectedBranches:regionId?selectedRegions:(selectedRegions.some(x=>Number(x.target_amount||0)>0)?selectedRegions:selectedBranches.some(x=>Number(x.target_amount||0)>0)?selectedBranches:selectedEmployees);totals={target:targetSource.reduce((n,x)=>n+Number(x.target_amount||0),0),achieved:selectedEmployees.reduce((n,x)=>n+Number(x.achieved_amount||0),0)};}const pct=totals.target?totals.achieved/totals.target*100:0;metricsNode.innerHTML=`<article class="portal-exec-metric metric-tone-1"><span>Target</span><strong>${money(totals.target)}</strong><small>Selected scope</small></article><article class="portal-exec-metric metric-tone-2"><span>Disbursed business</span><strong>${money(totals.achieved)}</strong><small>Selected month</small></article><article class="portal-exec-metric metric-tone-3"><span>Achievement</span><strong>${totals.target?Math.round(pct)+'%':'—'}</strong><small>${totals.target?(pct>=100?'Target achieved':pct>=70?'Needs attention':'Below target'):'No target configured'}</small></article>`;
      const chartList=scope==='branch'||scope==='region'||scope==='employee'?list:[...activeEmployees.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.branch_id)===branchId)).map(x=>({...x,displayName:x.full_name,kind:'Employee'})),...activeBranches.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.id)===branchId)).map(x=>({...x,displayName:x.name,kind:'Branch'})),...activeRegions.filter(x=>!regionId||Number(x.id)===regionId).map(x=>({...x,displayName:x.name,kind:'Region'}))];const configuredCount=chartList.filter(x=>Number(x.target_amount||0)>0).length;metricsNode.insertAdjacentHTML('beforeend',`<article class="portal-exec-metric metric-tone-4"><span>Targets configured</span><strong>${configuredCount}</strong><small>Of ${chartList.length} selected records</small></article>`);const ranked=chartList.slice().sort((a,b)=>Number(b.achieved_amount||0)-Number(a.achieved_amount||0)).slice(0,8),max=Math.max(1,...ranked.map(x=>Number(x.achieved_amount||0)),...ranked.map(x=>Number(x.target_amount||0)));achievementNode.innerHTML=ranked.map((x,i)=>{const ach=Number(x.achieved_amount||0),target=Number(x.target_amount||0),state=health(ach,target),targetWidth=target/max*100,achWidth=ach/max*100;return `<div class="portal-performance-rank-row"><div class="portal-performance-rank-top"><span class="portal-performance-rank-number">${String(i+1).padStart(2,'0')}</span><div class="portal-performance-rank-name"><strong>${esc(x.displayName)}</strong><small>${target?money(ach)+' achieved of '+money(target):money(ach)+' achieved · target not set'}</small></div><b class="portal-target-status ${state}">${target?Math.round(ach/target*100)+'%':'—'}</b></div><div class="portal-performance-dual-track"><i class="target" style="width:${targetWidth}%"></i><i class="achieved ${state}" style="width:${achWidth}%"></i></div></div>`}).join('')||'<div class="portal-chart-empty"><span>↗</span><strong>No performance records yet</strong><p>Results will appear here when business values are recorded.</p></div>';achievementNode.insertAdjacentHTML('beforeend','<div class="portal-chart-footnote"><span><i class="portal-dot target"></i> Monthly target</span><span><i class="portal-dot achieved"></i> Disbursed business</span></div>');
      const byLevel=(isPerformanceManager?[['Employees',activeEmployees.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.branch_id)===branchId)).reduce((n,x)=>n+Number(x.achieved_amount||0),0),'#4779e6'],['Branches',activeBranches.filter(x=>(!regionId||Number(x.region_id)===regionId)&&(!branchId||Number(x.id)===branchId)).reduce((n,x)=>n+Number(x.achieved_amount||0),0),'#19a88a'],['Regions',activeRegions.filter(x=>!regionId||Number(x.id)===regionId).reduce((n,x)=>n+Number(x.achieved_amount||0),0),'#a17be8']]:[['My business',selectedEmployees.reduce((n,x)=>n+Number(x.achieved_amount||0),0),'#4779e6']]);const mixTotal=byLevel.reduce((n,x)=>n+x[1],0);let mixOffset=0;const mixStops=byLevel.map(x=>{const from=mixTotal?mixOffset/mixTotal*100:0;mixOffset+=x[1];const to=mixTotal?mixOffset/mixTotal*100:100;return `${x[2]} ${from}% ${to}%`;}).join(', ');mixNode.innerHTML=`<div class="portal-donut-layout"><div class="portal-donut-chart ${mixTotal?'':'is-empty'}" style="--donut-fill:conic-gradient(${mixTotal?mixStops:'#e9eef0 0% 100%'});"><div class="portal-donut-hole"><small>BUSINESS</small><strong>${money(mixTotal)}</strong><span>across levels</span></div></div><div class="portal-donut-legend">${byLevel.map(([label,value,color])=>`<div class="portal-donut-legend-item"><i style="--legend-color:${color}"></i><span>${label}</span><strong>${money(value)}</strong><small>${mixTotal?Math.round(value/mixTotal*100):0}%</small></div>`).join('')}</div></div><p class="portal-chart-footnote-text">Organisational levels are aggregated views; values across levels should not be added together.</p>`;
      const statusGroups=[{label:'Target met',detail:'100% or above',count:chartList.filter(x=>Number(x.target_amount||0)>0&&Number(x.achieved_amount||0)>=Number(x.target_amount||0)).length,color:'#15966a'},{label:'Needs attention',detail:'70–99%',count:chartList.filter(x=>Number(x.target_amount||0)>0&&Number(x.achieved_amount||0)>=Number(x.target_amount||0)*.7&&Number(x.achieved_amount||0)<Number(x.target_amount||0)).length,color:'#e7a23b'},{label:'Below target',detail:'Under 70%',count:chartList.filter(x=>Number(x.target_amount||0)>0&&Number(x.achieved_amount||0)<Number(x.target_amount||0)*.7).length,color:'#e15b65'},{label:'Target not set',detail:'Awaiting allocation',count:chartList.filter(x=>Number(x.target_amount||0)<=0).length,color:'#aab5c0'}];const statusTotal=chartList.length,statusStops=[];let statusOffset=0;statusGroups.forEach(g=>{const from=statusTotal?statusOffset/statusTotal*100:0;statusOffset+=g.count;const to=statusTotal?statusOffset/statusTotal*100:100;statusStops.push(`${g.color} ${from}% ${to}%`);});statusNode.innerHTML=`<div class="portal-donut-layout portal-health-layout"><div class="portal-donut-chart portal-health-donut ${statusTotal?'':'is-empty'}" style="--donut-fill:conic-gradient(${statusTotal?statusStops.join(', '):'#e9eef0 0% 100%'});"><div class="portal-donut-hole"><small>RECORDS</small><strong>${statusTotal}</strong><span>in this view</span></div></div><div class="portal-donut-legend portal-health-legend">${statusGroups.map(g=>`<div class="portal-donut-legend-item"><i style="--legend-color:${g.color}"></i><span><b>${g.label}</b><small>${g.detail}</small></span><strong>${g.count}</strong><small>${statusTotal?Math.round(g.count/statusTotal*100):0}%</small></div>`).join('')}</div></div>`;
      const compareMax=Math.max(1,totals.target,totals.achieved),achPct=totals.target?totals.achieved/totals.target*100:0;comparisonNode.innerHTML=`<div class="portal-comparison-highlight"><div><span>Achievement this month</span><strong>${totals.target?Math.round(achPct)+'%':'—'}</strong></div><div class="portal-comparison-ring ${totals.target&&achPct>=100?'is-complete':''}" style="--progress:${Math.max(0,Math.min(100,achPct))}%"><span>${totals.target?'of target':'not set'}</span></div></div><div class="portal-comparison-chart"><div class="portal-comparison-axis"><span>0</span><span>${money(compareMax/2)}</span><span>${money(compareMax)}</span></div><div class="portal-comparison-row"><div><span><i class="portal-dot target"></i>Monthly target</span><strong>${money(totals.target)}</strong></div><div class="portal-comparison-track"><i class="target" style="width:${totals.target/compareMax*100}%"></i></div></div><div class="portal-comparison-row"><div><span><i class="portal-dot achieved"></i>Disbursed business</span><strong>${money(totals.achieved)}</strong></div><div class="portal-comparison-track"><i class="achieved" style="width:${Math.min(100,totals.achieved/compareMax*100)}%"></i></div></div></div><p class="portal-comparison-insight">${totals.target?(achPct>=100?'🎉 Target achieved. Great work!':achPct>=70?'↗ Good progress — close the remaining gap to target.':'↗ Opportunity to improve performance this month.'):'Set a monthly target to unlock achievement tracking and progress insights.'}</p>`;$('#performanceTableTitle',content).textContent=scope==='all'?'Performance detail · all levels':scope==='employee'?'Employee performance detail':scope==='branch'?'Branch performance detail':'Regional performance detail';rowsNode.innerHTML=list.map(x=>{const target=Number(x.target_amount||0),ach=Number(x.achieved_amount||0),state=health(ach,target);return `<tr><td><strong>${esc(x.displayName)}</strong>${x.employee_code?`<small class="portal-cell-sub">${esc(x.employee_code)}</small>`:''}${x.kind?`<small class="portal-cell-sub">${x.kind}</small>`:''}</td><td>${esc(x.region_name||'—')}</td><td>${esc(x.branch_name||'—')}</td><td>${money(target)}</td><td>${money(ach)}</td><td><div class="portal-target-progress"><i class="${state}" style="width:${target?Math.min(100,ach/target*100):0}%"></i></div><span class="portal-target-status ${state}">${target?Math.round(ach/target*100)+'% achieved':'Target not set'}</span></td></tr>`}).join('')||'<tr><td colspan="6" class="portal-empty">No records match the selected filters. Try a different region, branch or employee.</td></tr>';};
    form.elements.regionId.addEventListener('change',()=>{syncHierarchy();renderRows();});form.elements.branchId.addEventListener('change',()=>{syncHierarchy();renderRows();});form.elements.employeeId.addEventListener('change',renderRows);form.elements.scope.addEventListener('change',()=>{updateScopeFields();syncHierarchy();renderRows();});form.onsubmit=e=>{e.preventDefault();const period=form.elements.period.value||periodDefault;const from=form.elements.from.value,to=form.elements.to.value;if(from&&to&&from>to){alert('From date must be on or before To date.');return;}const selected={scope:form.elements.scope.value,regionId:form.elements.regionId.value,branchId:form.elements.branchId.value,managerId:form.elements.managerId.value,employeeId:form.elements.employeeId.value,from,to};renderBusinessPerformanceDashboard(content,period,selected).catch(err=>{content.innerHTML=`<section class="portal-panel"><p>${esc(err.message)}</p></section>`;});};$('#clearPerformanceFilters',content).onclick=()=>{const from=periodDefault+'-01',to=new Date(Date.UTC(Number(periodDefault.slice(0,4)),Number(periodDefault.slice(5,7)),0)).toISOString().slice(0,10);renderBusinessPerformanceDashboard(content,periodDefault,{scope:isCompanyWide?'all':isRegional?'branch':'employee',from,to}).catch(err=>{content.innerHTML=`<section class="portal-panel"><p>${esc(err.message)}</p></section>`;});};updateScopeFields();syncHierarchy();renderRows();
  }

  async function renderTargetPlanning(content) {
    if(!['Branch Manager','Regional Manager','Managing Director'].includes(user?.designation)&&role!=='admin')throw new Error('Target planning is restricted to authorised managers.');
    const periodDefault=new Date().toISOString().slice(0,7),data=await api('/api/portal?action=business-performance&period='+encodeURIComponent(periodDefault));const regions=data.regions||[],branches=data.branches||[],employees=data.employees||[];const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-exec-hero"><div><span class="portal-eyebrow">PERFORMANCE PLANNING</span><h1>Set / Revise Targets</h1><p>Set monthly targets from region to branch to employee. Child targets cannot exceed their parent allocation.</p></div><div class="portal-exec-hero-meta"><span>Planning month</span><strong>${esc(new Date(periodDefault+'-01T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'}))}</strong></div></section><section class="portal-panel portal-hr-card"><form id="targetPlanningForm" class="portal-form"><div class="portal-form-grid"><label>Target month<input class="portal-input" name="period" type="month" value="${periodDefault}" required></label><label>Target scope<select class="portal-select" name="scopeType" required>${user?.designation==='Managing Director'||role==='admin'?'<option value="region">Region</option>':''}${user?.designation!=='Branch Manager'?'<option value="branch">Branch</option>':''}<option value="employee">Employee</option></select></label><label data-target-region-wrap>Region<select class="portal-select" name="regionId"><option value="">Select region</option>${regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('')}</select></label><label data-target-branch-wrap>Branch<select class="portal-select" name="branchId"><option value="">Select branch</option>${branches.map(x=>`<option value="${Number(x.id)}" data-region="${Number(x.region_id)}">${esc(x.name)}</option>`).join('')}</select></label><label data-target-employee-wrap>Employee<select class="portal-select" name="employeeId"><option value="">Select employee</option>${employees.map(x=>`<option value="${Number(x.id)}" data-region="${Number(x.region_id||0)}" data-branch="${Number(x.branch_id||0)}">${esc(x.full_name)} · ${esc(x.branch_name||'Company-wide')}</option>`).join('')}</select></label><label>Monthly target (₹)<input class="portal-input" name="targetAmount" type="number" min="0" step="1000" required placeholder="Enter target amount"></label></div><div id="targetHierarchySummary" class="portal-target-hierarchy-summary" aria-live="polite"></div><div id="targetAllocationWarning" class="portal-target-allocation-warning" role="alert" hidden></div><p class="form-error" id="targetPlanningError" role="alert"></p><div class="portal-form-actions"><button class="portal-button primary" type="submit">Save target</button><button class="portal-button" type="button" data-view="performance-dashboard">Cancel</button></div></form></section><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">CURRENT ALLOCATIONS</span><h2>Target register</h2><p class="portal-muted">Existing targets for the selected month, including the parent allocation used to control cumulative totals.</p></div><label>Month<input class="portal-input" id="targetRegisterPeriod" type="month" value="${periodDefault}"></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Scope</th><th>Region</th><th>Branch</th><th>Employee</th><th>Monthly target</th><th>Allocation status</th><th>Action</th></tr></thead><tbody id="targetRegisterRows"></tbody></table></div></section></div>`;
    const form=$('#targetPlanningForm',content),region=form.elements.regionId,branch=form.elements.branchId,employee=form.elements.employeeId,scope=form.elements.scopeType,amount=form.elements.targetAmount,warning=$('#targetAllocationWarning',content),error=$('#targetPlanningError',content);let targetRows=data.targets||[];
    const options=(select,items,label,empty)=>{const prev=select.value;select.innerHTML=`<option value="">${empty}</option>`+items.map(x=>`<option value="${Number(x.id)}">${esc(label(x))}</option>`).join('');if(items.some(x=>String(x.id)===prev))select.value=prev;};
    const filterScope=()=>{const type=scope.value;form.querySelector('[data-target-region-wrap]').hidden=false;form.querySelector('[data-target-branch-wrap]').hidden=type==='region';form.querySelector('[data-target-employee-wrap]').hidden=type!=='employee';region.disabled=false;branch.disabled=type==='region';employee.disabled=type!=='employee';if(type==='region'){branch.value='';employee.value='';}else if(type==='branch'){employee.value='';}const rid=Number(region.value||0);const bList=branches.filter(x=>!rid||Number(x.region_id)===rid);options(branch,bList,x=>x.name,'Select branch');const bid=Number(branch.value||0);const eList=employees.filter(x=>(!rid||Number(x.region_id)===rid)&&(!bid||Number(x.branch_id)===bid));options(employee,eList,x=>`${x.full_name} · ${x.branch_name||'Company-wide'}`,'Select employee');if(type==='employee')employee.disabled=false;updateSummary();renderTargetRegister();};
    const renderTargetRegister=()=>{const type=scope.value,rid=Number(region.value||0),bid=Number(branch.value||0);let items=[];if(type==='region')items=regions.filter(x=>!rid||Number(x.id)===rid).map(x=>({type:'region',id:Number(x.id),item:x,region:x.name,branch:'—',employee:'—'}));else if(type==='branch')items=branches.filter(x=>(!rid||Number(x.region_id)===rid)&&(!bid||Number(x.id)===bid)).map(x=>({type:'branch',id:Number(x.id),item:x,region:x.region_name||regions.find(r=>Number(r.id)===Number(x.region_id))?.name||'—',branch:x.name,employee:'—'}));else items=employees.filter(x=>(!rid||Number(x.region_id)===rid)&&(!bid||Number(x.branch_id)===bid)).map(x=>({type:'employee',id:Number(x.id),item:x,region:x.region_name||'—',branch:x.branch_name||'—',employee:x.full_name}));const rows=items.map(x=>{const t=targetRows.find(t=>t.scope_type===x.type&&Number(t.scope_id)===x.id),amount=Number(t?.target_amount||0);return `<tr><td>${esc(x.type)}</td><td>${esc(x.region)}</td><td>${esc(x.branch)}</td><td>${esc(x.employee)}</td><td>${t?money(amount):'<span class="portal-target-status not-set">Not set</span>'}</td><td><span class="portal-target-status ${t?'green':'not-set'}">${t?'Configured':'Needs allocation'}</span></td><td><button class="portal-button portal-button-quiet" type="button" data-edit-existing-target data-type="${x.type}" data-id="${x.id}" data-amount="${amount}">${t?'Revise':'Set target'}</button></td></tr>`;}).join('');$('#targetRegisterRows',content).innerHTML=rows||'<tr><td colspan="7" class="portal-empty">No active records match the selected scope. Choose a region or branch, or check the reporting month.</td></tr>';$$('[data-edit-existing-target]',content).forEach(btn=>btn.onclick=()=>{scope.value=btn.dataset.type;filterScope();if(btn.dataset.type==='region'){region.value=btn.dataset.id;}else if(btn.dataset.type==='branch'){const br=branches.find(x=>Number(x.id)===Number(btn.dataset.id));region.value=String(br?.region_id||'');filterScope();branch.value=btn.dataset.id;}else{const emp=employees.find(x=>Number(x.id)===Number(btn.dataset.id));region.value=String(emp?.region_id||'');filterScope();branch.value=String(emp?.branch_id||'');filterScope();employee.value=btn.dataset.id;}amount.value=btn.dataset.amount;form.elements.period.value=$('#targetRegisterPeriod',content).value;updateSummary();renderTargetRegister();form.scrollIntoView({behavior:'smooth',block:'start'});});};
    const currentTargets=async period=>{try{const fresh=await api('/api/portal?action=business-performance&period='+encodeURIComponent(period));targetRows=fresh.targets||[];renderTargetRegister();updateSummary();}catch(e){$('#targetRegisterRows',content).innerHTML='<tr><td colspan="7" class="portal-empty">Could not load target register. Check that the business-performance migration has been applied.</td></tr>';}};
    const updateSummary=()=>{warning.hidden=true;warning.textContent='';const type=scope.value,rid=Number(region.value||0),bid=Number(branch.value||0),eid=Number(employee.value||0),targets=targetRows||[];let current=0,parent=0,children=0,siblings=0,label='';if(type==='region'){label=regions.find(x=>Number(x.id)===rid)?.name||'Selected region';current=Number(targets.find(x=>x.scope_type==='region'&&Number(x.scope_id)===rid)?.target_amount||0);children=branches.filter(x=>Number(x.region_id)===rid).reduce((n,x)=>n+Number(targets.find(t=>t.scope_type==='branch'&&Number(t.scope_id)===Number(x.id))?.target_amount||0),0);}else if(type==='branch'){const br=branches.find(x=>Number(x.id)===bid);label=br?.name||'Selected branch';parent=Number(targets.find(x=>x.scope_type==='region'&&Number(x.scope_id)===Number(rid))?.target_amount||0);current=Number(targets.find(x=>x.scope_type==='branch'&&Number(x.scope_id)===bid)?.target_amount||0);children=employees.filter(x=>Number(x.branch_id)===bid).reduce((n,x)=>n+Number(targets.find(t=>t.scope_type==='employee'&&Number(t.scope_id)===Number(x.id))?.target_amount||0),0);siblings=targets.filter(t=>t.scope_type==='branch'&&Number(t.scope_id)!==bid&&branches.some(br=>Number(br.id)===Number(t.scope_id)&&Number(br.region_id)===Number(rid))).reduce((n,t)=>n+Number(t.target_amount||0),0);}else{const emp=employees.find(x=>Number(x.id)===eid);label=emp?.full_name||'Selected employee';parent=Number(targets.find(x=>x.scope_type==='branch'&&Number(x.scope_id)===Number(bid))?.target_amount||0);current=Number(targets.find(x=>x.scope_type==='employee'&&Number(x.scope_id)===eid)?.target_amount||0);siblings=targets.filter(t=>t.scope_type==='employee'&&Number(t.scope_id)!==eid&&employees.some(emp=>Number(emp.id)===Number(t.scope_id)&&Number(emp.branch_id)===Number(bid))).reduce((n,t)=>n+Number(t.target_amount||0),0);}$('#targetHierarchySummary',content).innerHTML=`<strong>${esc(label)}</strong><div>Current target: <b>${money(current)}</b></div>${type!=='region'?`<div>Parent target: <b>${money(parent)}</b></div>`:''}${type!=='employee'?`<div>Child allocations currently total: <b>${money(children)}</b></div><div>Unallocated parent amount: <b>${money(Math.max(0,(type==='region'?current:parent)-children))}</b></div>`:''}`;if(type!=='region'&&(!parent&&Number(amount.value)>0)){warning.hidden=false;warning.textContent='Set a target for the parent '+(type==='branch'?'region':'branch')+' first, then allocate targets below it.';}else if(type==='region'&&Number(amount.value)>0&&children>Number(amount.value)){warning.hidden=false;warning.textContent=`Existing branch allocations total ${money(children)}, exceeding this regional target. Revise child targets first.`;}else if(type==='branch'&&Number(amount.value)>0&&children>Number(amount.value)){warning.hidden=false;warning.textContent=`Existing employee allocations total ${money(children)}, exceeding this branch target. Revise employee targets first.`;}else if(type==='branch'&&Number(amount.value)>0&&siblings+Number(amount.value)>parent){warning.hidden=false;warning.textContent=`This target would allocate ${money(siblings+Number(amount.value))} across branches, exceeding the regional target of ${money(parent)}. Reduce other branch targets or revise the regional target first.`;}else if(type==='employee'&&Number(amount.value)>0&&siblings+Number(amount.value)>parent){warning.hidden=false;warning.textContent=`This target would allocate ${money(siblings+Number(amount.value))} across employees, exceeding the branch target of ${money(parent)}. Reduce other employee targets or revise the branch target first.`;}};
    scope.addEventListener('change',filterScope);region.addEventListener('change',filterScope);branch.addEventListener('change',filterScope);employee.addEventListener('change',updateSummary);amount.addEventListener('input',updateSummary);form.elements.period.addEventListener('change',()=>{$('#targetRegisterPeriod',content).value=form.elements.period.value;currentTargets(form.elements.period.value);updateSummary();});$('#targetRegisterPeriod',content).addEventListener('change',e=>{form.elements.period.value=e.target.value;currentTargets(e.target.value);updateSummary();});form.onsubmit=async e=>{e.preventDefault();error.textContent='';updateSummary();if(!region.value&&scope.value!=='region'){error.textContent='Choose a region first.';return;}let scopeId=scope.value==='region'?Number(region.value):scope.value==='branch'?Number(branch.value):Number(employee.value);if(!scopeId){error.textContent='Choose the target scope record.';return;}if(!warning.hidden){error.textContent=warning.textContent;return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-business-target',scopeType:scope.value,scopeId,targetAmount:Number(amount.value),period:form.elements.period.value})});flash='Target saved successfully.';await renderTargetPlanning(content); }catch(err){error.textContent=err.message;}};filterScope();currentTargets(periodDefault);
  }

  async function renderBranchManagement(content) {
    const body=await api('/api/portal?action=org-directory');const branches=body.branches||[],regions=(body.regions||[]).filter(x=>Number(x.is_active)),employees=body.employees||[];const canView=role==='admin'||['Managing Director','Regional Manager','HR'].includes(user?.designation),canCreate=role==='admin'||user?.designation==='Managing Director',canEdit=canCreate||user?.designation==='Regional Manager',canDeactivate=canCreate;if(!canView)throw new Error('Branch directory access is restricted to HR and leadership.')
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">ORGANIZATION STRUCTURE</span><h2>Branch management</h2><p class="portal-muted">Create branches, assign them to a region and manage their active status. Branch numbers are assigned by the system.</p></div></div><form id="branchCreateForm" class="portal-form"><div class="portal-form-grid"><label>Branch name<input class="portal-input" name="name" required maxlength="120" placeholder="e.g. Chittoor"></label><label>Branch code<input class="portal-input" name="branchCode" required maxlength="30" placeholder="e.g. SFS-CHT"></label><label>Region<select class="portal-select" name="regionId" required><option value="">Select region</option>${regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('')}</select></label><label>Branch manager<select class="portal-select" name="branchManagerId"><option value="">Unassigned</option>${employees.filter(x=>Number(x.is_active)&&x.designation==='Branch Manager').map(x=>`<option value="${Number(x.id)}">${esc(x.full_name)}</option>`).join('')}</select></label><label class="portal-form-wide">Address<input class="portal-input" name="address" maxlength="250"></label></div><p class="form-error" id="branchCreateError" role="alert"></p><button class="portal-button primary" type="submit">Create branch</button></form></section><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><h2>Branch directory</h2><input class="portal-input" id="branchSearch" type="search" placeholder="Search branch or code"></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Branch</th><th>Branch code</th><th>Number</th><th>Region</th><th>Status</th><th>Action</th></tr></thead><tbody>${branches.map(x=>`<tr data-branch-row data-search="${esc((x.name+' '+x.branch_code).toLowerCase())}"><td>${esc(x.name)}</td><td>${esc(x.branch_code||'—')}</td><td>SFS${String(x.branch_number||0).padStart(3,'0')}</td><td>${esc((body.regions||[]).find(r=>Number(r.id)===Number(x.region_id))?.name||'—')}</td><td>${Number(x.is_active)?'Active':'Inactive'}</td><td>${canEdit?`<button class="portal-button portal-button-quiet" type="button" data-branch-edit="${Number(x.id)}" ${Number(x.is_active)?'':'disabled'} data-name="${esc(x.name)}" data-code="${esc(x.branch_code||'')}" data-region="${Number(x.region_id||0)}" data-manager="${Number(x.branch_manager_id||0)}" data-address="${esc(x.address||'')}">Edit details</button>`:''} ${canDeactivate?`<button class="portal-button ${Number(x.is_active)?'portal-button-danger':''}" type="button" data-branch-status="${Number(x.id)}" data-active="${Number(x.is_active)?0:1}">${Number(x.is_active)?'Deactivate':'Reactivate'}</button>`:''}${!canEdit&&!canDeactivate?'—':''}</td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No branches configured.</td></tr>'}</tbody></table></div></section><div class="portal-org-modal-backdrop" id="branchEditModal" hidden><section class="portal-panel portal-org-modal" role="dialog" aria-modal="true" aria-labelledby="branchEditTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">ORGANIZATION &amp; LOCATIONS</span><h2 id="branchEditTitle">Edit branch details</h2><p class="portal-muted">Update the branch profile and reporting ownership.</p></div><button class="portal-button" type="button" id="closeBranchEdit" aria-label="Close">×</button></div><form id="branchEditForm" class="portal-form"><input type="hidden" name="branchId"><div class="portal-form-grid"><label>Branch name<input class="portal-input" name="name" required maxlength="120"></label><label>Branch code<input class="portal-input" name="branchCode" required maxlength="40"></label><label>Region<select class="portal-select" name="regionId" required>${regions.map(x=>`<option value="${Number(x.id)}">${esc(x.name)}${Number(x.is_active)===0?' (Inactive)':''}</option>`).join('')}</select></label><label>Branch manager<select class="portal-select" name="branchManagerId"><option value="">Unassigned</option>${employees.filter(x=>Number(x.is_active)&&x.designation==='Branch Manager').map(x=>`<option value="${Number(x.id)}">${esc(x.full_name)}</option>`).join('')}</select></label><label class="portal-form-wide">Address<input class="portal-input" name="address" maxlength="255"></label></div><p class="form-error" id="branchEditError" role="alert"></p><div class="portal-form-actions"><button class="portal-button" type="button" id="cancelBranchEdit">Cancel</button><button class="portal-button primary" type="submit">Save changes</button></div></form></section></div><div class="portal-org-modal-backdrop" id="branchTargetModal" hidden><section class="portal-panel portal-org-modal" role="dialog" aria-modal="true" aria-labelledby="branchTargetTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">TARGET PLANNING</span><h2 id="branchTargetTitle">Set branch target</h2><p class="portal-muted" id="branchTargetName"></p></div><button class="portal-button" type="button" id="closeBranchTarget" aria-label="Close">×</button></div><form id="branchTargetForm" class="portal-form"><input type="hidden" name="scopeType" value="branch"><input type="hidden" name="scopeId"><div class="portal-form-grid"><label>Target month<input class="portal-input" name="period" type="month" value="${new Date().toISOString().slice(0,7)}" required></label><label>Monthly business target (₹)<input class="portal-input" name="targetAmount" type="number" min="0" step="1000" required></label></div><p class="form-error" id="branchTargetError" role="alert"></p><div class="portal-form-actions"><button class="portal-button" type="button" id="cancelBranchTarget">Cancel</button><button class="portal-button primary" type="submit">Save target</button></div></form></section></div>`;
    if(!canCreate)$('#branchCreateForm',content)?.closest('section')?.remove();
    $('#branchSearch',content).oninput=e=>$$('[data-branch-row]',content).forEach(row=>row.hidden=!row.dataset.search.includes(e.target.value.trim().toLowerCase()));const branchCreateForm=$('#branchCreateForm',content);if(branchCreateForm)branchCreateForm.onsubmit=async e=>{e.preventDefault();try{const values=formData(e.currentTarget);const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-create-branch',...values})});flash=`Branch created with number ${String(result.branchNumber).padStart(3,'0')}.`;navigate('branches');}catch(err){$('#branchCreateError',content).textContent=err.message;}};const branchEditModal=$('#branchEditModal',content),branchEditForm=$('#branchEditForm',content),branchTargetModal=$('#branchTargetModal',content),branchTargetForm=$('#branchTargetForm',content);const closeBranchEdit=()=>{branchEditModal.hidden=true;document.body.classList.remove('portal-modal-open');};const closeBranchTarget=()=>{branchTargetModal.hidden=true;document.body.classList.remove('portal-modal-open');};$$('[data-branch-edit]',content).forEach(btn=>btn.onclick=()=>{const f=branchEditForm;f.elements.branchId.value=btn.dataset.branchEdit;f.elements.name.value=btn.dataset.name;f.elements.branchCode.value=btn.dataset.code;f.elements.regionId.value=btn.dataset.region;f.elements.branchManagerId.value=btn.dataset.manager==='0'?'':btn.dataset.manager;f.elements.address.value=btn.dataset.address;$('#branchEditError',content).textContent='';branchEditModal.hidden=false;document.body.classList.add('portal-modal-open');f.elements.name.focus();});$('#closeBranchEdit',content).onclick=closeBranchEdit;$('#cancelBranchEdit',content).onclick=closeBranchEdit;branchEditModal.addEventListener('click',e=>{if(e.target===branchEditModal)closeBranchEdit();});branchEditForm.onsubmit=async e=>{e.preventDefault();const err=$('#branchEditError',content);err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-update-branch',...formData(branchEditForm)})});closeBranchEdit();flash='Branch details updated.';navigate('branches');}catch(error){err.textContent=error.message;}};$$('[data-branch-target]',content).forEach(btn=>btn.onclick=()=>{branchTargetForm.elements.scopeId.value=btn.dataset.branchTarget;branchTargetForm.elements.targetAmount.value='';$('#branchTargetName',content).textContent=btn.dataset.name;$('#branchTargetError',content).textContent='';branchTargetModal.hidden=false;document.body.classList.add('portal-modal-open');branchTargetForm.elements.targetAmount.focus();});$('#closeBranchTarget',content).onclick=closeBranchTarget;$('#cancelBranchTarget',content).onclick=closeBranchTarget;branchTargetModal.addEventListener('click',e=>{if(e.target===branchTargetModal)closeBranchTarget();});branchTargetForm.onsubmit=async e=>{e.preventDefault();const err=$('#branchTargetError',content);err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-business-target',...formData(branchTargetForm)})});closeBranchTarget();flash='Branch business target saved.';navigate('branches');}catch(error){err.textContent=error.message;}};$$('[data-branch-status]',content).forEach(btn=>btn.onclick=async()=>{const active=Number(btn.dataset.active),branchName=btn.closest('tr')?.querySelector('td')?.textContent?.trim()||'this branch';const decision=await showPortalActionDialog({title:`${active?'Reactivate':'Deactivate'} branch`,message:`${active?'Reactivate':'Deactivate'} ${branchName}? ${active?'It will become available for new assignments.':'It will no longer be available for new assignments.'}`,confirmLabel:active?'Reactivate branch':'Deactivate branch',tone:active?'success':'danger'});if(!decision?.confirmed)return;btn.disabled=true;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-set-branch-status',branchId:Number(btn.dataset.branchStatus),active})});flash=`Branch ${active?'reactivated':'deactivated'} successfully.`;navigate('branches');}catch(err){btn.disabled=false;await showPortalNotice('Could not update branch status',err.message);}});
  }

  async function renderRegionManagement(content) {
    const body=await api('/api/portal?action=org-directory');const regions=body.regions||[],employees=body.employees||[];const canManage=role==='admin'||['Managing Director','HR'].includes(user?.designation),canDeactivate=role==='admin'||user?.designation==='Managing Director';if(!canManage)throw new Error('Region directory access is restricted to HR and the Managing Director.')
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">ORGANIZATION STRUCTURE</span><h2>Region management</h2><p class="portal-muted">Create regions and assign a Regional Manager. Deactivation is blocked while active employees or branches remain assigned.</p></div></div><form id="regionCreateForm" class="portal-form"><div class="portal-form-grid"><label>Region name<input class="portal-input" name="name" required maxlength="120" placeholder="e.g. Chittoor"></label><label>Regional Manager<select class="portal-select" name="regionalManagerId"><option value="">Unassigned</option>${employees.filter(x=>Number(x.is_active)&&['Regional Manager','Managing Director'].includes(x.designation)).map(x=>`<option value="${Number(x.id)}">${esc(x.full_name)} · ${esc(x.designation)}</option>`).join('')}</select></label></div><p class="form-error" id="regionCreateError" role="alert"></p><button class="portal-button primary" type="submit">Create region</button></form></section><section class="portal-panel portal-hr-card"><h2>Region directory</h2><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Region</th><th>Regional manager</th><th>Branches</th><th>Status</th><th>Action</th></tr></thead><tbody>${regions.map(x=>{const manager=employees.find(e=>Number(e.id)===Number(x.regional_manager_id));const branchCount=(body.branches||[]).filter(b=>Number(b.region_id)===Number(x.id)).length;return `<tr><td>${esc(x.name)}</td><td>${esc(manager?.full_name||'Unassigned')}</td><td>${branchCount}</td><td>${Number(x.is_active)?'Active':'Inactive'}</td><td>${canDeactivate?`<button class="portal-button portal-button-quiet" type="button" data-region-edit="${Number(x.id)}" ${Number(x.is_active)?'':'disabled'} data-name="${esc(x.name)}" data-manager="${Number(x.regional_manager_id||0)}">Edit details</button> <button class="portal-button ${Number(x.is_active)?'portal-button-danger':''}" type="button" data-region-status="${Number(x.id)}" data-active="${Number(x.is_active)?0:1}">${Number(x.is_active)?'Deactivate':'Reactivate'}</button>`:'—'}</td></tr>`}).join('')||'<tr><td colspan="5" class="portal-empty">No regions configured.</td></tr>'}</tbody></table></div></section><div class="portal-org-modal-backdrop" id="regionEditModal" hidden><section class="portal-panel portal-org-modal" role="dialog" aria-modal="true" aria-labelledby="regionEditTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">ORGANIZATION &amp; LOCATIONS</span><h2 id="regionEditTitle">Edit region details</h2><p class="portal-muted">Update the region name and manager.</p></div><button class="portal-button" type="button" id="closeRegionEdit" aria-label="Close">×</button></div><form id="regionEditForm" class="portal-form"><input type="hidden" name="regionId"><div class="portal-form-grid"><label>Region name<input class="portal-input" name="name" required maxlength="120"></label><label>Regional Manager<select class="portal-select" name="regionalManagerId"><option value="">Unassigned</option>${employees.filter(x=>Number(x.is_active)&&['Regional Manager','Managing Director'].includes(x.designation)).map(x=>`<option value="${Number(x.id)}">${esc(x.full_name)} · ${esc(x.designation)}</option>`).join('')}</select></label></div><p class="form-error" id="regionEditError" role="alert"></p><div class="portal-form-actions"><button class="portal-button" type="button" id="cancelRegionEdit">Cancel</button><button class="portal-button primary" type="submit">Save changes</button></div></form></section></div><div class="portal-org-modal-backdrop" id="regionTargetModal" hidden><section class="portal-panel portal-org-modal" role="dialog" aria-modal="true" aria-labelledby="regionTargetTitle"><div class="portal-panel-head"><div><span class="portal-eyebrow">TARGET PLANNING</span><h2 id="regionTargetTitle">Set regional target</h2><p class="portal-muted" id="regionTargetName"></p></div><button class="portal-button" type="button" id="closeRegionTarget" aria-label="Close">×</button></div><form id="regionTargetForm" class="portal-form"><input type="hidden" name="scopeType" value="region"><input type="hidden" name="scopeId"><div class="portal-form-grid"><label>Target month<input class="portal-input" name="period" type="month" value="${new Date().toISOString().slice(0,7)}" required></label><label>Monthly business target (₹)<input class="portal-input" name="targetAmount" type="number" min="0" step="1000" required></label></div><p class="form-error" id="regionTargetError" role="alert"></p><div class="portal-form-actions"><button class="portal-button" type="button" id="cancelRegionTarget">Cancel</button><button class="portal-button primary" type="submit">Save target</button></div></form></section></div>`;
    if(!canDeactivate)$('#regionCreateForm',content)?.closest('section')?.remove();
    const regionCreateForm=$('#regionCreateForm',content);if(regionCreateForm)regionCreateForm.onsubmit=async e=>{e.preventDefault();try{const values=formData(e.currentTarget);const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-create-region',...values})});flash='Region created successfully.';navigate('regions');}catch(err){$('#regionCreateError',content).textContent=err.message;}};const regionEditModal=$('#regionEditModal',content),regionEditForm=$('#regionEditForm',content),regionTargetModal=$('#regionTargetModal',content),regionTargetForm=$('#regionTargetForm',content);const closeRegionEdit=()=>{regionEditModal.hidden=true;document.body.classList.remove('portal-modal-open');};const closeRegionTarget=()=>{regionTargetModal.hidden=true;document.body.classList.remove('portal-modal-open');};$$('[data-region-edit]',content).forEach(btn=>btn.onclick=()=>{regionEditForm.elements.regionId.value=btn.dataset.regionEdit;regionEditForm.elements.name.value=btn.dataset.name;regionEditForm.elements.regionalManagerId.value=btn.dataset.manager==='0'?'':btn.dataset.manager;$('#regionEditError',content).textContent='';regionEditModal.hidden=false;document.body.classList.add('portal-modal-open');regionEditForm.elements.name.focus();});$('#closeRegionEdit',content).onclick=closeRegionEdit;$('#cancelRegionEdit',content).onclick=closeRegionEdit;regionEditModal.addEventListener('click',e=>{if(e.target===regionEditModal)closeRegionEdit();});regionEditForm.onsubmit=async e=>{e.preventDefault();const err=$('#regionEditError',content);err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-update-region',...formData(regionEditForm)})});closeRegionEdit();flash='Region details updated.';navigate('regions');}catch(error){err.textContent=error.message;}};$$('[data-region-target]',content).forEach(btn=>btn.onclick=()=>{regionTargetForm.elements.scopeId.value=btn.dataset.regionTarget;regionTargetForm.elements.targetAmount.value='';$('#regionTargetName',content).textContent=btn.dataset.name;$('#regionTargetError',content).textContent='';regionTargetModal.hidden=false;document.body.classList.add('portal-modal-open');regionTargetForm.elements.targetAmount.focus();});$('#closeRegionTarget',content).onclick=closeRegionTarget;$('#cancelRegionTarget',content).onclick=closeRegionTarget;regionTargetModal.addEventListener('click',e=>{if(e.target===regionTargetModal)closeRegionTarget();});regionTargetForm.onsubmit=async e=>{e.preventDefault();const err=$('#regionTargetError',content);err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-business-target',...formData(regionTargetForm)})});closeRegionTarget();flash='Regional business target saved.';navigate('regions');}catch(error){err.textContent=error.message;}};$$('[data-region-status]',content).forEach(btn=>btn.onclick=async()=>{const active=Number(btn.dataset.active),regionName=btn.closest('tr')?.querySelector('td')?.textContent?.trim()||'this region';const decision=await showPortalActionDialog({title:`${active?'Reactivate':'Deactivate'} region`,message:`${active?'Reactivate':'Deactivate'} ${regionName}? ${active?'It will become available for branch assignment.':'It will no longer be available for new branch assignments.'}`,confirmLabel:active?'Reactivate region':'Deactivate region',tone:active?'success':'danger'});if(!decision?.confirmed)return;btn.disabled=true;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'org-set-region-status',regionId:Number(btn.dataset.regionStatus),active})});flash=`Region ${active?'reactivated':'deactivated'} successfully.`;navigate('regions');}catch(err){btn.disabled=false;await showPortalNotice('Could not update region status',err.message);}});
  }

  async function splitLeaveAdminSections(content) {
    const adminSection=Array.from(content.querySelectorAll('section.portal-panel.portal-hr-card')).find(section=>/Leave policy settings/i.test(section.innerText||''));
    if(adminSection&&!content.querySelector('#holidayAdministrationSection')){const holidaySection=document.createElement('section');holidaySection.className='portal-panel portal-hr-card';holidaySection.id='holidayAdministrationSection';holidaySection.innerHTML='<div class="portal-panel-head"><div><span class="portal-eyebrow">WORK CALENDAR</span><h2>Add an ad-hoc company holiday</h2><p class="portal-muted">Add a one-off company holiday whenever needed. The date will appear in the company holiday calendar.</p></div></div>';const title=adminSection.querySelector('.portal-holiday-editor-head'),form=adminSection.querySelector('#holidayForm'),list=adminSection.querySelector('.portal-holiday-admin-list');[title,form,list].filter(Boolean).forEach(node=>holidaySection.appendChild(node));adminSection.after(holidaySection);}
  }
  async function renderMyLeaves(content, requestedYear) {
    await renderLeave(content, requestedYear);
    if(user?.designation==='Managing Director')return;
    const sections=Array.from(content.querySelectorAll('section.portal-panel.portal-hr-card'));
    sections.forEach(section=>{const text=section.innerText||'';if(/Holiday calendar|Leave policy settings|Available leave balance|Holiday administration|Team approvals/i.test(text)||section.id==='holidayAdministrationSection')section.hidden=true;});
    const summary=content.querySelector('.portal-hr-stat-grid:not(.portal-time-balance-grid)');if(summary)summary.remove();
    const welcome=content.querySelector('.portal-hr-welcome');if(welcome){const h=welcome.querySelector('h2');const p=welcome.querySelector('p');if(h)h.textContent='My Leaves';if(p)p.textContent='Review your applied-leave history, current decisions and submit a new leave request.';}
  }

  async function renderMyTime(content, requestedYear) {
    await renderLeave(content, requestedYear);
    const sections=Array.from(content.querySelectorAll('section.portal-panel.portal-hr-card'));
    sections.forEach(section=>{
      const text=section.innerText||'';
      if(/My leave requests|Team approvals|Leave approvals|Leave policy settings|Holiday administration/i.test(text)||section.id==='holidayAdministrationSection') section.hidden=true;
    });
    const openButton=$('#openLeaveForm',content);if(openButton)openButton.remove();
    const modal=$('#leaveApplyPanel',content);if(modal)modal.remove();
    const welcome=content.querySelector('.portal-hr-welcome');if(welcome){const h=welcome.querySelector('h2');const p=welcome.querySelector('p');if(h)h.textContent='My Attendance';if(p)p.textContent='View your attendance calendar, record today’s punches and request corrections when needed.';}
    const summary=content.querySelector('.portal-hr-stat-grid:not(.portal-time-balance-grid)');if(summary)summary.remove();const yearPicker=$('#leaveCalendarYear',content);if(yearPicker)yearPicker.onchange=()=>renderMyTime(content,Number(yearPicker.value));
    const empty=Array.from(content.querySelectorAll('.portal-empty-state-card'));empty.forEach(x=>x.remove());
    await renderAttendanceCalendar(content);
    content.querySelectorAll('section.portal-panel.portal-hr-card').forEach(section=>{if(section.id!=='attendanceModule')section.hidden=true;});
  }

  async function renderAttendanceCalendar(content, selectedDate, targetYear, targetMonth) {
    const old=$('#attendanceModule',content);if(old)old.remove();const now=new Date(),year=targetYear||now.getFullYear(),month=targetMonth||now.getMonth()+1;let data,correctionRequests=[],correctionHistoryError='';try{data=await api('/api/portal?action=attendance-calendar&year='+year+'&month='+month);}catch(e){const failed=document.createElement('section');failed.id='attendanceModule';failed.className='portal-panel portal-hr-card portal-attendance-module';failed.innerHTML=`<h2>My Attendance</h2><p class="form-error" role="alert">Unable to load your attendance calendar. ${esc(e.message||'Please refresh the page or contact support.')}</p><button type="button" class="portal-button" id="attRetry">Try again</button>`;content.querySelector('#attendanceModule')?.remove();content.append(failed);$('#attRetry',failed).onclick=()=>renderMyTime(content);return;}try{const correctionData=await api('/api/portal?action=attendance-correction-requests');correctionRequests=correctionData.requests||[];}catch(e){correctionHistoryError=e.message||'Correction request history is temporarily unavailable.';}const today=data.today||now.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),monthPrefix=year+'-'+String(month).padStart(2,'0'),selected=selectedDate&&selectedDate.startsWith(monthPrefix)?selectedDate:(today.startsWith(monthPrefix)?today:monthPrefix+'-01');const rec=(data.records||[]).find(r=>String(r.attendance_date).slice(0,10)===selected),holiday=(data.holidays||[]).find(h=>String(h.date).slice(0,10)===selected),leave=(data.leaves||[]).find(l=>selected>=String(l.start_date).slice(0,10)&&selected<=String(l.end_date).slice(0,10));const first=new Date(year,month-1,1),offset=first.getDay(),days=new Date(year,month,0).getDate();const cells=Array.from({length:offset},()=>'<span class="portal-att-day empty"></span>').concat(Array.from({length:days},(_,i)=>{const d=i+1,key=year+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0'),r=(data.records||[]).find(x=>String(x.attendance_date).slice(0,10)===key),h=(data.holidays||[]).find(x=>String(x.date).slice(0,10)===key),l=(data.leaves||[]).find(x=>key>=String(x.start_date).slice(0,10)&&key<=String(x.end_date).slice(0,10));return `<button type="button" data-att-date="${key}" class="portal-att-day ${key===selected?'selected':''} ${key===today?'today':''} ${r?'has-punch':''} ${h?'holiday':''} ${l?'leave':''}">${d}${r?'<i></i>':''}</button>`;})).join('');const fmt=v=>v?new Date(v).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}):'—';const activeCorrection=correctionRequests.find(c=>String(c.attendance_date||'').slice(0,10)===selected&&String(c.status||'').toLowerCase()==='pending');const leaveBlocksPunch=!!leave&&['Pending','Approved'].includes(String(leave.status));const canPunch=selected===today&&!holiday&&!leaveBlocksPunch;const action=rec?.clock_out_at?'<span class="portal-status-pill">Day completed</span>':rec?.clock_in_at&&canPunch?'<button class="portal-button primary" id="attClockOut">Clock Out</button>':!rec?.clock_in_at&&canPunch?'<button class="portal-button primary" id="attClockIn">Clock In</button>':'<span class="portal-status-pill">View only</span>';const section=document.createElement('section');section.id='attendanceModule';section.className='portal-panel portal-hr-card portal-attendance-module';section.innerHTML=`<div class="portal-panel-head"><div><span class="portal-eyebrow">ATTENDANCE</span><h2>Attendance calendar</h2><p class="portal-muted">Select a day to view attendance. Punches are timestamped by the server.</p></div></div><div class="portal-attendance-layout"><div><div class="portal-att-month-head"><strong>${first.toLocaleDateString('en-IN',{month:'long',year:'numeric'})}</strong><span><button type="button" class="portal-button" id="attPrev">‹</button> <button type="button" class="portal-button" id="attNext">›</button></span></div><div class="portal-att-grid portal-att-weekdays">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>`<span>${x}</span>`).join('')}</div><div class="portal-att-grid">${cells}</div><p class="portal-muted">● Punch recorded　 ■ Holiday　 ■ Leave</p></div><div class="portal-attendance-day-detail"><span class="portal-eyebrow">SELECTED DAY</span><h3>${new Date(selected+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3><p class="portal-muted">${holiday?esc(holiday.name):leave?esc(leave.leave_type+' · '+leave.status):esc(rec?.status||'No attendance punches recorded')}</p>${leaveBlocksPunch?`<p class="portal-att-leave-block" role="status">Clock in and clock out are disabled because you have a ${esc(String(leave.status).toLowerCase())} ${esc(leave.leave_type)} leave request for this date. ${leave.status==='Pending'?'Cancel the pending request in My Leaves if you are no longer taking leave.':'If you need to work on an approved leave day, contact your manager to resolve the leave request first.'}</p>`:''}<div class="portal-att-times"><div><span>Clock in</span><strong>${fmt(rec?.clock_in_at)}</strong></div><div><span>Clock out</span><strong>${fmt(rec?.clock_out_at)}</strong></div><div><span>Worked</span><strong>${rec?.clock_out_at?Math.floor(Number(rec.worked_minutes||0)/60)+'h '+Number(rec.worked_minutes||0)%60+'m':'—'}</strong></div></div><div class="portal-att-action">${action}</div>${selected<=today?(correctionHistoryError?`<div class="att-open-correction-notice" role="alert"><strong>Correction request status could not be verified</strong><p>${esc(correctionHistoryError)} Please refresh before submitting a correction.</p></div>`:activeCorrection?`<div class="att-open-correction-notice" role="status"><strong>Correction request already submitted for this date</strong><p>Your request is currently Pending. You cannot submit another request for this date while it is awaiting review. You can cancel it from My correction requests below and submit a new one afterward.</p></div>`:`<details><summary>Request a correction</summary><form id="attCorrectionForm" class="portal-form"><label>Requested clock-in (optional)<input class="portal-input" type="datetime-local" name="clockIn"></label><label>Requested clock-out (optional)<input class="portal-input" type="datetime-local" name="clockOut"></label><label>Reason<textarea class="portal-textarea" name="reason" required minlength="5"></textarea></label><p class="form-error" id="attCorrectionError"></p><button class="portal-button">Submit correction</button></form></details>`):''}</div></div><section class="portal-att-correction-history" aria-labelledby="attCorrectionHistoryTitle"><div class="portal-panel-head att-history-heading"><div><span class="portal-eyebrow">REQUEST HISTORY</span><h3 id="attCorrectionHistoryTitle">My correction requests</h3><p class="portal-muted">Follow each request from submission through manager or HR review.</p></div><span class="att-history-count" aria-label="${correctionRequests.length} correction requests">${correctionRequests.length}</span></div>${correctionRequests.length?`<div class="att-history-tools"><div class="att-history-control"><label for="attCorrectionSearch">Search requests</label><input type="search" id="attCorrectionSearch" placeholder="Search date, reason or remarks" autocomplete="off"></div><div class="att-history-control"><label for="attCorrectionStatus">Filter by status</label><select id="attCorrectionStatus"><option value="all">All statuses</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select></div><div class="att-history-results" id="attCorrectionResults" aria-live="polite">Showing ${correctionRequests.length} requests</div></div>`:``}${correctionHistoryError?`<div class="att-history-error" role="alert">${esc(correctionHistoryError)}</div>`:correctionRequests.length?`<div class="att-history-list">${[...correctionRequests].sort((a,b)=>String(b.attendance_date||b.created_at||'').localeCompare(String(a.attendance_date||a.created_at||''))).map(c=>{const parseDbDateTime=v=>{if(!v)return null;if(v instanceof Date)return Number.isNaN(v.getTime())?null:v;let raw=String(v).trim();if(!raw)return null;if(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(raw))raw=raw.replace(' ','T')+'Z';const parsed=new Date(raw);return Number.isNaN(parsed.getTime())?null:parsed;};const time=v=>{const d=parseDbDateTime(v);return d?d.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}):null;};const status=String(c.status||'Pending'),statusKey=status.toLowerCase().replace(/[^a-z0-9_-]/g,'-');const reviewedAt=parseDbDateTime(c.reviewed_at);const dateText=String(c.attendance_date||'').slice(0,10);const dateObj=/^\d{4}-\d{2}-\d{2}$/.test(dateText)?new Date(dateText+'T12:00:00'):null;const dateLabel=dateObj&&!Number.isNaN(dateObj.getTime())?dateObj.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):esc(dateText||'Date unavailable');const inTime=time(c.requested_clock_in_at),outTime=time(c.requested_clock_out_at);const reviewText=c.review_remarks||(status.toLowerCase()==='pending'?'Awaiting manager review':'No reviewer remarks provided');const reviewClass=['pending','approved','rejected','cancelled'].includes(statusKey)?statusKey:'pending';const quickTime=[inTime?'In '+inTime:null,outTime?'Out '+outTime:null].filter(Boolean).join(' · ')||'No requested time provided';return `<details class="att-request-card" data-status="${reviewClass}"><summary class="att-request-summary"><span class="att-request-dateblock"><span class="att-request-date">${dateLabel}</span><span class="att-request-meta">Attendance correction</span></span><span class="att-request-quicktime">${esc(quickTime)}</span><span class="att-request-status ${reviewClass}" aria-label="Request status: ${esc(status)}">${esc(status)}</span><svg class="att-request-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="att-request-details"><div class="att-request-times"><div class="att-request-time"><span>Requested clock-in</span><strong class="${inTime?'':'att-not-requested'}">${inTime||'Not requested'}</strong></div><div class="att-request-time"><span>Requested clock-out</span><strong class="${outTime?'':'att-not-requested'}">${outTime||'Not requested'}</strong></div></div><div class="att-request-field"><span class="att-field-label">Reason</span><div class="att-request-value">${esc(c.reason||'No reason provided')}</div></div><div class="att-request-field"><span class="att-field-label">Submitted${c.created_at?' · '+esc((parseDbDateTime(c.created_at)||new Date(c.created_at)).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})):''}</span></div><div class="att-request-field"><span class="att-field-label">Reviewer update${c.reviewer_name?' · '+esc(c.reviewer_name):''}${reviewedAt?' · '+esc(reviewedAt.toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'})):''}</span><div class="att-request-value att-review-note ${reviewClass}">${esc(reviewText)}</div></div>${reviewClass==='pending'?`<div class="att-request-actions"><button type="button" class="portal-button portal-button-danger" data-cancel-att-correction="${Number(c.id)}">Cancel request</button><small>You can submit a replacement request for this date after cancellation.</small></div>`:''}</div></details>`;}).join('')}</div><div class="att-history-no-results" id="attCorrectionNoResults" hidden>No requests match your search. Try another keyword or status.</div>`:`<div class="att-history-empty"><span class="att-history-empty-icon" aria-hidden="true">✓</span><strong>No correction requests yet</strong><p>If you need to correct a missed or inaccurate punch, select the attendance date above and submit a request. You can track its progress here.</p></div>`}</section>`;(content.querySelector('.portal-hr-welcome')||content.firstElementChild)?.after(section);if(!content.querySelector('.portal-hr-welcome'))content.prepend(section);const correctionSearch=$('#attCorrectionSearch',section),correctionStatus=$('#attCorrectionStatus',section),correctionResults=$('#attCorrectionResults',section),correctionNoResults=$('#attCorrectionNoResults',section),correctionCards=$$('.att-request-card',section);const filterCorrectionRequests=()=>{const q=String(correctionSearch?.value||'').trim().toLocaleLowerCase(),statusFilter=String(correctionStatus?.value||'all');let visible=0;correctionCards.forEach(card=>{const matchesStatus=statusFilter==='all'||card.dataset.status===statusFilter;const matchesQuery=!q||card.textContent.toLocaleLowerCase().includes(q);const show=matchesStatus&&matchesQuery;card.hidden=!show;if(show)visible++;});if(correctionResults)correctionResults.textContent=`Showing ${visible} of ${correctionCards.length} requests`;if(correctionNoResults)correctionNoResults.hidden=visible!==0;};correctionSearch?.addEventListener('input',filterCorrectionRequests);correctionStatus?.addEventListener('change',filterCorrectionRequests);correctionCards.forEach(card=>card.addEventListener('toggle',()=>{if(card.open)correctionCards.forEach(other=>{if(other!==card)other.open=false;});}));$$('[data-cancel-att-correction]',section).forEach(button=>button.onclick=async event=>{event.preventDefault();event.stopPropagation();const decision=await showPortalActionDialog({title:'Cancel correction request?',message:'Cancel this pending attendance correction? After it is cancelled, you can submit a new request for the same date.',confirmLabel:'Cancel request',tone:'danger'});if(!decision?.confirmed)return;button.disabled=true;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'attendance-correction-cancel',id:Number(button.dataset.cancelAttCorrection)})});flash='Correction request cancelled. You can now submit a new request for that date.';await renderMyTime(content);}catch(error){button.disabled=false;await showPortalNotice('Could not cancel correction request',error.message);}});$$('[data-att-date]',section).forEach(b=>b.onclick=()=>renderAttendanceCalendar(content,b.dataset.attDate,year,month));$('#attPrev',section).onclick=()=>{const d=new Date(year,month-2,1);renderAttendanceCalendar(content,selectedDate,d.getFullYear(),d.getMonth()+1)};$('#attNext',section).onclick=()=>{const d=new Date(year,month,1);renderAttendanceCalendar(content,selectedDate,d.getFullYear(),d.getMonth()+1)};const punch=async a=>{const b=$('#'+(a==='attendance-clock-in'?'attClockIn':'attClockOut'),section);if(b){b.disabled=true;b.textContent='Recording…'}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:a})});flash=a==='attendance-clock-in'?'Clock-in recorded.':'Clock-out recorded.';await renderMyTime(content)}catch(e){await showPortalNotice('Attendance not recorded',e.message)}};$('#attClockIn',section)?.addEventListener('click',()=>punch('attendance-clock-in'));$('#attClockOut',section)?.addEventListener('click',()=>punch('attendance-clock-out'));const f=$('#attCorrectionForm',section);if(f)f.onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'attendance-correction',date:selected,...formData(f)})});flash='Correction request submitted.';await renderMyTime(content)}catch(err){$('#attCorrectionError',section).textContent=err.message}};
  }

  async function renderTeamAttendance(content, requestedDate){if(!['Managing Director','Regional Manager','Branch Manager','HR'].includes(user?.designation)&&role!=='admin')throw new Error('Team attendance is restricted to managers and HR.');const date=requestedDate||new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),data=await api('/api/portal?action=attendance-team&date='+date),rows=(data.employees||[]).map(e=>`<tr><td><strong>${esc(e.full_name)}</strong><small class="portal-cell-sub">${esc(e.employee_code||e.designation||'')}</small></td><td>${e.clock_in_at?new Date(e.clock_in_at).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}):'—'}</td><td>${e.clock_out_at?new Date(e.clock_out_at).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'}):'—'}</td><td>${esc(e.status||'Not clocked in')}</td><td>${e.regularized?'Regularized':'—'}</td></tr>`).join(''),corrections=(data.corrections||[]).map(c=>`<tr><td>${esc(c.employee_name)}</td><td>${esc(String(c.attendance_date).slice(0,10))}</td><td>${esc(c.reason)}</td><td><form data-att-review="${Number(c.id)}"><input class="portal-input" name="remarks" placeholder="Reviewer remarks"><button class="portal-button primary" name="decision" value="Approved">Approve</button><button class="portal-button" name="decision" value="Rejected">Reject</button></form></td></tr>`).join('');content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">MY TEAM</span><h2>Team Attendance &amp; Correction Approvals</h2><p class="portal-muted">Attendance in your authorized team scope.</p></div><label>Date<input class="portal-input" type="date" id="teamAttDate" value="${date}"></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Clock in</th><th>Clock out</th><th>Status</th><th>Correction</th></tr></thead><tbody>${rows||'<tr><td colspan="5">No employees found.</td></tr>'}</tbody></table></div></section><section class="portal-panel portal-hr-card"><h2>Pending correction requests</h2><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Date</th><th>Reason</th><th>Decision</th></tr></thead><tbody>${corrections||'<tr><td colspan="4">No pending corrections.</td></tr>'}</tbody></table></div></section></div>`;$('#teamAttDate',content).onchange=e=>renderTeamAttendance(content,e.target.value);$$('[data-att-review]',content).forEach(f=>f.onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'attendance-correction-review',id:Number(f.dataset.attReview),decision:e.submitter?.value||'Approved',remarks:f.elements.remarks.value})});flash='Correction reviewed.';await renderTeamAttendance(content)}catch(err){await showPortalNotice('Review not saved',err.message)}});}

  async function renderLeavePolicy(content) {
    if(user?.designation!=='HR')throw new Error('Leave policy administration is restricted to Human Resources.');
    await renderLeave(content);await splitLeaveAdminSections(content);
    const welcome=content.querySelector('.portal-hr-welcome');if(welcome){const h=welcome.querySelector('h2');const p=welcome.querySelector('p');if(h)h.textContent='Leave Policies';if(p)p.textContent='Configure annual leave entitlements and company holiday rules.';}
    const openButton=$('#openLeaveForm',content);if(openButton)openButton.remove();const modal=$('#leaveApplyPanel',content);if(modal)modal.remove();
    content.querySelectorAll('section.portal-panel.portal-hr-card').forEach(section=>{section.hidden=!(section.id==='holidayAdministrationSection'||/Leave policy settings/i.test(section.innerText||''));});
  }
  async function renderHolidayManagement(content) {
    if(role!=='admin'&&user?.designation!=='HR')throw new Error('Holiday calendar access is restricted to Human Resources and the Managing Director.');
    if(user?.designation==='Managing Director'){
      const data=await api('/api/portal?action=leave-requests&year='+new Date().getFullYear());const holidays=data.holidays||[],year=data.year||new Date().getFullYear();
      const holidayMap=new Map(holidays.map(h=>[String(h.date||'').slice(0,10),h.name||'Holiday']));
      const calendarMonths=Array.from({length:12},(_,month)=>{const first=new Date(year,month,1),startDate=new Date(year,month,1-first.getDay()),days=Array.from({length:42},(_,i)=>{const d=new Date(startDate);d.setDate(startDate.getDate()+i);const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,inMonth=d.getMonth()===month,name=holidayMap.get(key);const sunday=d.getDay()===0,secondSaturday=d.getDay()===6&&Math.ceil(d.getDate()/7)===2,weekend=sunday||d.getDay()===6;return `<span class=\"portal-exec-calendar-day ${inMonth?'':'is-outside'} ${name?'is-holiday':''} ${sunday?'is-sunday':''} ${weekend?'is-weekend':''} ${secondSaturday?'is-second-saturday':''}\" ${name?`title=\"${esc(name)}\"`:secondSaturday?'title=\"Second Saturday\"':sunday?'title=\"Sunday\"':''}><b>${d.getDate()}</b>${name?`<small>${esc(name)}</small>`:''}</span>`;}).join('');return `<article class=\"portal-exec-calendar-month\"><h3>${first.toLocaleDateString('en-IN',{month:'long'})}</h3><div class=\"portal-exec-calendar-week\">${['S','M','T','W','T','F','S'].map(d=>`<span>${d}</span>`).join('')}</div><div class=\"portal-exec-calendar-days\">${days}</div></article>`;}).join('');
      content.innerHTML=takeFlash()+`<div class=\"portal-hr-page portal-executive-holidays\"><section class=\"portal-panel portal-hr-card\"><div class=\"portal-panel-head\"><div><span class=\"portal-eyebrow\">WORK CALENDAR</span><h2>Holiday Calendar</h2><p class=\"portal-muted\">Plan around company holidays and view the full year at a glance.</p></div><span class=\"portal-status-pill\">${holidays.length} holidays · ${year}</span></div><div class=\"portal-exec-calendar-legend\" aria-label=\"Calendar legend\"><span><i style=\"background:#dff3e6;border:1px solid #9bc9ac\"></i>Company holiday</span><span><i style=\"background:#fff0df;border:1px solid #efc18b\"></i>Sunday / weekend</span><span><i style=\"background:#fbe2c5;border:1px solid #edc18a\"></i>Second Saturday</span><span><i style=\"background:#fff;border:1px solid #dce5df\"></i>Regular working day</span></div><div class=\"portal-exec-holiday-calendar\">${calendarMonths}</div></section><section class=\"portal-panel portal-hr-card\"><div class=\"portal-panel-head\"><div><h2>Holiday list</h2><p class=\"portal-muted\">Company holidays for ${year}. This is a read-only view for executive planning.</p></div></div><div class=\"portal-table-wrap\"><table class=\"portal-table\"><thead><tr><th>Date</th><th>Holiday</th><th>Day</th></tr></thead><tbody>${holidays.map(h=>{const d=String(h.date||'').slice(0,10),day=d?new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long'}):'—';return `<tr><td>${esc(d||'—')}</td><td><strong>${esc(h.name||'Holiday')}</strong></td><td>${esc(day)}</td></tr>`}).join('')||'<tr><td colspan=\"3\" class=\"portal-empty\">No holidays have been configured for this year.</td></tr>'}</tbody></table></div></section></div>`;return;
    }
    if(user?.designation!=='HR')throw new Error('Holiday calendar administration is restricted to Human Resources.');
    await renderLeave(content);await splitLeaveAdminSections(content);
    const welcome=content.querySelector('.portal-hr-welcome');if(welcome){const h=welcome.querySelector('h2');const p=welcome.querySelector('p');if(h)h.textContent='Holiday Calendar';if(p)p.textContent='View the company holiday calendar. Leave applications are available under My Leaves.';}
    const openButton=$('#openLeaveForm',content);if(openButton)openButton.remove();const modal=$('#leaveApplyPanel',content);if(modal)modal.remove();
    content.querySelectorAll('section.portal-panel.portal-hr-card').forEach(section=>{section.hidden=!(section.id==='holidayAdministrationSection'||/Holiday calendar/i.test(section.innerText||''));});
  }

  async function renderPromotionApprovals(content) {
    const data=await api('/api/portal?action=promotion-requests'),requests=data.requests||[],employees=data.employees||[],perms=data.permissions||{};
    const statusClass=x=>String(x||'').toLowerCase().replace(/\s+/g,'-');
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">CAREER &amp; REWARDS</span><h2>${isHrUser()?'Compensation &amp; Promotion Letters':'Promotion requests &amp; approvals'}</h2><p class="portal-muted">Branch Manager request → Regional Manager review → MD approval → HR issues the letter and applies the approved employee-record changes.</p></div><span class="portal-status-pill">${requests.filter(x=>['Pending Regional Review','Pending MD Approval','Pending HR Review'].includes(x.status)).length} pending</span></div><div class="portal-promotion-steps"><span class="complete">1 · Manager request</span><span>2 · Regional review</span><span>3 · MD approval</span><span>4 · HR letter &amp; records</span></div></section>${perms.canRequest?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Request an employee promotion</h2><p class="portal-muted">Select a direct or branch employee and document the business justification.</p></div></div><form id="promotionRequestForm" class="portal-form"><div class="portal-form-grid"><label>Employee<select class="portal-select" name="employeeId" required><option value="">Select employee</option>${employees.map(e=>`<option value="${Number(e.id)}">${esc(e.full_name)} · ${esc(e.employee_code||'')} · ${esc(e.designation||'Employee')}</option>`).join('')}</select></label><label>Proposed designation<select class="portal-select" name="proposedDesignation" required>${['Employee','Branch Manager','HR','Finance/Payroll','Central Operations','IT/Access Administrator','Security/Compliance'].map(x=>`<option>${x}</option>`).join('')}</select></label><label>Proposed annual CTC (₹, optional)<input class="portal-input" type="number" name="proposedAnnualCtc" min="1" step="0.01" placeholder="Leave blank to keep current CTC"></label><label class="portal-form-wide">Business justification<textarea class="portal-input" name="reason" minlength="10" maxlength="2000" rows="3" required placeholder="Summarize performance, expanded responsibilities and business need"></textarea></label></div><p class="form-error" id="promotionRequestError" role="alert"></p><button class="portal-button primary" type="submit">Submit for regional review</button></form></section>`:''}<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Promotion register</h2><p class="portal-muted">Full approval history, current status and decision notes.</p></div><label>Filter status<select class="portal-select" id="promotionStatusFilter"><option value="all">All statuses</option>${['Pending Regional Review','Pending MD Approval','Pending HR Review','Approved','Rejected'].map(x=>`<option>${x}</option>`).join('')}</select></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Current → proposed</th><th>Branch / region</th><th>Requested by</th><th>Status</th><th>Approval notes</th><th>Decision</th></tr></thead><tbody>${requests.map(x=>`<tr data-promotion-row data-status="${esc(x.status)}"><td><strong>${esc(x.employee_name)}</strong><br><small>${esc(x.employee_code||'')}</small></td><td>${esc(x.current_designation||'Employee')}<br><strong>→ ${esc(x.proposed_designation)}</strong>${x.proposed_annual_ctc?`<br><small>Proposed CTC: ₹${Number(x.proposed_annual_ctc).toLocaleString('en-IN')}</small>`:''}</td><td>${esc(x.branch_name||'Company-wide')}<br><small>${esc(x.region_name||'—')}</small></td><td>${esc(x.requested_by_name||'—')}<br><small>${esc(String(x.created_at||'').slice(0,10))}</small></td><td><span class="portal-hr-status ${statusClass(x.status)}">${esc(x.status)}</span></td><td><small>Regional: ${esc(x.regional_note||'—')}</small><br><small>MD: ${esc(x.md_note||'—')}</small></td><td>${perms.canReviewRegional&&x.status==='Pending Regional Review'?`<div class="portal-actions"><button class="portal-button primary" data-promotion-regional="${Number(x.id)}" data-decision="Approved">Approve</button><button class="portal-button portal-button-danger" data-promotion-regional="${Number(x.id)}" data-decision="Rejected">Reject</button></div>`:''}${perms.canReviewMD&&x.status==='Pending MD Approval'?`<div class="portal-actions"><button class="portal-button primary" data-promotion-md="${Number(x.id)}" data-decision="Approved">Approve &amp; send to HR</button><button class="portal-button portal-button-danger" data-promotion-md="${Number(x.id)}" data-decision="Rejected">Reject</button></div>`:''}${perms.canReviewHR&&x.status==='Pending HR Review'?`<div class="portal-actions"><button class="portal-button primary" data-promotion-hr="${Number(x.id)}" data-decision="Approved">Issue letter &amp; update records</button><button class="portal-button portal-button-danger" data-promotion-hr="${Number(x.id)}" data-decision="Rejected">Return / reject</button></div>`:''}${x.status==='Approved'?`<small>Effective ${esc(String(x.effective_date||'').slice(0,10)||'—')}</small>`:''}${(!perms.canReviewRegional||x.status!=='Pending Regional Review')&&(!perms.canReviewMD||x.status!=='Pending MD Approval')&&(!perms.canReviewHR||x.status!=='Pending HR Review')&&x.status!=='Approved'&&x.status!=='Rejected'?'Awaiting review':''}</td></tr>`).join('')||'<tr><td colspan="7" class="portal-empty">No promotion requests are available in your authorized scope.</td></tr>'}</tbody></table></div></section></div>`;
    const filter=$('#promotionStatusFilter',content);filter.onchange=()=>$$('[data-promotion-row]',content).forEach(row=>row.hidden=filter.value!=='all'&&row.dataset.status!==filter.value);
    const requestForm=$('#promotionRequestForm',content);if(requestForm)requestForm.onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'create-promotion-request',...formData(requestForm)})});flash='Promotion request submitted for Regional Manager review.';navigate('promotions');}catch(err){$('#promotionRequestError',content).textContent=err.message;}};
    $$('[data-promotion-regional]',content).forEach(btn=>btn.onclick=async()=>{const decision=btn.dataset.decision,note=await showPortalInputDialog({title:decision+' promotion',message:`Optional note for ${decision.toLowerCase()} decision.`,label:'Note',required:decision==='Rejected',confirmLabel:'Record decision'})||'';if(decision==='Rejected'&&!note.trim())return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-promotion-regional',id:Number(btn.dataset.promotionRegional),decision,note})});flash=`Regional review recorded: ${decision}.`;navigate('promotions');}catch(err){alert(err.message);}});
    $$('[data-promotion-md]',content).forEach(btn=>btn.onclick=async()=>{const decision=btn.dataset.decision,note=await showPortalInputDialog({title:'Final promotion decision',message:`Final decision note (${decision.toLowerCase()}).`,label:'Note',required:decision==='Rejected',confirmLabel:'Continue'})||'';if(decision==='Rejected'&&!note.trim())return;let effectiveDate=new Date().toISOString().slice(0,10);if(decision==='Approved'){effectiveDate=await showPortalInputDialog({title:'Effective date',message:'Promotion effective date.',label:'Effective date',type:'date',value:effectiveDate,required:true,confirmLabel:'Continue'})||'';if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate))return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-promotion-md',id:Number(btn.dataset.promotionMd),decision,note,effectiveDate})});flash=decision==='Approved'?'MD approval recorded. HR must issue the letter before employee records change.':'Promotion rejected.';navigate('promotions');}catch(err){alert(err.message);}});
    $$('[data-promotion-hr]',content).forEach(btn=>btn.onclick=async()=>{const decision=btn.dataset.decision;let note=await showPortalInputDialog({title:'HR promotion decision',message:decision==='Approved'?'Optional note for the HR issuance record.':'Explain why HR is returning this request.',label:'Note',required:decision==='Rejected',confirmLabel:'Continue'})||'';if(decision==='Rejected'&&!note.trim())return;if(decision==='Approved'){const issued=await showPortalActionDialog({title:'Issue promotion letter',message:'Issue the approved letter by email, CC the Branch Manager / Regional Manager / MD, and update the employee designation or compensation history?',confirmLabel:'Issue letter'});if(!issued||!issued.confirmed)return;}btn.disabled=true;try{const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-promotion-hr',id:Number(btn.dataset.promotionHr),decision,note})});flash=result.message||`HR decision recorded: ${decision}.`;navigate('promotions');}catch(err){btn.disabled=false;alert(err.message);}});
  }

  async function renderLenderCreate(content) {
    await renderLenderManagement(content);const section=Array.from(content.querySelectorAll('section')).find(x=>/Add lender/i.test(x.innerText||''));content.querySelectorAll('section').forEach(x=>{if(x!==section&&!/Lender Management/i.test(x.innerText||''))x.hidden=true;});if(section)section.hidden=false;
  }

  // Backward-compatible route name for older portal links and source-level tests.
  async function renderOrganizationManagement(content) { return renderEmployeeDirectory(content); }

  async function renderLeadershipScope(content) {
    const data=await api('/api/portal?action=org-directory');
    const designation=user?.designation||'Employee',isMd=role==='admin'||designation==='Managing Director',isRm=designation==='Regional Manager',isBm=designation==='Branch Manager';
    const region=(data.regions||[]).find(x=>Number(x.id)===Number(user?.region_id||0))||(isRm?(data.regions||[])[0]:null);
    const branch=(data.branches||[]).find(x=>Number(x.id)===Number(user?.branch_id||0))||(isBm?(data.branches||[])[0]:null);
    const title=isMd?'Company-wide authority':isRm?'Regional authority':isBm?'Branch authority':'Organizational access';
    const scopeLabel=isMd?'All regions and branches':isRm?(region?.name||'Assigned region'):isBm?(branch?.name||'Assigned branch'):'Your authorized scope';
    const matrix=[
      ['Organization structure', 'Create / edit / deactivate regions and branches', 'View and maintain branch details in assigned region', 'View own branch only'],
      ['Employees', 'Company-wide workforce oversight; approve onboarding', 'Manage employees across assigned region; no designation changes', 'Manage employees within own branch; no designation changes'],
      ['Leads', 'All regions, branches and unassigned intake', 'All assigned-region leads and branch allocation', 'Own-branch leads and employee allocation'],
      ['Targets', 'Set regional targets and company-wide oversight', 'Allocate branch and employee targets within region', 'Set frontline employee targets within branch'],
      ['Approvals', 'Final onboarding and promotion decisions', 'Regional promotion review; no final hiring decision', 'Raise promotion requests; no final designation changes'],
      ['Global controls', 'Configure SLA, global auto-allocation and company reports', 'Monitor scoped exceptions; no global policy changes', 'Monitor own-branch exceptions; no global policy changes']
    ];
    const roleIndex=isMd?1:isRm?2:isBm?3:0;
    content.innerHTML=takeFlash()+`<div class="portal-hr-page portal-sod-page"><section class="portal-exec-hero"><div><span class="portal-eyebrow">GOVERNANCE &amp; ACCOUNTABILITY</span><h1>Leadership Scope &amp; Separation of Duties</h1><p>Each leadership role operates only within its assigned organizational boundary. Higher-level oversight does not transfer day-to-day ownership away from the accountable manager.</p></div><div class="portal-exec-hero-meta"><span>Your role</span><strong>${esc(designation)}</strong><small>${esc(scopeLabel)}</small></div></section><div class="portal-lead-kpis"><article class="portal-lead-kpi"><span>People in scope</span><strong>${(data.employees||[]).length}</strong></article><article class="portal-lead-kpi"><span>Branches in scope</span><strong>${(data.branches||[]).length}</strong></article><article class="portal-lead-kpi"><span>Regions in scope</span><strong>${(data.regions||[]).length}</strong></article></div><section class="portal-panel"><div class="portal-panel-head"><div><h2>Authority matrix</h2><p class="portal-muted">Your column is highlighted. Controls are enforced by the server, not just by hiding navigation links.</p></div></div><div class="portal-table-wrap"><table class="portal-table portal-sod-matrix"><thead><tr><th>Responsibility</th><th>Managing Director</th><th>Regional Manager</th><th>Branch Manager</th></tr></thead><tbody>${matrix.map((r,i)=>`<tr><th>${esc(r[0])}</th>${r.slice(1).map((v,j)=>`<td class="${j+1===roleIndex?'is-current-scope':''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section><section class="portal-panel"><div class="portal-panel-head"><div><h2>Decision and escalation boundaries</h2><p class="portal-muted">The following controls preserve maker-checker separation and prevent cross-region or cross-branch changes.</p></div></div><div class="portal-sod-rule-grid"><article><strong>Managing Director</strong><p>Owns company-wide structure, final approvals, regional targets, global SLA and allocation policies, and company-wide analytics.</p></article><article><strong>Regional Manager</strong><p>Owns execution across branches in the assigned region, branch manager accountability, regional lead allocation, branch targets and regional promotion review.</p></article><article><strong>Branch Manager</strong><p>Owns branch execution, employee workload and lead allocation, frontline follow-ups, branch performance and employee target distribution.</p></article><article><strong>HR / control functions</strong><p>HR processes onboarding and employment administration. The Managing Director remains the final approver for new hires and management promotions.</p></article></div></section></div>`;
  }

  async function renderManagedLeads(content) {
    const body=await api('/api/portal?action=managed-leads');
    const leads=body.leads||[],employees=body.employees||[];
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Branch work queue</h2><p class="portal-muted">View and assign leads within your authorized ${esc(body.scope||'organization')} scope. Reassignment is audited.</p></div><span class="portal-status-pill">${leads.length} leads</span></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Reference / applicant</th><th>Product</th><th>Status</th><th>Assigned employee</th><th>Reassign</th></tr></thead><tbody>${leads.map(x=>`<tr><td><strong>${esc(x.reference_number||'—')}</strong><br>${esc(x.customer_name||'Applicant')}<br><small>${esc(x.phone||'')}</small></td><td>${esc(x.product_name||x.application_type||'—')}</td><td>${esc(x.status||'—')}</td><td>${esc(x.assigned_employee_name||'—')}</td><td><form class="portal-form managed-lead-reassign" data-managed-lead="${Number(x.id)}"><select class="portal-select" name="employeeId" required>${employees.map(e=>`<option value="${Number(e.id)}" ${Number(e.id)===Number(x.assigned_employee_id)?'selected':''}>${esc(e.full_name)}</option>`).join('')}</select><label>Reason<input class="portal-input" name="note" required maxlength="500" placeholder="Reason for assignment"></label><button class="portal-button" type="submit">Save assignment</button><p class="form-error" role="alert"></p></form></td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">No leads are assigned within your current scope.</td></tr>'}</tbody></table></div></section>`;
    $$('.managed-lead-reassign',content).forEach(form=>form.onsubmit=async event=>{event.preventDefault();const error=form.querySelector('.form-error');error.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'assign',id:Number(form.dataset.managedLead),...formData(form)})});flash='Lead reassigned and assignment history recorded.';navigate('managed-leads');}catch(err){error.textContent=err.message;}});
  }

  async function renderCrossBranchLeads(content) {
    const body=await api('/api/portal?action=cross-branch-leads');
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Cross-branch leads</h2><p class="portal-muted">Read-only operational visibility. Customer contact details, KYC, documents, editing, reassignment and exports are intentionally excluded.</p></div><span class="portal-status-pill">Read only</span></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Reference</th><th>Product</th><th>Branch</th><th>Assigned employee</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${(body.leads||[]).map(x=>`<tr><td>${esc(x.reference_number||'—')}</td><td>${esc(x.product_name||x.application_type||'—')}</td><td>${esc(x.branch_name||'—')}</td><td>${esc(x.assigned_employee_name||'—')}</td><td>${esc(x.status||'—')}</td><td>${esc(fmt(x.submitted_at))}</td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No cross-branch leads are available in your authorized scope.</td></tr>'}</tbody></table></div></section>`;
  }

  /* ---------- Employee team and organisation chart ---------- */
  async function renderTeam(content) {
    let body;
    try { body = await api('/api/portal?action=team'); }
    catch (error) {
      const status = error.status ? `HTTP ${Number(error.status)}` : 'Network / server error';
      const requestId = error.requestId ? ` · Request ID ${esc(error.requestId)}` : '';
      content.innerHTML = takeFlash() + `<section class="portal-panel"><h2>Organisation chart could not be loaded</h2><p class="form-error">${esc(error.message || 'The team API request failed.')}</p><p class="portal-muted">${status}${requestId}. Check the /api/portal?action=team request in the Network tab and the Node.js server log.</p><button class="portal-button" type="button" data-view="organization-management">Open Employee Directory</button></section>`;
      return;
    }
    const companyScope=body.scope==='company';
    const sourceMembers = body.members || [];
    // Resolve company reporting lines from organisation assignments on the client as
    // well as the API. This keeps the chart correct if an older API response still
    // contains stale employees.manager_id values (for example, BM -> MD).
    const companyMd = sourceMembers.find(person => person.designation === 'Managing Director');
    const regionalManagerByRegion = new Map(sourceMembers
      .filter(person => person.designation === 'Regional Manager' && Number(person.region_id) > 0)
      .map(person => [Number(person.region_id), person]));
    const branchManagerByBranch = new Map(sourceMembers
      .filter(person => person.designation === 'Branch Manager' && Number(person.branch_id) > 0)
      .map(person => [Number(person.branch_id), person]));
    const members = companyScope ? sourceMembers.map(person => {
      const designation = String(person.designation || 'Employee').trim();
      let parent = null;
      if (designation === 'Managing Director') parent = null;
      else if (designation === 'Regional Manager') parent = companyMd || null;
      else if (designation === 'Branch Manager') parent = regionalManagerByRegion.get(Number(person.region_id)) || companyMd || null;
      else if (['HR','Finance/Payroll','Central Operations','IT/Access Administrator','Security/Compliance'].includes(designation)) parent = companyMd || null;
      else parent = branchManagerByBranch.get(Number(person.branch_id)) || sourceMembers.find(candidate => Number(candidate.id) === Number(person.manager_id) && Number(candidate.id) !== Number(person.id)) || companyMd || null;
      return { ...person, manager_id: parent ? Number(parent.id) : null, manager_name: parent?.full_name || null };
    }) : sourceMembers;
    const manager = companyScope ? members.find(member=>member.designation==='Managing Director') : members.find(member => Number(member.id) === Number(body.managerId));
    const people = members.filter(member => Number(member.id) !== Number(manager?.id));
    const initials = name => esc(String(name||'?').split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase());
    const orgAvatar = person => `<span class="portal-org-avatar"><span class="portal-org-initials">${initials(person.full_name)}</span><img src="/api/profile-photo?userType=employee&userId=${Number(person.id)}" alt="" loading="lazy" onload="this.previousElementSibling.hidden=true" onerror="this.remove()"></span>`;
    const node = (person, kind='') => `<article class="portal-org-person ${kind}"><div class="portal-org-person-top">${orgAvatar(person)}</div><div class="portal-org-person-copy"><strong>${esc(person.full_name||'Employee')}</strong><span class="portal-org-person-role">${esc(person.designation||'Employee')}</span><div class="portal-org-person-meta">${person.job_title&&person.job_title!==person.designation?`<span>Job title: ${esc(person.job_title)}</span>`:''}<span>${esc(person.team_name||body.teamName||'Operations')}</span><span>${esc(person.email||'')}</span></div></div></article>`;
    const orgChildren=(person,depth=0,seen=new Set())=>{if(seen.has(Number(person.id)))return '';const nextSeen=new Set(seen);nextSeen.add(Number(person.id));const children=members.filter(x=>Number(x.manager_id)===Number(person.id));return `<div class="portal-org-child" data-org-depth="${depth}" style="--org-depth:${depth}">${node(person,depth===0?'portal-org-leader':'')} ${children.length?`<div class="portal-org-children">${children.map(child=>orgChildren(child,depth+1,nextSeen)).join('')}</div>`:''}</div>`;};
    const companyTree=members.filter(person=>!person.manager_id||!members.some(m=>Number(m.id)===Number(person.manager_id))).map(person=>orgChildren(person)).join('');
    content.innerHTML = takeFlash() + `<div class="portal-hr-page portal-organisation-page"><div class="portal-org-hero"><div><span class="portal-eyebrow">PEOPLE & ORGANISATION</span><h2>Organisation</h2><p>Explore your reporting structure, departments and colleagues in one place.</p><div class="portal-org-hero-tags"><span>${members.length} active people</span><span>${esc(body.teamName||'Operations')} department</span></div></div></div>
      <div class="portal-hr-stat-grid portal-org-stats"><article class="portal-hr-stat mint"><div class="portal-org-stat-icon">♧</div><span>People in your view</span><strong>${members.length}</strong><small>Active employees</small></article><article class="portal-hr-stat blue"><div class="portal-org-stat-icon">⌘</div><span>Reporting manager</span><strong class="portal-team-stat-name">${esc(manager?.full_name||'Not assigned')}</strong><small>${esc(manager?.designation||'Reporting line')}</small></article><article class="portal-hr-stat violet"><div class="portal-org-stat-icon">◎</div><span>Colleagues</span><strong>${people.length}</strong><small>People in your organisation view</small></article><article class="portal-hr-stat coral"><div class="portal-org-stat-icon">▦</div><span>Department</span><strong class="portal-team-stat-name">${esc(body.teamName||'Operations')}</strong><small>Team / business function</small></article></div>
      <section class="portal-panel portal-hr-card portal-org-workspace"><div class="portal-org-toolbar"><div><h3>People structure</h3><p>Company reporting lines, leadership and team structure.</p></div><div class="portal-org-toolbar-actions"><label class="portal-org-search"><span>⌕</span><input class="portal-input" id="teamSearch" placeholder="Search people, role, team…" aria-label="Search people"></label></div></div>
      <div class="portal-org-filter-row"><span class="portal-org-filter-label">YOUR ORGANISATION</span><span class="portal-org-department-chip">${esc(body.teamName||'Operations')}</span><span class="portal-org-filter-caption">Reporting lines · Active members</span></div>
      <div class="portal-org-chart-view" id="orgChartView">${companyScope?`<div class="portal-org-tree-recursive"><div class="portal-org-children portal-org-root-children">${companyTree||'<p class="portal-org-empty">No employee records are available.</p>'}</div></div>`:`<div class="portal-org-tree"><div class="portal-org-tree-level portal-org-top-level">${manager?node(manager,'portal-org-leader'): '<div class="portal-org-unassigned"><strong>Reporting manager not assigned</strong><span>Please contact your administrator to configure the reporting line.</span></div>'}</div>${people.length?`<div class="portal-org-tree-stem" aria-hidden="true"><span></span></div><div class="portal-org-tree-branch" aria-hidden="true"></div><div class="portal-org-tree-level portal-org-report-level">${people.map(person=>node(person,'')).join('')}</div>`:'<p class="portal-org-empty">No other active colleagues are available in this organisation view yet.</p>'}</div>`}</div>
      <div class="portal-org-footer"><span>Organisation data is based on approved employee and regional / branch assignments.</span><button class="portal-button" type="button" data-view="organization-management">Open Employee Directory</button></div></section></div>`;
    const search = $('#teamSearch',content);
    const chartView = $('#orgChartView',content);
    const branchLine = chartView.querySelector('.portal-org-tree-branch');
    if (branchLine && chartView.querySelectorAll('.portal-org-report-level .portal-org-person').length < 2) branchLine.hidden = true;
    const filterPeople = () => {
      const query=search.value.trim().toLowerCase();
      $$('.portal-org-person',chartView).forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(query));
      const stem=chartView.querySelector('.portal-org-tree-stem'),branch=chartView.querySelector('.portal-org-tree-branch');
      const visible=chartView.querySelectorAll('.portal-org-report-level .portal-org-person:not([hidden])').length;
      if(stem)stem.hidden=!visible;if(branch)branch.hidden=!visible;
    };
    search.oninput=filterPeople;
  }

  async function renderExitFormalities(content, mode = 'all') {
    const body=await api('/api/portal?action=exit-requests');const requests=body.requests||[];const mine=requests.filter(x=>Number(x.employee_id)===Number(user.id));const approvals=requests.filter(x=>Number(x.manager_id)===Number(user.id)&&['Pending','Cancellation Pending'].includes(x.status));
    const active=mine.some(x=>['Pending','Approved','Cancellation Pending'].includes(x.status));
    const mineRows=mine.map(x=>{const statusLabel=x.status==='Completed'?'Offboarded':x.status;const submitted=String(x.created_at||'').slice(0,10)||'—';const proposed=String(x.requested_last_working_day||'').slice(0,10)||'—';const confirmed=x.approved_last_working_day?String(x.approved_last_working_day).slice(0,10):'';return `<article class="portal-exit-row portal-exit-record portal-exit-record-card"><div class="portal-exit-record-main"><div class="portal-exit-record-heading"><div class="portal-exit-record-titlemark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M7 3.75h7l4.25 4.3v12.2a.0.0 0 0 1-.0 0H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z"/><path d="M14 4v4.5h4.5M8.5 13h7M8.5 16.5h5"/></svg></div><div class="portal-exit-record-title"><h4>Resignation request</h4><span>Submitted ${esc(submitted)}</span></div><span class="portal-exit-status-pill ${String(x.status).toLowerCase().replace(/\s+/g,'-')}">${esc(statusLabel)}</span></div><p class="portal-exit-reason">${esc(x.reason||'No reason recorded')}</p><div class="portal-exit-date-grid"><div><span>Proposed last working day</span><strong>${esc(proposed)}</strong></div>${confirmed?`<div><span>Confirmed last working day</span><strong>${esc(confirmed)}</strong></div>`:''}</div><button type="button" class="portal-exit-details-toggle" data-exit-details="${Number(x.id)}" aria-expanded="false">View resignation details <span aria-hidden="true">→</span></button><div class="portal-exit-details" id="exitDetails${Number(x.id)}" hidden><dl><div><dt>Reason</dt><dd>${esc(x.reason||'—')}</dd></div><div><dt>Reporting manager</dt><dd>${esc(x.manager_name||'—')}</dd></div><div><dt>Manager note</dt><dd>${esc(x.manager_note||'—')}</dd></div><div><dt>Cancellation reason</dt><dd>${esc(x.cancellation_reason||'—')}</dd></div><div><dt>Cancellation requested</dt><dd>${esc(String(x.cancellation_requested_at||'').slice(0,10)||'—')}</dd></div><div><dt>Cancellation reviewed</dt><dd>${esc(String(x.cancellation_reviewed_at||'').slice(0,10)||'—')}</dd></div></dl></div></div><div class="portal-exit-record-actions">${x.status==='Pending'?`<button type="button" class="portal-button portal-button-danger" data-withdraw-exit="${Number(x.id)}">Withdraw request</button>`:''}${x.status==='Approved'?`<form class="portal-exit-cancel-form" data-exit-cancel="${Number(x.id)}"><label>Reason for withdrawal<input class="portal-input" name="reason" required maxlength="2000" placeholder="Tell us why you want to withdraw"></label><button class="portal-button" type="submit">Request withdrawal</button></form>`:''}</div></article>`}).join('');
    const approvalRows=approvals.map(x=>`<article class="portal-exit-row"><div><strong>${esc(x.employee_name||'Employee')}</strong><p>${esc(x.status==='Cancellation Pending'?x.cancellation_reason||'Cancellation requested':x.reason||'')}</p><small>${esc(x.status)} · Proposed last day ${esc(String(x.requested_last_working_day).slice(0,10))}</small></div>${x.status==='Pending'?`<form class="portal-exit-review-form" data-exit-review="${Number(x.id)}"><label>Final working day<input class="portal-input" type="date" name="lastWorkingDay" value="${esc(String(x.requested_last_working_day).slice(0,10))}" required></label><input class="portal-input" name="note" placeholder="Manager note (optional)"><button class="portal-button primary" name="decision" value="Approved">Approve</button><button class="portal-button" name="decision" value="Rejected">Reject</button></form>`:`<form class="portal-exit-cancel-review" data-exit-cancel-review="${Number(x.id)}"><input class="portal-input" name="note" placeholder="Manager note (optional)"><button class="portal-button primary" name="decision" value="Approved">Approve cancellation</button><button class="portal-button" name="decision" value="Rejected">Decline</button></form>`}</article>`).join('');
    const hrExitView = mode==='employee-exits' && isHrUser();
    const selfExitView = mode==='self-exit';
    const employeeExitRows=requests.map(x=>`<tr><td><strong>${esc(x.employee_name||'Employee')}</strong><small class="portal-table-sub">${esc(x.employee_email||'')}</small></td><td>${esc(x.manager_name||'—')}</td><td>${esc(String(x.requested_last_working_day||'').slice(0,10)||'—')}</td><td>${esc(String(x.approved_last_working_day||'').slice(0,10)||'Pending')}</td><td><span class="portal-hr-status ${x.status==='Completed'?'approved':x.status==='Rejected'?'rejected':'pending'}">${esc(x.status==='Completed'?'Offboarded':x.status)}</span></td><td>${esc(String(x.created_at||'').slice(0,10)||'—')}</td></tr>`).join('');
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">MY TEAM</span><h2>${selfExitView?'Exit Formalities':hrExitView?'Employee Exit Formalities':'Exit Formalities'}</h2><p>${selfExitView?'Submit and track your own resignation request privately.':hrExitView?'Track employee resignation requests, manager decisions and offboarding status.':'Track resignation requests, manager decisions and withdrawal eligibility.'}</p></div>${role==='employee'&&!active&&!hrExitView?'<button class="portal-button primary" id="openExitForm">＋ Submit resignation</button>':''}</div>${role==='employee'&&!hrExitView?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h3>My resignation requests</h3><p class="portal-muted">Your proposed and manager-confirmed last working dates.</p></div></div>${mineRows||'<p class="portal-empty">No resignation request submitted.</p>'}</section>`:''}${hrExitView?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h3>Employee exit register</h3><p class="portal-muted">All employee resignation requests and their current offboarding status. Manager decisions remain with the employee’s reporting manager.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Employee</th><th>Reporting manager</th><th>Proposed last day</th><th>Confirmed last day</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${employeeExitRows||'<tr><td colspan="6" class="portal-empty">No employee exit requests have been submitted.</td></tr>'}</tbody></table></div></section>`:''}${!selfExitView&&(approvals.length||role==='admin')?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h3>Manager approvals</h3><p class="portal-muted">Review resignation and cancellation requests.</p></div></div>${approvalRows||'<p class="portal-empty">No exit approvals are waiting for you.</p>'}</section>`:''}${!selfExitView?`<section class="portal-panel portal-hr-card"><h3>How offboarding works</h3><ol class="portal-exit-steps"><li>Submit a reason and proposed last working day (default: 60 days from today).</li><li>Your reporting manager reviews the request and confirms or changes the final date.</li><li>On the confirmed last working day, open applications are transferred to the manager and your sign-in is deactivated.</li><li>Credentials are anonymised after the 24-hour post-exit period; employee and audit history remain available.</li></ol></section>`:''}${role==='employee'?`<div class="portal-leave-modal-backdrop" id="exitApplyPanel" hidden><section class="portal-panel portal-hr-card portal-leave-modal" role="dialog" aria-modal="true" aria-labelledby="exitModalTitle"><div class="portal-panel-head"><div><h2 id="exitModalTitle">Resignation request</h2><p class="portal-muted">Your proposed last working day defaults to 60 days from today.</p></div><button class="portal-button" id="closeExitForm" type="button" aria-label="Close">×</button></div><form class="portal-form" id="exitForm"><label>Reason for resignation<textarea class="portal-textarea" name="reason" required maxlength="2000" rows="4"></textarea></label><label>Proposed last working day<input class="portal-input" type="date" name="lastWorkingDay" id="exitLastDay" required></label><p class="form-error" id="exitError" role="alert"></p><button class="portal-button primary" type="submit">Send to manager</button></form></section></div>`:''}</div>`;
    if(role==='employee'&&$('#openExitForm',content))$('#openExitForm',content).onclick=()=>{const panel=$('#exitApplyPanel',content);panel.hidden=false;document.body.classList.add('portal-modal-open');const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+60);const day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');$('#exitLastDay',content).value=day;$('#exitLastDay',content).min=day;};
    if(role==='employee'&&$('#closeExitForm',content))$('#closeExitForm',content).onclick=()=>{$('#exitApplyPanel',content).hidden=true;document.body.classList.remove('portal-modal-open');};
    if(role==='employee'&&$('#exitForm',content))$('#exitForm',content).onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'create-exit-request',...formData(e.currentTarget)})});flash='Resignation request sent to your manager.';navigate(selfExitView?'self-exit':'exit-formalities');}catch(error){$('#exitError',content).textContent=error.message;}};
    $$('[data-exit-details]',content).forEach(button=>button.onclick=()=>{const panel=$(`#exitDetails${Number(button.dataset.exitDetails)}`,content);const open=panel.hidden;panel.hidden=!open;button.setAttribute('aria-expanded',String(open));button.textContent=open?'Hide resignation details':'View resignation details';});
    $$('[data-withdraw-exit]',content).forEach(button=>button.onclick=async()=>{if(!(await showPortalActionDialog({title:'Withdraw resignation',message:'Withdraw this pending resignation request?',confirmLabel:'Withdraw',tone:'danger'}))?.confirmed)return;button.disabled=true;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'withdraw-exit-request',id:Number(button.dataset.withdrawExit)})});flash='Your pending resignation request has been withdrawn.';navigate('exit-formalities');}catch(error){button.disabled=false;alert(error.message);}});
    $$('.portal-exit-review-form',content).forEach(form=>form.onsubmit=async e=>{e.preventDefault();const decision=e.submitter?.value||'Approved';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-exit-request',id:Number(form.dataset.exitReview),decision,...formData(form)})});flash='Resignation request reviewed.';navigate('exit-formalities');}catch(error){alert(error.message);}});
    $$('.portal-exit-cancel-form',content).forEach(form=>form.onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'request-exit-cancellation',id:Number(form.dataset.exitCancel),...formData(form)})});flash='Cancellation request sent to your manager.';navigate('exit-formalities');}catch(error){alert(error.message);}});
    $$('.portal-exit-cancel-review',content).forEach(form=>form.onsubmit=async e=>{e.preventDefault();const decision=e.submitter?.value||'Approved';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-exit-cancellation',id:Number(form.dataset.exitCancelReview),decision,...formData(form)})});flash='Cancellation request reviewed.';navigate('exit-formalities');}catch(error){alert(error.message);}});
  }

  async function renderTeamLeaveApprovals(content) {
    if (!['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)) {
      content.innerHTML = panel('Access restricted','<p class="portal-muted">Team leave approvals are available to managers. Use My Leaves to review requests and apply for leave.</p>'); return;
    }
    await renderLeave(content);
    const hero=content.querySelector('.portal-hr-welcome');
    const sections=Array.from(content.querySelectorAll('section.portal-panel'));
    const approvalSection=sections.find(section=>/Team approvals|Leave approvals/i.test(section.querySelector('h2')?.textContent||''));
    const emptySection=sections.find(section=>/No leave requests awaiting approval/i.test(section.textContent||''));
    const page=content.querySelector('.portal-hr-page');
    if(page)Array.from(page.children).forEach(child=>{if(child!==hero&&child!==approvalSection&&child!==emptySection)child.remove();});
    if(approvalSection) approvalSection.querySelector('h2').textContent='Team Leave Approvals';
    if(hero){hero.querySelector('h2').textContent='Team Leave Approvals';hero.querySelector('p').textContent='Review requests from employees who report to you. Decisions are recorded with a timestamp and optional note.';const apply=hero.querySelector('#openLeaveForm');if(apply)apply.remove();}
  }

  async function renderLeave(content, requestedYear) {
    const selectedYear=Number(requestedYear)||new Date().getFullYear();
    const isEmployeeSelfService=role==='employee'&&user?.designation!=='Managing Director';
    const body = await api('/api/portal?action=leave-requests&year='+selectedYear);
    const requests = body.requests || []; const balances=body.balances||[]; const holidays=body.holidays||[]; const policies=body.policies||[]; const holidayYear=body.year||new Date().getFullYear();
    const mine = user?.designation==='Managing Director'?[]:role==='admin' ? requests : requests.filter(item => Number(item.employee_id) === Number(user.id));
    const approvals = role==='admin' ? requests.filter(item=>item.status==='Pending') : requests.filter(item => Number(item.manager_id) === Number(user.id) && Number(item.employee_id) !== Number(user.id) && item.status === 'Pending');
    const counts = { all: mine.length, pending: mine.filter(x=>x.status==='Pending').length, approved: mine.filter(x=>x.status==='Approved').length, rejected: mine.filter(x=>x.status==='Rejected').length };
    const summary = `<div class="portal-hr-stat-grid"><article class="portal-hr-stat mint"><span>Total requests</span><strong>${counts.all}</strong><small>All leave applications</small></article><article class="portal-hr-stat blue"><span>Pending</span><strong>${counts.pending}</strong><small>Awaiting manager review</small></article><article class="portal-hr-stat violet"><span>Approved</span><strong>${counts.approved}</strong><small>Approved requests</small></article><article class="portal-hr-stat coral"><span>Rejected</span><strong>${counts.rejected}</strong><small>Requests not approved</small></article></div>`;
    const dateKey=value=>value instanceof Date?value.toISOString().slice(0,10):String(value||'').slice(0,10);
    const holidayCalendar=Array.from({length:12},(_,month)=>{const first=new Date(holidayYear,month,1).getDay(),days=new Date(holidayYear,month+1,0).getDate();const cells=Array.from({length:first},()=>'<span class="portal-calendar-blank"></span>').concat(Array.from({length:days},(_,index)=>{const day=index+1,date=`${holidayYear}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,holiday=holidays.find(item=>dateKey(item.date)===date),d=new Date(holidayYear,month,day),sunday=d.getDay()===0,secondSaturday=d.getDay()===6&&Math.ceil(day/7)===2,leave=requests.find(item=>['Pending','Approved'].includes(item.status)&&date>=dateKey(item.start_date)&&date<=dateKey(item.end_date)&&(role==='admin'||Number(item.employee_id)===Number(user.id)));const classes=['portal-calendar-day',holiday?'is-holiday':'',sunday?'is-sunday':'',secondSaturday?'is-second-saturday':'',leave?'is-applied-leave':''].filter(Boolean).join(' ');const title=[holiday?.name,sunday?'Sunday':secondSaturday?'Second Saturday':'',leave?`${leave.leave_type} · ${leave.status}`:''].filter(Boolean).join(' · ');return `<span class="${classes}" ${title?`title="${esc(title)}"`:''}>${day}${holiday?'<i></i>':''}</span>`;})).join('');return `<article class="portal-month-card"><h3>${new Date(holidayYear,month,1).toLocaleDateString('en-IN',{month:'long'})}</h3><div class="portal-month-weekdays"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div><div class="portal-month-days">${cells}</div></article>`;}).join('');
    const tableRows = mine.map(item=>`<tr><td><strong>${esc(item.leave_type)}</strong><small class="portal-cell-sub">${esc(item.reason)}</small></td><td>${esc(String(item.start_date).slice(0,10))}</td><td>${esc(String(item.end_date).slice(0,10))}</td><td>${Math.max(1,Math.round((new Date(item.end_date)-new Date(item.start_date))/86400000)+1)}</td><td>${esc(item.manager_name||'Assigned manager')}</td><td><span class="portal-hr-status ${String(item.status).toLowerCase()}">${esc(item.status)}</span></td><td>${esc(item.remarks||'—')}</td><td>${role==='employee'&&item.status==='Pending'?`<button class="portal-button portal-button-quiet portal-leave-cancel" type="button" data-cancel-leave="${Number(item.id)}">Cancel request</button>`:''}</td></tr>`).join('');
    content.innerHTML = takeFlash() + `<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">MY TEAM</span><h2>${user?.designation==='Managing Director'?'Leave Approvals':'My Leaves'}</h2><p>${user?.designation==='Managing Director'?'Review employee leave requests and decisions.':'Review your applied-leave history and submit a new leave request.'}</p></div>${isEmployeeSelfService?'<button class="portal-button primary" type="button" id="openLeaveForm">＋ Apply for leave</button>':''}</div>${user?.designation==='Managing Director'?'':summary}${(isEmployeeSelfService||isHrUser())?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Available leave balance · ${holidayYear}</h2></div></div><div class="portal-hr-stat-grid portal-time-balance-grid">${balances.length?balances.map(balance=>`<article class="portal-hr-stat mint"><span>${esc(balance.leaveType)}</span><strong>${balance.availableDays===null?'Unlimited':balance.availableDays}</strong><small>${balance.annualEntitlement===null?'Not capped':`${balance.approvedDays} approved · ${balance.pendingDays} pending of ${balance.annualEntitlement}`}</small></article>`).join(''):'<p class="portal-customer-search-copy">Leave balances are shown in employee accounts. Administrators can review and manage requests below.</p>'}</div></section>`:''}${user?.designation==='Managing Director'?'':`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Holiday calendar · ${holidayYear}</h2><p class="portal-muted">National holidays; regional and company-specific holidays</p></div><label class="portal-hr-inline-filter">Year <select class="portal-select portal-calendar-year-select" id="leaveCalendarYear">${Array.from({length:7},(_,i)=>new Date().getFullYear()-1+i).map(y=>`<option value="${y}" ${y===holidayYear?'selected':''}>${y}</option>`).join('')}</select></label></div><div class="portal-year-calendar">${holidayCalendar}</div><div class="portal-leave-legend"><span><i style="background:#e1f4e9"></i>Configured holiday</span><span><i style="background:#fff0df"></i>Sunday / second Saturday</span><span><i style="background:#e7e8ff"></i>Employee leave applied / approved</span></div></section>`}${isEmployeeSelfService?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>My leave requests</h2><p class="portal-muted">Your request history and current approval status.</p></div><label class="portal-hr-inline-filter">Status <select class="portal-select" id="leaveStatusFilter"><option value="all">All statuses</option><option>Pending</option><option>Approved</option><option>Rejected</option><option>Cancelled</option></select></label></div><div class="portal-table-wrap"><table class="portal-table portal-hr-table"><thead><tr><th>Leave details</th><th>From</th><th>To</th><th>Days</th><th>Approver</th><th>Status</th><th>Note</th><th>Action</th></tr></thead><tbody id="leaveRows">${tableRows||'<tr><td colspan="8" class="portal-empty">No leave requests yet. Use “Apply for leave” to submit your first request.</td></tr>'}</tbody></table></div></section>`:''}${isHrUser()?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Leave policy settings</h2><p class="portal-muted">Set annual entitlements. Proration applies from the employee joining month in the selected year.</p></div></div><form id="leavePolicyForm" class="portal-form"><div class="portal-form-grid">${['Casual Leave','Sick Leave','Earned Leave','Unpaid Leave'].map((name,i)=>{const p=policies.find(x=>x.leaveType===name)||{annualDays:[12,12,15,null][i],prorateByJoiningDate:i!==3};return `<label>${esc(name)} · days/year<input class="portal-input" type="number" name="quota_${i}" min="0" max="365" step="0.5" value="${p.annualDays===null?'':esc(String(p.annualDays))}" ${i===3?'placeholder="Blank = unlimited"':''}></label>`;}).join('')}</div><p class="form-error" id="leavePolicyError" role="alert"></p><button class="portal-button primary" type="submit">Save leave policy</button></form><div class="portal-panel-head portal-holiday-editor-head"><div><h3>Annual holiday calendar</h3><p class="portal-muted">Add or update a company holiday for ${holidayYear}.</p></div></div><form id="holidayForm" class="portal-form portal-holiday-editor"><label>Holiday name<input class="portal-input" name="name" required maxlength="160" placeholder="e.g. Diwali"></label><label>Date<input class="portal-input" type="date" name="date" required value="${holidayYear}-01-01"></label><button class="portal-button primary" type="submit">Save holiday</button></form><div class="portal-holiday-admin-list">${holidays.map(h=>`<div><span><strong>${esc(h.name)}</strong><small>${esc(dateKey(h.date))}</small></span><button class="portal-button portal-holiday-delete" type="button" data-delete-holiday="${Number(h.id||0)}" ${!h.id?'disabled':''}>Remove</button></div>`).join('')||'<p class="portal-muted">No holidays configured for this year yet.</p>'}</div></section>`:''}${approvals.length?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>${user?.designation==='Managing Director'?'Leave approvals':'Team approvals'}</h2><p class="portal-muted">Requests waiting for your decision.</p></div><span class="portal-hr-count">${approvals.length} pending</span></div><div class="portal-table-wrap"><table class="portal-table portal-hr-table"><thead><tr><th>Employee</th><th>Leave type</th><th>Dates</th><th>Reason</th><th>Decision</th></tr></thead><tbody>${approvals.map(item=>`<tr><td><strong>${esc(item.employee_name)}</strong></td><td>${esc(item.leave_type)}</td><td>${esc(item.start_date)} – ${esc(item.end_date)}</td><td>${esc(item.reason)}</td><td><form class="portal-leave-review" data-leave-review="${Number(item.id)}"><select class="portal-select" name="decision"><option value="Approved">Approve</option><option value="Rejected">Reject</option></select><input class="portal-input" name="note" placeholder="Optional note"><button class="portal-button primary" type="submit">Save</button></form></td></tr>`).join('')}</tbody></table></div></section>`:''}${!approvals.length&&!isEmployeeSelfService?`<section class="portal-panel portal-hr-card portal-empty-state-card"><div class="portal-empty-state-icon">✓</div><span class="portal-eyebrow">ALL CAUGHT UP</span><h2>No leave requests awaiting approval</h2><p class="portal-muted">New requests from employees in your approval scope will appear here. You can review the holiday calendar while you wait.</p><button class="portal-button" type="button" data-view="holidays">View holiday calendar</button></section>`:''}${isEmployeeSelfService?`<div class="portal-leave-modal-backdrop" id="leaveApplyPanel" hidden><section class="portal-panel portal-hr-card portal-leave-modal" role="dialog" aria-modal="true" aria-labelledby="leaveModalTitle"><div class="portal-panel-head"><div><h2 id="leaveModalTitle">Apply for leave</h2><p class="portal-muted">Choose the dates and add a short reason for your manager.</p></div><button class="portal-button" id="closeLeaveForm" type="button" aria-label="Close leave form">×</button></div><form class="portal-form" id="leaveForm"><div class="portal-form-grid"><label>Leave type<select class="portal-select" name="leaveType" required><option value="">Select leave type</option><option>Casual Leave</option><option>Sick Leave</option><option>Earned Leave</option><option>Unpaid Leave</option><option>Other</option></select></label><label>From<input class="portal-input" type="date" name="startDate" required></label><label>To<input class="portal-input" type="date" name="endDate" required></label></div><label>Reason<textarea class="portal-textarea" name="reason" rows="3" maxlength="2000" required placeholder="Briefly explain your request"></textarea></label><p class="form-error" id="leaveError" role="alert"></p><button class="portal-button primary" type="submit">Submit request</button></form></section></div>`:''}</div>`;
    if(isEmployeeSelfService)$('#openLeaveForm',content).onclick=()=>{const p=$('#leaveApplyPanel',content);p.hidden=false;document.body.classList.add('portal-modal-open');$('#leaveForm',content).elements.leaveType.focus();};
    if(isEmployeeSelfService)$('#closeLeaveForm',content).onclick=()=>{const p=$('#leaveApplyPanel',content);p.hidden=true;document.body.classList.remove('portal-modal-open');};
    if(isEmployeeSelfService)$('#leaveApplyPanel',content).addEventListener('click',event=>{if(event.target.id==='leaveApplyPanel'){$('#leaveApplyPanel',content).hidden=true;document.body.classList.remove('portal-modal-open');}});
    const leaveStatusFilter=$('#leaveStatusFilter',content);if(leaveStatusFilter)leaveStatusFilter.onchange=()=>{$$('#leaveRows tr',content).forEach((tr,i)=>{const status=mine[i]?.status||'';tr.hidden=leaveStatusFilter.value!=='all'&&status!==leaveStatusFilter.value;});};
    const leaveCalendarYear=$('#leaveCalendarYear',content);if(leaveCalendarYear)leaveCalendarYear.onchange=()=>renderLeave(content,Number(leaveCalendarYear.value));
    const leaveCancelModal=document.createElement('div');
    leaveCancelModal.className='portal-leave-confirm-backdrop';
    leaveCancelModal.hidden=true;
    leaveCancelModal.innerHTML='<section class="portal-leave-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="leaveCancelTitle" aria-describedby="leaveCancelMessage"><span class="portal-leave-confirm-mark" aria-hidden="true">!</span><h2 id="leaveCancelTitle">Cancel leave request?</h2><p id="leaveCancelMessage">Cancel this pending leave request? The pending days will be released back to your available balance.</p><div class="portal-leave-confirm-actions"><button class="portal-button" id="leaveCancelNo" type="button">Keep request</button><button class="portal-button primary" id="leaveCancelYes" type="button">Yes, cancel</button></div></section>';
    content.appendChild(leaveCancelModal);
    const leaveCancelTitle=$('#leaveCancelTitle',leaveCancelModal),leaveCancelMessage=$('#leaveCancelMessage',leaveCancelModal),leaveCancelNo=$('#leaveCancelNo',leaveCancelModal),leaveCancelYes=$('#leaveCancelYes',leaveCancelModal);
    let leaveCancelTarget=null,leaveCancelBusy=false;
    const closeLeaveCancelModal=()=>{leaveCancelModal.hidden=true;leaveCancelTarget=null;leaveCancelBusy=false;leaveCancelNo.hidden=false;leaveCancelYes.disabled=false;leaveCancelYes.textContent='Yes, cancel';};
    const showLeaveCancelError=message=>{leaveCancelTitle.textContent='Unable to cancel request';leaveCancelMessage.textContent=message||'The leave request could not be cancelled. Please try again.';leaveCancelNo.hidden=true;leaveCancelYes.disabled=false;leaveCancelYes.textContent='OK';leaveCancelTarget=null;leaveCancelModal.hidden=false;leaveCancelYes.focus();};
    leaveCancelNo.onclick=closeLeaveCancelModal;
    leaveCancelModal.addEventListener('click',event=>{if(event.target===leaveCancelModal)closeLeaveCancelModal();});
    leaveCancelYes.onclick=async()=>{
      if(!leaveCancelTarget){closeLeaveCancelModal();return;}
      if(leaveCancelBusy)return;
      leaveCancelBusy=true;leaveCancelYes.disabled=true;leaveCancelYes.textContent='Cancelling…';
      const button=leaveCancelTarget;button.disabled=true;
      try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'cancel-leave-request',id:Number(button.dataset.cancelLeave)})});closeLeaveCancelModal();flash='Pending leave request cancelled. Your available balance has been recalculated.';navigate('leave');}
      catch(error){button.disabled=false;leaveCancelBusy=false;showLeaveCancelError(error.message);}
    };
    if(role==='admin'||isHrUser()){const policyForm=$('#leavePolicyForm',content);if(policyForm)policyForm.onsubmit=async event=>{event.preventDefault();const f=event.currentTarget;const policies=['Casual Leave','Sick Leave','Earned Leave','Unpaid Leave'].map((leaveType,i)=>({leaveType,annualDays:f.elements[`quota_${i}`].value===''?null:Number(f.elements[`quota_${i}`].value),prorateByJoiningDate:i!==3}));try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-leave-policy',policies})});flash='Leave policy saved.';navigate('leave');}catch(e){const errorNode=$('#leavePolicyError',content);if(errorNode)errorNode.textContent=e.message;else alert(e.message);}};const holidayForm=$('#holidayForm',content);if(holidayForm)holidayForm.onsubmit=async event=>{event.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-holiday',...formData(holidayForm)})});flash='Holiday saved.';navigate('leave');}catch(e){alert(e.message);}};$$('[data-delete-holiday]',content).forEach(button=>button.onclick=async()=>{if(!button.dataset.deleteHoliday||!confirm('Remove this holiday from the calendar?'))return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'delete-holiday',id:Number(button.dataset.deleteHoliday)})});flash='Holiday removed.';navigate('leave');}catch(e){alert(e.message);}});}
    $$('[data-cancel-leave]',content).forEach(button=>button.onclick=()=>{leaveCancelTarget=button;leaveCancelTitle.textContent='Cancel leave request?';leaveCancelMessage.textContent='Cancel this pending leave request? The pending days will be released back to your available balance.';leaveCancelNo.hidden=false;leaveCancelYes.textContent='Yes, cancel';leaveCancelYes.disabled=false;leaveCancelModal.hidden=false;leaveCancelNo.focus();});
    $$('.portal-leave-review',content).forEach(form=>form.onsubmit=async event=>{event.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'review-leave-request',id:Number(form.dataset.leaveReview),...formData(form)})});flash='Leave request reviewed.';navigate('leave');}catch(error){alert(error.message);}});
    const form=$('#leaveForm',content);if(form){form.elements.startDate.min=new Date().toISOString().slice(0,10);form.elements.endDate.min=form.elements.startDate.min;form.elements.startDate.addEventListener('change',()=>{form.elements.endDate.min=form.elements.startDate.value;});
    form.onsubmit=async event=>{event.preventDefault();const error=$('#leaveError',content);error.textContent='';if(form.elements.endDate.value<form.elements.startDate.value){error.textContent='End date must be on or after the start date.';return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'create-leave-request',...formData(form)})});flash='Leave request submitted to your manager.';document.body.classList.remove('portal-modal-open');navigate('leave');}catch(e){error.textContent=e.message;}};}
  }

  async function renderMyDocuments(content) {
    if (role !== 'employee' && role !== 'admin') throw new Error('My Documents is available only to signed-in employees.');
    const data = await api('/api/employee-hr-documents?scope=self');
    const docs = data.documents || [], requests = data.documentRequests || [];
    const templates = (data.templates || []).filter(t => !['form-16','form-12b'].includes(t.id));
    const requestTypes = [
      ['appointment-letter','Appointment letter copy'],['hike-letter','Hike / compensation revision letter'],
      ['salary-certificate','Salary certificate'],['employment-verification','Employment verification letter'],
      ['confirmation-letter','Employment confirmation letter'],['promotion-letter','Promotion letter'],['appraisal-letter','Performance appraisal letter'],
      ['service-letter','Service letter'],['experience-letter','Experience certificate'],
      ['relieving-letter','Relieving letter'],['noc-letter','No-objection certificate (NOC)'],['other-letter','Other / custom HR letter']
    ];
    content.innerHTML = takeFlash() + `<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">MY EMPLOYMENT</span><h2>My Documents</h2><p>Access your personal employment documents, generate eligible records and request official letters from HR.</p></div></div>
      ${templates.length ? `<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Available self-service documents</h2><p class="portal-muted">Generated from your verified employee records. Official letters requiring HR review should be requested below.</p></div></div><div class="portal-employee-doc-grid">${templates.map(t=>`<article class="portal-employee-doc portal-employee-doc-template"><div class="portal-employee-doc-template-copy"><strong>${esc(t.title)}</strong><span>${esc(t.description||'')}</span>${!t.available?`<small class="portal-doc-unavailable-reason">${esc(t.reason||'Not available yet.')}</small>`:''}</div><button class="portal-button ${t.available?'primary':''}" type="button" data-generate-my-doc="${esc(t.id)}" ${t.available?'':'disabled'}>${t.available?'Generate PDF':'Not available'}</button></article>`).join('')}</div></section>` : ''}
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Request a document from HR</h2><p class="portal-muted">Submit a request for a document that needs HR review or official issuance.</p></div></div><form class="portal-form" id="myDocumentRequestForm"><div class="portal-form-grid"><label>Document type<select class="portal-select" name="type" required>${requestTypes.map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label>Reason / purpose<textarea class="portal-input" name="notes" rows="2" maxlength="1000" required placeholder="Explain why you need this document"></textarea></label></div><p class="form-error" id="myDocumentRequestError" role="alert"></p><button class="portal-button primary" type="submit">Submit document request</button></form><div class="portal-panel-head" style="margin-top:20px"><div><h3>My document requests</h3><p class="portal-muted">Track requests submitted to HR and the status of each request.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Requested</th><th>Document</th><th>Purpose</th><th>Status</th><th>Issued document</th></tr></thead><tbody>${requests.map(r=>`<tr><td>${esc(String(r.requested_at||'').slice(0,10))}</td><td>${esc(r.document_type||'')}</td><td>${esc(r.notes||'—')}</td><td>${esc(r.status||'Pending')}</td><td>${r.fulfilled_document_id?`<a class="portal-inline-link" href="/api/employee-hr-documents?id=${Number(r.fulfilled_document_id)}">Download</a>`:'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="portal-empty">You have not requested any documents yet.</td></tr>'}</tbody></table></div></section>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>My issued documents</h2><p class="portal-muted">Documents issued or shared with your employee profile.</p></div><span class="portal-status-pill">${docs.length} documents</span></div><div class="portal-employee-doc-grid">${docs.map(d=>`<article class="portal-employee-doc"><div class="portal-employee-doc-template-copy"><strong>${esc(d.title||'HR document')}</strong><span>${esc(d.category||'Employment')} · ${esc(String(d.created_at||'').slice(0,10))}</span></div><a class="portal-button" href="/api/employee-hr-documents?id=${Number(d.id)}">Download</a></article>`).join('')||'<p class="portal-empty">No documents have been issued to your profile yet.</p>'}</div></section></div>`;
    const requestForm = $('#myDocumentRequestForm', content);
    if (requestForm) requestForm.onsubmit = async event => {
      event.preventDefault(); const error = $('#myDocumentRequestError', content); error.textContent = '';
      try { const response = await fetch('/api/employee-hr-documents', {method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'request',...formData(requestForm)})}); const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not submit document request.'); flash = 'Document request submitted to HR.'; navigate('my-documents'); }
      catch (err) { error.textContent = err.message; }
    };
    $$('[data-generate-my-doc]', content).forEach(button => button.onclick = async () => {
      button.disabled = true; const original = button.textContent; button.textContent = 'Generating…';
      try { const response = await fetch('/api/employee-hr-documents', {method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate',type:button.dataset.generateMyDoc})}); if (!response.ok) { let message='Document generation failed.'; try { const result=await response.json(); message=result.error||message; } catch {} throw new Error(message); } const blob=await response.blob(); const disposition=response.headers.get('Content-Disposition')||''; const filename=disposition.match(/filename="?([^";]+)"?/i)?.[1]||`${button.dataset.generateMyDoc}.pdf`; const objectUrl=URL.createObjectURL(blob); const link=document.createElement('a'); link.href=objectUrl; link.download=filename; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(objectUrl); flash='Your document has been generated and downloaded.'; }
      catch (err) { alert(err.message); } finally { button.disabled=false; button.textContent=original; }
    });
  }

  async function renderEmployeeDocuments(content) {
    if(role!=='employee'&&role!=='admin')throw new Error('Employee documents are available only to signed-in employee accounts.');
    const data=await api('/api/employee-hr-documents');
    const docs=data.documents||[];
    const templates=data.templates||[];
    const categories=['Appointment Letter','HR / Address Proof','Hike Letter','Salary Certificate','Form 16','Form 12B','ESIC Letter','UAN / PF Letter','Service Letter','Relieving Letter','Experience Letter','Other'];
    const generated=templates.filter(t=>!['form-16','form-12b'].includes(t.id));
    const statutory=templates.filter(t=>['form-16','form-12b'].includes(t.id));
    content.innerHTML=`<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">EMPLOYEE SERVICES</span><h2>${isHrUser()?'People Documents & Letters':'My Documents'}</h2><p>${isHrUser()?'Review employee document requests, issue official letters and share verified HR records.':'Generate eligible employment letters from your HR records and download documents issued by HR.'}</p></div></div>
      ${role==='employee'&&user?.designation!=='HR'?`<section class="portal-panel portal-hr-card portal-hr-generated-documents"><div class="portal-panel-head"><div><h2>Generate your HR documents</h2><p class="portal-muted">Documents are generated only when the required information is present in your employee record.</p></div></div><div class="portal-employee-doc-grid">${generated.map(t=>`<article class="portal-employee-doc portal-employee-doc-template"><div class="portal-employee-doc-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/></svg></div><div class="portal-employee-doc-template-copy"><strong>${esc(t.title)}</strong><span>${esc(t.description)}</span>${t.disclaimer?`<small>${esc(t.disclaimer)}</small>`:''}${!t.available?`<small class="portal-doc-unavailable-reason">${esc(t.reason||'Not available yet.')}</small>`:''}</div><button class="portal-button ${t.available?'primary':''}" type="button" data-generate-hr-doc="${esc(t.id)}" ${t.available?'':'disabled'}>${t.available?'Generate PDF':'Not available'}</button></article>`).join('')}</div></section>
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Statutory tax documents</h2><p class="portal-muted">Form 16 and Form 12B must be uploaded by HR from verified tax records. They are not recreated from salary estimates.</p></div></div><div class="portal-employee-doc-grid">${statutory.map(t=>`<article class="portal-employee-doc portal-employee-doc-template"><div class="portal-employee-doc-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l4 4v14H6zM14 3v5h5"/></svg></div><div class="portal-employee-doc-template-copy"><strong>${esc(t.title)}</strong><span>${esc(t.description)}</span><small>${t.available?'Issued by HR and listed under My documents.':'Awaiting verified document from HR.'}</small></div><span class="portal-hr-status ${t.available?'approved':'pending'}">${t.available?'Available':'HR upload required'}</span></article>`).join('')}</div></section>`:''}
      <section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>${isHrUser()?'Issued employee documents':'My documents'}</h2><p class="portal-muted">${isHrUser()?'Review the documents issued to employees and share verified HR records.':'Documents shared by HR and previously issued documents are available here for secure download.'}</p></div></div><div class="portal-employee-doc-grid">${docs.map(d=>`<article class="portal-employee-doc"><div class="portal-employee-doc-icon"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/></svg></div><div><strong>${esc(d.title)}</strong><span>${isHrUser()?`${esc((data.employees||[]).find(e=>Number(e.id)===Number(d.employee_id))?.full_name||'Employee')} · `:''}${esc(d.category)} · ${esc(String(d.created_at||'').slice(0,10))}</span></div><a class="portal-button" href="/api/employee-hr-documents?id=${Number(d.id)}">Download</a></article>`).join('')||'<p class="portal-empty">No HR documents have been shared with you yet.</p>'}</div></section>${isHrUser()?`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Upload employee document</h2><p class="portal-muted">Share verified letters, statutory documents and certificates with an employee.</p></div></div><form class="portal-form" id="hrDocumentForm"><div class="portal-form-grid"><label>Employee<select class="portal-select" name="employeeId" required>${(data.employees||[]).map(e=>`<option value="${Number(e.id)}">${esc(e.full_name)} (${esc(e.employee_code||'Employee')})</option>`).join('')}</select></label><label>Document type<select class="portal-select" name="category">${categories.map(c=>`<option>${c}</option>`).join('')}</select></label><label>Document title<input class="portal-input" name="title" maxlength="160" required></label><label>File<input class="portal-input" name="document" type="file" accept=".pdf,.jpg,.jpeg,.png" required></label></div><p class="form-error" id="hrDocumentError"></p><button class="portal-button primary" type="submit">Upload and share</button></form><div class="portal-panel-head" style="margin-top:24px"><div><h3>Generate employee documents</h3><p class="portal-muted">Generate a letter for an employee on request or as an ad-hoc HR action. The PDF is saved to the employee record and emailed where possible.</p></div></div><form class="portal-form" id="hrGenerateDocumentForm"><input type="hidden" name="requestId"><div class="portal-form-grid"><label>Employee<select class="portal-select" name="employeeId" required><option value="">Select employee</option>${(data.employees||[]).map(e=>`<option value="${Number(e.id)}">${esc(e.full_name)} (${esc(e.employee_code||'Employee')} · ${e.is_active?'Active':'Former'})</option>`).join('')}</select></label><label>Document type<select class="portal-select" name="type" required><option value="appointment-letter">Appointment letter</option><option value="hike-letter">Hike / compensation revision letter</option><option value="salary-certificate">Salary certificate</option><option value="employment-verification">Employment verification letter</option><option value="confirmation-letter">Employment confirmation letter</option><option value="promotion-letter">Promotion letter</option><option value="appraisal-letter">Performance appraisal letter</option><option value="service-letter">Service / experience letter</option><option value="experience-letter">Experience certificate</option><option value="relieving-letter">Relieving letter</option><option value="noc-letter">No-objection certificate (NOC)</option><option value="warning-letter">Warning / corrective-action letter</option><option value="appreciation-letter">Appreciation letter</option><option value="other-letter">Other / custom HR letter</option></select></label><label>Effective date (optional)<input class="portal-input" type="date" name="effectiveDate"></label><label>Custom title (for Other / custom letter)<input class="portal-input" name="customTitle" maxlength="120" placeholder="e.g. Bank NOC / role change letter"></label><label>Reference / request number (optional)<input class="portal-input" name="requestReference" maxlength="100" placeholder="HR request or approval reference"></label></div><label>Letter details / approved wording<textarea class="portal-input" name="notes" rows="4" maxlength="3000" placeholder="Enter approved details, purpose, effective terms or request context. Do not include passwords or unnecessary sensitive data."></textarea></label><p class="form-error" id="hrGenerateDocumentError" role="alert"></p><button class="portal-button primary" type="submit">Generate, save and email document</button></form><div class="portal-panel-head" style="margin-top:24px"><div><h3>Candidate appointment letters</h3><p class="portal-muted">Send the approved offer to the candidate. HR action only: the system generates the appointment letter with the MD-approved salary stack, saves it to the application and emails it as a PDF attachment.</p></div></div><form class="portal-form" id="candidateAppointmentLetterForm"><div class="portal-form-grid"><label>Candidate application<select class="portal-select" name="applicationId" required><option value="">Select eligible candidate</option>${(data.candidateApplications||[]).map(c=>`<option value="${Number(c.application_id)}">${esc(c.full_name)} · ${esc(c.job_title)} · ${esc(c.application_number)} · ${esc(c.stage)}</option>`).join('')}</select></label><label>Proposed effective date<input class="portal-input" type="date" name="effectiveDate" required value="${new Date().toISOString().slice(0,10)}"></label></div><label>Approved terms / joining instructions (optional)<textarea class="portal-input" name="notes" rows="3" maxlength="2500" placeholder="Add approved conditions, joining instructions or special terms."></textarea></label><p class="form-error" id="candidateAppointmentLetterError" role="alert"></p><button class="portal-button primary" type="submit" ${(data.candidateApplications||[]).length?'':'disabled'}>Send offer to candidate (email appointment letter)</button></form><div class="portal-panel-head" style="margin-top:24px"><div><h3>Issued candidate appointment letters</h3><p class="portal-muted">Previously generated letters are retained in the candidate application record.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Candidate</th><th>Job profile</th><th>Application</th><th>Effective date</th><th>Issued</th><th>Document</th></tr></thead><tbody>${(data.candidateDocuments||[]).map(d=>`<tr><td>${esc(d.candidate_name||'Candidate')}</td><td>${esc(d.job_title||'—')}</td><td>${esc(d.application_number||'—')}</td><td>${esc(String(d.effective_date||'').slice(0,10)||'—')}</td><td>${esc(String(d.created_at||'').slice(0,10))}</td><td><a class="portal-inline-link" href="/api/employee-hr-documents?candidateDocumentId=${Number(d.id)}">Download PDF</a></td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No candidate appointment letters have been issued yet.</td></tr>'}</tbody></table></div><div class="portal-panel-head" style="margin-top:24px"><div><h3>Generate exit documents</h3><p class="portal-muted">After offboarding is completed, generate a service or relieving letter. The PDF is saved to the employee record and emailed as an attachment.</p></div></div><form class="portal-form" id="hrExitDocumentForm"><div class="portal-form-grid"><label>Former employee<select class="portal-select" name="employeeId" required>${(data.employees||[]).map(e=>`<option value="${Number(e.id)}">${esc(e.full_name)} (${esc(e.employee_code||'Employee')} · ${e.is_active?'Active':'Former'})</option>`).join('')}</select></label><label>Document type<select class="portal-select" name="type"><option value="service-letter">Service / experience letter</option><option value="relieving-letter">Relieving letter</option></select></label></div><p class="form-error" id="hrExitDocumentError" role="alert"></p><button class="portal-button primary" type="submit">Generate and email PDF</button></form></section>`:''}</div>`;
    const form=$('#hrDocumentForm',content);if(form)form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form);try{const r=await fetch('/api/employee-hr-documents',{method:'POST',body:fd,credentials:'same-origin'});const result=await r.json();if(!r.ok)throw new Error(result.error||'Upload failed');flash='Employee document uploaded.';navigate('employee-documents');}catch(err){$('#hrDocumentError',content).textContent=err.message;}};
    const employeeRequestForm=$('#employeeDocumentRequestForm',content);if(employeeRequestForm)employeeRequestForm.onsubmit=async e=>{e.preventDefault();const error=$('#employeeDocumentRequestError',content);error.textContent='';try{const result=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'request',...formData(employeeRequestForm)})});const body=await result.json();if(!result.ok)throw new Error(body.error||'Could not submit document request.');flash='Document request submitted to HR.';navigate('employee-documents');}catch(err){error.textContent=err.message;}};
    $$('[data-generate-request]',content).forEach(button=>button.onclick=()=>{const form=$('#hrGenerateDocumentForm',content);if(!form)return;form.elements.employeeId.value=button.dataset.requestEmployee;form.elements.type.value=button.dataset.requestType;form.elements.notes.value=button.dataset.requestNotes||'';form.elements.requestReference.value=`DOC-REQ-${button.dataset.generateRequest}`;form.elements.requestId.value=button.dataset.generateRequest;form.elements.employeeId.focus();form.scrollIntoView({behavior:'smooth',block:'center'});});
    const generateForm=$('#hrGenerateDocumentForm',content);if(generateForm)generateForm.onsubmit=async e=>{e.preventDefault();const error=$('#hrGenerateDocumentError',content);error.textContent='';const values=formData(generateForm);try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate',...values,employeeId:Number(values.employeeId)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not generate document.');error.textContent=result.message||'Document generated.';error.classList.add('success');if(result.documentId){const link=document.createElement('a');link.href=`/api/employee-hr-documents?id=${Number(result.documentId)}`;link.textContent=' Download generated PDF';link.className='portal-inline-link';link.style.marginLeft='8px';error.appendChild(link);}generateForm.reset();}catch(err){error.textContent=err.message;error.classList.remove('success');}};
    const candidateAppointmentForm=$('#candidateAppointmentLetterForm',content);if(candidateAppointmentForm)candidateAppointmentForm.onsubmit=async e=>{e.preventDefault();const error=$('#candidateAppointmentLetterError',content);error.textContent='';try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate-candidate-appointment',...formData(candidateAppointmentForm),applicationId:Number(candidateAppointmentForm.elements.applicationId.value)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not generate candidate appointment letter.');error.textContent=result.message;if(result.candidateDocumentId){const link=document.createElement('a');link.href=`/api/employee-hr-documents?candidateDocumentId=${Number(result.candidateDocumentId)}`;link.textContent=' Download candidate letter';link.className='portal-inline-link';link.style.marginLeft='8px';error.appendChild(link);}error.classList.add('success');}catch(err){error.textContent=err.message;error.classList.remove('success');}};
    const exitForm=$('#hrExitDocumentForm',content);if(exitForm)exitForm.onsubmit=async e=>{e.preventDefault();const error=$('#hrExitDocumentError',content);error.textContent='';const values=formData(exitForm);try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate',employeeId:Number(values.employeeId),type:values.type})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not generate exit document.');error.textContent=result.message;if(result.documentId){const link=document.createElement('a');link.href=`/api/employee-hr-documents?id=${Number(result.documentId)}`;link.textContent=' Download generated PDF';link.className='portal-inline-link';link.style.marginLeft='8px';error.appendChild(link);}error.classList.add('success');}catch(err){error.textContent=err.message;error.classList.remove('success');}};
    $$('[data-generate-hr-doc]',content).forEach(button=>button.onclick=async()=>{const type=button.dataset.generateHrDoc;button.disabled=true;const original=button.textContent;button.textContent='Generating…';try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate',type})});if(!response.ok){let message='Document generation failed.';try{const result=await response.json();message=result.error||message;}catch{}throw new Error(message);}const blob=await response.blob();const disposition=response.headers.get('Content-Disposition')||'';const match=disposition.match(/filename="?([^";]+)"?/i);const filename=match?.[1]||`${type}.pdf`;const objectUrl=URL.createObjectURL(blob);const link=document.createElement('a');link.href=objectUrl;link.download=filename;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(objectUrl);flash='Your HR document has been generated and downloaded.';}catch(error){alert(error.message);}finally{button.disabled=false;button.textContent=original;}});
  }

  async function renderCareerJobCreate(content) {
    if(user?.designation!=='HR')throw new Error('Career Management is restricted to HR.');
    const id=Number(careerEditingJobId||0);let job=null;
    if(id){const data=await api('/api/portal?action=career-jobs');job=(data.jobs||[]).find(x=>Number(x.id)===id)||null;}
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">CAREER MANAGEMENT</span><h2>${job?'Edit job vacancy':'Create a job vacancy'}</h2><p class="portal-muted">Create the role once. Submit it for approval before it can be published publicly.</p></div><button class="portal-button" type="button" data-view="career-job-postings">View job postings</button></div><form id="careerJobForm" class="portal-form"><div class="portal-form-grid"><label>Job title *<input class="portal-input" name="title" required maxlength="180" value="${esc(job?.title||'')}"></label><label>Department<input class="portal-input" name="department" maxlength="120" value="${esc(job?.department||'')}"></label><label>Location<input class="portal-input" name="location" maxlength="180" value="${esc(job?.location||'')}"></label><label>Employment type<select class="portal-select" name="employmentType"><option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option></select></label><label>Minimum experience (years)<input class="portal-input" name="experienceMin" type="number" min="0" max="60" step="0.5" value="${job?.experience_min??''}"></label><label>Maximum experience (years)<input class="portal-input" name="experienceMax" type="number" min="0" max="60" step="0.5" value="${job?.experience_max??''}"></label><label>Openings *<input class="portal-input" name="openings" type="number" min="1" max="999" required value="${Number(job?.openings||1)}"></label><label>Salary range<input class="portal-input" name="salaryRange" maxlength="120" value="${esc(job?.salary_range||'')}"></label><label>Publish from<input class="portal-input" name="publishAt" type="datetime-local" value="${esc(String(job?.publish_at||'').replace(' ','T').slice(0,16))}"></label><label>Application close date<input class="portal-input" name="closeAt" type="datetime-local" value="${esc(String(job?.close_at||'').replace(' ','T').slice(0,16))}"></label></div><label>Job description *<textarea class="portal-input" name="description" rows="6" minlength="20" required>${esc(job?.description||'')}</textarea></label><label>Qualifications and eligibility<textarea class="portal-input" name="qualifications" rows="3">${esc(job?.qualifications||'')}</textarea></label><label>Workflow status<select class="portal-select" name="status"><option>Draft</option><option>Pending Approval</option>${job?.status==='Paused'?'<option>Paused</option>':''}${job?.status==='Closed'?'<option>Closed</option>':''}</select></label><p class="portal-muted">Policy: HR can save drafts and submit vacancies for approval. Only authorised company leadership can publish a posting. Do not include Aadhaar or other sensitive identity data in job descriptions.</p><p id="careerJobError" class="form-error" role="alert"></p><div class="portal-actions"><button class="portal-button primary" type="submit">${job?'Save changes':'Save vacancy'}</button><button class="portal-button" type="button" data-view="career-job-postings">Cancel</button></div></form></section>`;
    const form=$('#careerJobForm',content);form.elements.employmentType.value=job?.employment_type||'Full-time';form.onsubmit=async e=>{e.preventDefault();const values=formData(form);try{const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-job-save',id:id||undefined,...values})});flash=`Vacancy ${result.jobCode||'saved'} successfully.`;careerEditingJobId=0;navigate('career-job-postings');}catch(err){$('#careerJobError',content).textContent=err.message;}};
  }
  async function renderCareerJobPostings(content) {
    if(!['HR','Managing Director'].includes(user?.designation))throw new Error('Career Management is restricted to HR and authorised leadership.');
    const data=await api('/api/portal?action=career-jobs'),jobs=data.jobs||[];
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">CAREER MANAGEMENT</span><h2>Job Postings</h2><p class="portal-muted">The single register for draft, approval, published, paused and closed vacancies. Candidate stages are managed from each posting’s applications.</p></div>${user?.designation==='HR'?'<button class="portal-button primary" type="button" data-view="career-job-create">＋ Create vacancy</button>':''}</div><div class="portal-form-grid"><label>Search<input id="careerJobSearch" class="portal-input" placeholder="Job title, code or department"></label><label>Status<select id="careerJobStatus" class="portal-select"><option value="">All statuses</option>${['Draft','Pending Approval','Published','Paused','Closed','Archived'].map(x=>`<option>${x}</option>`).join('')}</select></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Job profile</th><th>Location / type</th><th>Openings</th><th>Status</th><th>Applications</th></tr></thead><tbody id="careerJobRows">${jobs.map(j=>careerJobRow(j)).join('')||'<tr><td colspan="5" class="portal-empty">No job postings yet. Create the first vacancy.</td></tr>'}</tbody></table></div></section>`;
    const draw=()=>{const q=$('#careerJobSearch',content).value.toLowerCase(),st=$('#careerJobStatus',content).value;const rows=jobs.filter(j=>(!st||j.status===st)&&(!q||`${j.title} ${j.job_code} ${j.department||''}`.toLowerCase().includes(q)));$('#careerJobRows',content).innerHTML=rows.map(j=>careerJobRow(j)).join('')||'<tr><td colspan="5" class="portal-empty">No postings match these filters.</td></tr>';bind();};
    const bind=()=>{$$('[data-career-approve]',content).forEach(b=>b.onclick=async()=>{if(!(await showPortalActionDialog({title:'Approve vacancy',message:'Approve and publish this vacancy?',confirmLabel:'Approve and publish'}))?.confirmed)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-job-approve',id:Number(b.dataset.careerApprove)})});flash='Vacancy approved and published.';navigate('career-job-postings');}catch(e){alert(e.message);}});$$('[data-career-edit]',content).forEach(b=>b.onclick=()=>{careerEditingJobId=Number(b.dataset.careerEdit);navigate('career-job-create');});$$('[data-career-apps]',content).forEach(b=>b.onclick=event=>{event.preventDefault();careerSelectedJobId=Number(b.dataset.careerApps);careerSelectedApplicationStatus='';careerSelectedApplicationId=0;navigate('career-applicant-history');});$$('[data-career-open-apps]',content).forEach(b=>b.onclick=async event=>{event.preventDefault();const jobId=Number(b.dataset.careerOpenApps),row=b.closest('tr'),existing=row?.nextElementSibling,originalLabel=b.textContent.trim();if(existing?.classList.contains('career-job-open-apps-row')){existing.remove();b.setAttribute('aria-expanded','false');return;}content.querySelectorAll('.career-job-open-apps-row').forEach(x=>x.remove());try{b.setAttribute('aria-expanded','true');b.textContent='Loading…';const result=await api('/api/portal?action=career-applications&jobId='+jobId+'&status=Open'),items=result.applications||[];const detail=document.createElement('tr');detail.className='career-job-open-apps-row';detail.innerHTML=`<td colspan="5"><div class="career-job-open-apps"><div class="career-job-open-apps-head"><div><strong>Open applicants for this job</strong><p class="portal-muted">Only applications submitted for this vacancy are shown here.</p></div><button class="portal-button" type="button" data-career-job-history="${jobId}">View job application register</button></div>${items.length?`<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application</th><th>Candidate</th><th>Stage</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${items.map(a=>`<tr><td><strong>${esc(a.application_number||'—')}</strong></td><td>${esc(a.full_name||'Candidate')}<br><small>${esc(a.mobile||'')}</small></td><td>${esc(a.stage||'—')}</td><td>${esc(String(a.submitted_at||'').slice(0,10))}</td><td><button class="portal-button" type="button" data-career-open-candidate="${Number(a.id)}">View candidate history</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="portal-empty">There are currently no open applications for this job posting.</p>'}</div></td>`;row.insertAdjacentElement('afterend',detail);detail.querySelector('[data-career-job-history]').onclick=()=>{careerSelectedJobId=jobId;careerSelectedApplicationStatus='';careerSelectedApplicationId=0;navigate('career-applicant-history');};detail.querySelectorAll('[data-career-open-candidate]').forEach(x=>x.onclick=()=>{careerSelectedJobId=jobId;careerSelectedApplicationStatus='';careerHistoryReturnView='career-job-postings';careerSelectedApplicationId=Number(x.dataset.careerOpenCandidate);renderCareerApplicantHistory(content);});}catch(err){b.setAttribute('aria-expanded','false');alert(err.message);}finally{b.textContent=originalLabel;}});$$('[data-career-publish]',content).forEach(b=>b.onclick=async()=>{try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-job-save',id:Number(b.dataset.careerPublish),title:b.dataset.title,description:b.dataset.description,department:b.dataset.department,location:b.dataset.location,employmentType:b.dataset.type,openings:Number(b.dataset.openings),status:b.dataset.nextStatus})});flash='Posting status updated.';navigate('career-job-postings');}catch(e){alert(e.message);}});};
    $('#careerJobSearch',content).oninput=draw;$('#careerJobStatus',content).onchange=draw;bind();
  }
  function careerJobRow(j){return `<tr><td><strong>${esc(j.title)}</strong><br><small>${esc(j.job_code)} · ${esc(j.department||'General')}</small></td><td>${esc(j.location||'Not specified')}<br><small>${esc(j.employment_type||'Full-time')}</small></td><td>${Number(j.openings||0)}</td><td><span class="portal-status-pill">${esc(j.status)}</span></td><td><a class="portal-inline-link" href="#" data-career-apps="${Number(j.id)}" aria-label="View all ${Number(j.application_count||0)} applications for ${esc(j.title)}"><strong>${Number(j.application_count||0)}</strong></a><br><a class="portal-inline-link" href="#" data-career-open-apps="${Number(j.id)}" aria-label="View ${Number(j.open_application_count||0)} open applications for ${esc(j.title)}">${Number(j.open_application_count||0)} open</a></td></tr>`;}
  async function renderCareerOfferApprovals(content) {
    if(user?.designation!=='Managing Director')throw new Error('Offer approvals are restricted to the Managing Director.');
    const data=await api('/api/portal?action=career-offer-approvals'),items=data.approvals||[];
    const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:2});
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">MANAGEMENT APPROVALS</span><h2>Offer &amp; salary approvals</h2><p class="portal-muted">Review only the proposed compensation and approve or return it to HR. Applicant history and recruitment operations remain with HR.</p></div><span class="career-round-count">${items.length} pending</span></div>${items.length?items.map(x=>`<article class="career-offer-approval-summary" data-approval-card="${Number(x.approval_id)}"><h3>${esc(x.candidate_name)} · ${esc(x.job_title)}</h3><p class="portal-muted">Application ${esc(x.application_number)} · Job ID ${Number(x.job_id)} · ${esc(x.job_code||'')}</p><div class="career-candidate-summary"><div><span>Annual CTC</span><strong>${money(x.annual_ctc)}</strong></div><div><span>Monthly fixed CTC</span><strong>${money(x.monthly_ctc)}</strong></div><div><span>Fixed pay (annual)</span><strong>${money(x.fixed_pay)}</strong></div><div><span>Variable pay (annual)</span><strong>${money(x.variable_pay)}</strong></div><div><span>Submitted by</span><strong>${esc(x.submitted_by||'HR')}</strong></div><div><span>Submitted</span><strong>${esc(String(x.submitted_at||'').slice(0,16))}</strong></div></div><p>${esc(x.notes||'No additional compensation notes provided.')}</p><form class="portal-form" data-md-offer-review="${Number(x.approval_id)}"><label>Decision note<textarea class="portal-input" name="note" rows="2" placeholder="Add approval conditions or reason for returning to HR"></textarea></label><div class="portal-actions"><button class="portal-button primary" name="decision" value="Approved">Approve salary</button><button class="portal-button" name="decision" value="Rejected">Return to HR</button></div><p class="form-error" role="alert"></p></form></article>`).join(''):'<div class="portal-empty">There are no offer approvals waiting for your decision.</div>'}</section>`;
    content.querySelectorAll('[data-md-offer-review]').forEach(form=>form.onsubmit=async e=>{e.preventDefault();const decision=e.submitter?.value||'Approved',note=form.elements.note.value.trim(),error=form.querySelector('.form-error');if(decision==='Rejected'&&!note){error.textContent='Please explain why the offer is being returned to HR.';return;}const buttons=form.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-offer-approval-review',approvalId:Number(form.dataset.mdOfferReview),decision,note})});flash=decision==='Approved'?'Salary approved. HR can now send the offer to the candidate.':'Offer returned to HR for revision.';renderCareerOfferApprovals(content);}catch(err){error.textContent=err.message;buttons.forEach(b=>b.disabled=false);}});
  }

  async function renderCareerApplicantHistory(content) {
    if(user?.designation!=='HR')throw new Error('Applicant history is restricted to HR. The Managing Director can review offer approvals only.');
    const data=await api('/api/portal?action=career-applications'+(careerSelectedJobId?'&jobId='+careerSelectedJobId:'')+(careerSelectedApplicationStatus?'&status='+encodeURIComponent(careerSelectedApplicationStatus):'')),apps=data.applications||[];
    if(careerSelectedApplicationId){
      const d=await api('/api/portal?action=career-application-history&applicationId='+careerSelectedApplicationId),a=d.application;
      const peopleData=user?.designation==='HR'?await api('/api/portal?action=org-directory'):{employees:[]};
      const employees=(peopleData.employees||[]).filter(e=>Number(e.is_active));
      const rounds=['HR Screening','Technical','Managerial','Final','Other'];
      const completedRounds=(d.interviews||[]).filter(i=>i.display_status==='Completed').length;
      const money=value=>'₹'+Number(value||0).toLocaleString('en-IN',{maximumFractionDigits:2});
      const interviewRows=(d.interviews||[]).map(i=>`<tr><td><strong>${esc(i.round_name)}</strong><small class="portal-table-sub">Round #${Number(i.id)}</small></td><td>${esc(String(i.scheduled_at||'—').slice(0,16))}</td><td>${(i.panel||[]).length?i.panel.map(p=>esc(p.full_name)).join('<br>'):esc(i.interviewer_name||'Unassigned')}</td><td><span class="portal-status-pill">${esc(i.display_status||i.status)}</span>${i.rating?`<small class="portal-table-sub">${Number(i.rating)}/5</small>`:''}</td><td>${esc(i.feedback||'Feedback pending')}</td></tr>`).join('');
      content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card career-candidate-detail">
        <div class="portal-panel-head career-detail-header" style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding-bottom:18px;margin-bottom:20px;border-bottom:1px solid var(--portal-border, #e5e7eb);"><div class="career-detail-heading" style="min-width:0;flex:1 1 280px;"><span class="portal-eyebrow">CANDIDATE PROFILE</span><h2 style="margin:5px 0 4px;">${esc(a.full_name)}</h2><p class="portal-muted" style="margin:0 0 10px;">${esc(a.application_number)} · ${esc(a.job_title)}</p><span class="portal-status-pill">${esc(a.stage)} · ${esc(a.status)}</span></div><div class="career-header-actions" style="display:flex;align-items:flex-start;justify-content:flex-end;flex:0 0 auto;margin-left:auto;"><button class="portal-button portal-button-quiet" id="careerBackToApps" type="button" aria-label="Go back to previous applicant page" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:9px 16px;border:1px solid var(--portal-border, #d1d5db);border-radius:10px;font-weight:600;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,.06);">← Back</button></div></div>
        <div class="career-candidate-summary"><div><span>Candidate ID</span><strong>${esc(a.candidate_code||'—')}</strong></div><div><span>Email</span><strong>${esc(a.email||'—')}</strong></div><div><span>Mobile</span><strong>${esc(a.mobile||'—')}</strong></div><div><span>Location</span><strong>${esc(a.current_location||'—')}</strong></div><div><span>Experience</span><strong>${esc(a.experience||'Not provided')}</strong></div><div><span>Applied on</span><strong>${esc(String(a.submitted_at||'').slice(0,10))}</strong></div><div class="career-job-summary"><span>Applied role</span><strong>${esc(a.job_title)}</strong><small>Job ID: ${Number(a.job_id)} · ${esc(a.job_code||'')}</small></div></div>
        ${a.resume_path?`<div class="career-resume-action"><a class="portal-button primary" href="/api/careers?action=resume&applicationId=${Number(a.id)}">Download CV / resume</a></div>`:''}
        <div class="career-section-heading"><div><span class="portal-eyebrow">RECRUITMENT WORKFLOW</span><h3>Application stage</h3></div></div>${careerStageControls(a)}
        <details class="career-history-details" open><summary>Application timeline &amp; candidate’s complete job history</summary><h4>Application timeline</h4><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>When</th><th>Change</th><th>Actor</th><th>Note</th></tr></thead><tbody>${(d.history||[]).map(h=>`<tr><td>${esc(String(h.created_at||'').slice(0,16))}</td><td>${esc(h.from_stage||'New')} → ${esc(h.to_stage)}</td><td>${esc(h.actor_name||h.actor_label)}</td><td>${esc(h.action_note||'—')}</td></tr>`).join('')||'<tr><td colspan="4" class="portal-empty">No timeline entries yet.</td></tr>'}</tbody></table></div><h4>All applications by this candidate</h4><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application</th><th>Job profile</th><th>Job ID</th><th>Stage</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${(d.candidateApplications||[]).map(c=>`<tr><td>${esc(c.application_number)}</td><td>${esc(c.job_title)}</td><td>${Number(c.job_id)||'—'}</td><td>${esc(c.stage)}</td><td>${esc(c.status)}</td><td>${esc(String(c.submitted_at||'').slice(0,10))}</td></tr>`).join('')||'<tr><td colspan="6" class="portal-empty">No applications found for this candidate.</td></tr>'}</tbody></table></div></details>
        <section class="career-preoffer-panel portal-panel"><div class="career-section-heading"><div><span class="portal-eyebrow">PRE-OFFER VERIFICATION</span><h3>Document collection &amp; verification</h3><p class="portal-muted">Collect documents before issuing an offer. HR can upload files received by email and record verification decisions.</p></div><span class="portal-status-pill">${(d.preOfferDocuments||[]).filter(x=>x.verification_status==='Verified').length} verified</span></div>
        ${(d.preOfferRequirements||[]).length?`<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Document name</th><th>Uploaded file</th><th>Verification status</th><th>Actions</th></tr></thead><tbody>${d.preOfferRequirements.map(r=>{const docs=(d.preOfferDocuments||[]).filter(x=>Number(x.requirement_id)===Number(r.id));const doc=docs[0];return `<tr><td><strong>${esc(r.document_title)}</strong><small class="portal-table-sub">${r.is_mandatory?'Mandatory':'Optional'}</small></td><td>${doc?esc(doc.original_name):'Not uploaded'}</td><td>${doc?`<span class="portal-status-pill">${esc(doc.verification_status==='Verified'?'Verified':doc.verification_status)}</span>`:'Awaiting upload'}</td><td class="career-document-actions"><input type="file" accept=".pdf,.jpg,.jpeg,.png" hidden data-preoffer-row-file="${Number(r.id)}"><button class="portal-button" type="button" data-preoffer-row-upload="${Number(r.id)}">Upload</button>${doc?`<a class="portal-button" target="_blank" rel="noopener" href="/api/employee-hr-documents?preOfferDocumentId=${Number(doc.id)}&view=1">View</a><a class="portal-button" href="/api/employee-hr-documents?preOfferDocumentId=${Number(doc.id)}">Download</a>${user?.designation==='HR'&&doc.verification_status!=='Verified'?`<button class="portal-button primary" type="button" data-preoffer-review="${Number(doc.id)}" data-review-status="Verified">Verify</button><button class="portal-button portal-button-danger" type="button" data-preoffer-review="${Number(doc.id)}" data-review-status="Rejected">Reject</button>`:''}`:''}</td></tr>`;}).join('')}</tbody></table></div>`:'<p class="portal-muted">No document requirements have been configured for this application yet.</p>'}
        ${(d.preOfferDocuments||[]).filter(x=>!x.requirement_id).length?`<h4>Additional supporting documents</h4><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Document</th><th>Source</th><th>Status</th><th>Action</th></tr></thead><tbody>${d.preOfferDocuments.filter(x=>!x.requirement_id).map(x=>`<tr><td>${esc(x.document_title)}<small class="portal-table-sub">${esc(x.original_name)}</small></td><td>${esc(x.upload_source)}</td><td>${esc(x.verification_status)}</td><td><a class="portal-inline-link" href="/api/employee-hr-documents?preOfferDocumentId=${Number(x.id)}">Download</a>${user?.designation==='HR'&&x.verification_status!=='Verified'?` <button class="portal-button" type="button" data-preoffer-review="${Number(x.id)}" data-review-status="Verified">Verify</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:''}
        ${user?.designation==='HR'&&a.status==='Open'&&['Selection Decision','Offer Management'].includes(a.stage)&&!d.candidateOfferIssued?`<form id="preOfferRequirementForm" class="portal-form"><strong>Add documents</strong><input type="hidden" name="applicationId" value="${Number(a.id)||0}"><div class="career-preoffer-add-row"><div class="career-document-dropdown" id="preOfferDocumentDropdown"><span class="career-document-dropdown-label">Document name</span><button class="portal-select career-document-dropdown-trigger" type="button" id="preOfferDocumentDropdownToggle" aria-expanded="false" aria-controls="preOfferDocumentOptions">Select documents <span aria-hidden="true">▾</span></button><div class="career-document-dropdown-menu" id="preOfferDocumentOptions" hidden>${['Aadhaar card','PAN card','Passport','Voter ID','Driving licence','Address proof','10th / 12th certificate','Degree / education certificates','Previous employment / experience letter','Relieving letter','Latest salary slips','Bank statement / cancelled cheque','Passport-size photograph','Updated resume','Other'].map(x=>`<label class="career-document-option"><input type="checkbox" name="documentNames" value="${esc(x)}"><span>${esc(x)}</span></label>`).join('')}</div><small id="preOfferSelectHint" class="portal-muted">Select one or more documents. Each selection is added as a separate requirement.</small><span id="preOfferSelectedSummary" class="career-document-selected-summary" aria-live="polite">No documents selected</span></div><label class="career-checkbox-label"><input type="checkbox" name="mandatory" checked> Mandatory</label></div><label id="preOfferOtherNameWrap" hidden>Specify additional document name<input class="portal-input" name="otherTitle" maxlength="160" placeholder="Enter custom document name"></label><button class="portal-button primary" type="submit">Add Documents</button><p id="preOfferRequirementError" class="form-error" role="alert"></p></form><div class="portal-actions"><button class="portal-button" type="button" id="preOfferEmailRequest" ${(d.preOfferRequirements||[]).length?'':'disabled'}>Email document request</button></div><p id="preOfferEmailResult" class="form-error" role="status"></p>`:''}
        ${d.offerApproval?`<div class="career-offer-approval-summary"><h4>Proposed offer salary · ${esc(d.offerApproval.status)}</h4><div class="career-candidate-summary"><div><span>Annual CTC</span><strong>${money(d.offerApproval.annual_ctc)}</strong></div><div><span>Monthly fixed CTC</span><strong>${money(d.offerApproval.monthly_ctc)}</strong></div><div><span>Annual fixed pay</span><strong>${money(d.offerApproval.fixed_pay)}</strong></div><div><span>Annual variable pay</span><strong>${money(d.offerApproval.variable_pay)}</strong></div><div><span>Submitted by</span><strong>${esc(d.offerApproval.submitted_by_name||'—')}</strong></div><div><span>Reviewed by</span><strong>${esc(d.offerApproval.reviewed_by_name||'Pending')}</strong></div></div><p>${esc(d.offerApproval.notes||d.offerApproval.review_note||'')}</p></div>`:''}
        ${user?.designation==='HR'&&a.status==='Open'&&['Selection Decision','Offer Management'].includes(a.stage)&&(!d.offerApproval||['Rejected','Returned'].includes(d.offerApproval.status))?`<form id="careerOfferApprovalForm" class="portal-form"><div><span class="portal-eyebrow">SALARY APPROVAL</span><h4>Submit proposed offer to Managing Director</h4><p class="portal-muted">The MD will review the proposed compensation before HR can issue the offer letter. This submission also recovers applications previously moved to Offer Management without a salary approval request.</p></div><div class="portal-form-grid career-salary-grid"><label>Fixed pay (annual ₹) *<input class="portal-input" name="fixedPay" type="number" min="0.01" step="0.01" required><small class="portal-muted">Guaranteed annual fixed compensation.</small></label><label>Variable pay (annual ₹)<input class="portal-input" name="variablePay" type="number" min="0" step="0.01" value="0" required><small class="portal-muted">Performance-linked annual incentive / bonus.</small></label><label>Annual CTC (₹)<input class="portal-input" name="annualCtc" type="number" min="1" step="0.01" readonly required><small class="portal-muted">Automatically calculated: fixed + variable.</small></label><label>Monthly CTC (₹)<input class="portal-input" name="monthlyCtc" type="number" min="0.01" step="0.01" readonly required><small class="portal-muted">Fixed pay ÷ 12; excludes variable bonus.</small></label></div><label>Compensation notes / proposed breakup<textarea class="portal-input" name="notes" rows="3" placeholder="Allowances, incentives, probation terms, benefits or other proposed conditions"></textarea></label><button class="portal-button primary" type="submit">Submit salary for MD approval</button><p id="careerOfferApprovalError" class="form-error"></p></form>`:''}
        ${user?.designation==='Managing Director'&&d.offerApproval?.status==='Pending MD Approval'?`<form id="careerOfferReviewForm" class="portal-form"><strong>Managing Director decision</strong><label>Approval / rejection note<textarea class="portal-input" name="note" rows="3" placeholder="Add approval conditions or reason for rejection"></textarea></label><div class="portal-actions"><button class="portal-button primary" name="decision" value="Approved">Approve salary &amp; offer</button><button class="portal-button" name="decision" value="Rejected">Reject / return to HR</button></div><p id="careerOfferReviewError" class="form-error"></p></form>`:''}
        ${user?.designation==='HR'&&a.stage==='Offer Management'&&d.offerApproval?.status==='Approved'&&!d.candidateOfferIssued?`<form id="careerSendOfferForm" class="portal-form career-offer-approval-summary"><div><span class="portal-eyebrow">MD APPROVED · HR ACTION</span><h4>Send approved offer to candidate</h4><p class="portal-muted">The appointment letter will include the MD-approved annual and monthly CTC, fixed pay and variable pay. HR remains responsible for releasing the offer.</p></div><label>Proposed joining / effective date<input class="portal-input" type="date" name="effectiveDate" required min="${localDateInputValue(7)}" value="${localDateInputValue(7)}"><small class="portal-muted">Default joining date is seven days from today.</small></label><label>Approved terms / joining instructions (optional)<textarea class="portal-input" name="notes" rows="3" maxlength="2500" placeholder="Add joining instructions or approved special terms"></textarea></label><button class="portal-button primary" type="submit">Send offer email with appointment letter</button><p id="careerSendOfferError" class="form-error" role="status"></p></form>`:''}
        ${d.candidateOfferIssued?`<div class="career-offer-approval-summary"><h4>Offer letter already issued</h4><p class="portal-muted">${esc(d.candidateOfferIssued.original_name||'Appointment letter')} · ${esc(String(d.candidateOfferIssued.created_at||'').slice(0,16))}</p><a class="portal-inline-link" href="/api/employee-hr-documents?candidateDocumentId=${Number(d.candidateOfferIssued.id)}">Download issued appointment letter</a></div>`:''}
      </section>
      <div class="career-section-heading"><div><span class="portal-eyebrow">INTERVIEW MANAGEMENT</span><h3>Interview rounds</h3><p class="portal-muted">Schedule each round, assign the interview panel and record the panel's consolidated feedback.</p></div><span class="career-round-count">${completedRounds} completed · ${(d.interviews||[]).length} total</span></div>
        ${user?.designation==='HR'&&a.status==='Open'&&a.stage==='Interview'?`<form id="careerInterviewForm" class="portal-form career-interview-form"><div class="portal-form-grid"><label>Round name *<select class="portal-select" name="roundName" id="careerRoundName" required><option value="">Select interview round</option>${rounds.map(x=>`<option>${x}</option>`).join('')}</select></label><label id="careerCustomRoundWrap" hidden>Custom round name<input class="portal-input" name="customRoundName" maxlength="120" placeholder="Enter round name"></label><label>Scheduled date &amp; time<input class="portal-input" type="datetime-local" name="scheduledAt"></label><div class="career-panel-field"><span class="career-panel-label">Interview panel *</span><div class="career-panel-picker" id="careerInterviewPanel">${employees.map(e=>`<label class="career-panel-option"><input type="checkbox" name="panelMember" value="${Number(e.id)}"><span><strong>${esc(e.full_name)}</strong><small>${esc(e.designation||'Employee')}</small></span></label>`).join('')||'<p class="portal-muted">No active employees are available to assign to this panel.</p>'}</div><small class="portal-field-help">Select all employees who will participate in this interview round.</small></div><label>Round status<select class="portal-select" name="status"><option>Scheduled</option><option>Completed</option><option>Cancelled</option><option>No Show</option></select></label><label>Overall rating (1–5)<input class="portal-input" type="number" name="rating" min="1" max="5"></label></div><label>Interview feedback<textarea class="portal-input" name="feedback" rows="4" maxlength="5000" placeholder="Summarise the panel's assessment, strengths, concerns and recommendation."></textarea><small class="portal-field-help">Adding feedback will automatically mark this round as completed.</small></label><div class="portal-actions"><button class="portal-button primary" type="submit">Save interview round &amp; feedback</button></div><p id="careerInterviewError" class="form-error" role="alert"></p></form>`:''}
        <div class="portal-table-wrap career-interview-table"><table class="portal-table"><thead><tr><th>Round</th><th>Schedule</th><th>Interview panel</th><th>Status / rating</th><th>Panel feedback</th></tr></thead><tbody>${interviewRows||'<tr><td colspan="5" class="portal-empty">No interview rounds recorded. Schedule the first round above.</td></tr>'}</tbody></table></div>
        ${user?.designation==='HR'&&a.status==='Open'&&a.stage==='Interview'&&(d.interviews||[]).length?`<div class="career-round-decision"><div><strong>What would you like to do next?</strong><p class="portal-muted">Continue with another interview, or conclude the interview rounds and proceed to the selection decision.</p></div><div class="portal-actions"><button class="portal-button" id="careerNextRound" type="button">＋ Schedule next round</button><button class="portal-button primary" id="careerConcludeRounds" type="button" ${completedRounds?'':'disabled'}>Conclude rounds &amp; proceed to selection</button></div><p class="form-error" id="careerRoundDecisionError" role="alert"></p></div>`:''}${user?.designation==='HR'&&a.status==='Open'&&a.stage==='Interview'&&(d.interviews||[]).length?`<div class="portal-modal-backdrop" id="careerConcludeModal" hidden><section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="careerConcludeModalTitle"><div class="portal-modal-heading"><div><p class="portal-eyebrow">INTERVIEW MANAGEMENT</p><h2 id="careerConcludeModalTitle">Conclude interview rounds?</h2><p class="portal-muted">You are about to move ${esc(a.full_name)} to Selection Decision.</p></div><button class="portal-modal-close" type="button" id="careerConcludeModalClose" aria-label="Close">×</button></div><p>This will conclude the interview process for this application. You can then record the final selection decision.</p><p class="form-error" id="careerConcludeModalError" role="alert"></p><div class="portal-modal-actions"><button class="portal-button" type="button" id="careerConcludeCancel">Cancel</button><button class="portal-button primary" type="button" id="careerConcludeConfirm">Confirm &amp; move to Selection Decision</button></div></section></div>`:''}
      </section>`;
      $('#careerBackToApps',content).onclick=()=>{careerSelectedApplicationId=0;const destination=careerHistoryReturnView||'career-applicant-history';if(destination==='career-applicant-history')renderCareerApplicantHistory(content);else navigate(destination);};
      const interviewForm=$('#careerInterviewForm',content);
      if(interviewForm){const roundSelect=$('#careerRoundName',content),customWrap=$('#careerCustomRoundWrap',content);roundSelect.onchange=()=>{customWrap.hidden=roundSelect.value!=='Other';};interviewForm.onsubmit=async e=>{e.preventDefault();const values=formData(interviewForm);values.roundName=values.roundName==='Other'?String(values.customRoundName||'').trim():values.roundName;values.panelIds=Array.from(interviewForm.querySelectorAll('[name=panelMember]:checked')).map(o=>Number(o.value));if(!values.panelIds.length){$('#careerInterviewError',content).textContent='Please select at least one interview panel member.';return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-interview-save',applicationId:a.id,...values})});flash='Interview round and panel feedback saved.';renderCareerApplicantHistory(content);}catch(err){$('#careerInterviewError',content).textContent=err.message;}};}
      const nextRound=$('#careerNextRound',content);if(nextRound)nextRound.onclick=()=>{const form=$('#careerInterviewForm',content);if(form){form.scrollIntoView({behavior:'smooth',block:'center'});$('#careerRoundName',content).focus();}};
      const conclude=$('#careerConcludeRounds',content),concludeModal=$('#careerConcludeModal',content);if(conclude&&concludeModal){const closeConclude=()=>{concludeModal.hidden=true;document.body.classList.remove('portal-modal-open');};conclude.onclick=()=>{concludeModal.hidden=false;document.body.classList.add('portal-modal-open');$('#careerConcludeConfirm',content).focus();};$('#careerConcludeModalClose',content).onclick=closeConclude;$('#careerConcludeCancel',content).onclick=closeConclude;concludeModal.addEventListener('click',e=>{if(e.target===concludeModal)closeConclude();});$('#careerConcludeConfirm',content).onclick=async()=>{const button=$('#careerConcludeConfirm',content),err=$('#careerConcludeModalError',content);button.disabled=true;err.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-application-stage',applicationId:a.id,stage:'Selection Decision',note:'Interview rounds concluded; proceed to selection decision.'})});closeConclude();flash='Interview rounds concluded. Candidate moved to Selection Decision.';renderCareerApplicantHistory(content);}catch(error){err.textContent=error.message;button.disabled=false;}};}
      if($('#careerStageForm',content))$('#careerStageForm',content).onsubmit=async e=>{e.preventDefault();const v=formData(e.currentTarget);try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-application-stage',applicationId:a.id,...v})});flash='Application stage updated successfully.';renderCareerApplicantHistory(content);}catch(err){$('#careerStageError',content).textContent=err.message;}};
      const reqForm=$('#preOfferRequirementForm',content);if(reqForm){const appId=Number(reqForm.elements.applicationId?.value||a.id||careerSelectedApplicationId||0),dropdown=$('#preOfferDocumentDropdown',content),toggle=$('#preOfferDocumentDropdownToggle',content),options=$('#preOfferDocumentOptions',content),otherWrap=$('#preOfferOtherNameWrap',content),selectedSummary=$('#preOfferSelectedSummary',content),errorNode=$('#preOfferRequirementError',content);const selected=()=>Array.from(reqForm.querySelectorAll('input[name="documentNames"]:checked')).map(x=>x.value);const refreshSelection=()=>{const values=selected();toggle.innerHTML=`Select documents <span aria-hidden="true">▾</span>`;selectedSummary.textContent=values.length?`Selected: ${values.join(', ')}`:'No documents selected';otherWrap.hidden=!values.includes('Other');};toggle.onclick=()=>{options.hidden=!options.hidden;toggle.setAttribute('aria-expanded',String(!options.hidden));};reqForm.querySelectorAll('input[name="documentNames"]').forEach(input=>input.addEventListener('change',refreshSelection));document.addEventListener('click',event=>{if(dropdown&&!dropdown.contains(event.target)){options.hidden=true;toggle.setAttribute('aria-expanded','false');}});reqForm.onsubmit=async e=>{e.preventDefault();errorNode.textContent='';try{if(!Number.isSafeInteger(appId)||appId<1)throw new Error('The candidate application could not be identified. Close this record, reopen the candidate from Applicant History and try again.');const chosen=selected(),titles=chosen.filter(x=>x!=='Other');if(chosen.includes('Other')){const custom=String(reqForm.elements.otherTitle.value||'').trim();if(!custom)throw new Error('Enter the custom document name selected as Other.');titles.push(custom);}if(!titles.length)throw new Error('Select at least one document using the checkboxes in the dropdown.');let added=0;for(const title of titles){const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-preoffer-requirement-save',applicationId:appId,title,titles:[title],mandatory:reqForm.elements.mandatory.checked})});if(result.ok!==false)added++;}flash=`${added} document requirement(s) added independently.`;renderCareerApplicantHistory(content);}catch(err){errorNode.textContent=err.message;}};refreshSelection();}$$('[data-preoffer-row-upload]',content).forEach(button=>{const requirementId=Number(button.dataset.preofferRowUpload),input=content.querySelector(`[data-preoffer-row-file="${requirementId}"]`);button.onclick=()=>input?.click();if(input)input.onchange=async()=>{if(!input.files?.[0])return;const fd=new FormData();fd.set('action','upload-candidate-preoffer-document');fd.set('applicationId',String(a.id));fd.set('requirementId',String(requirementId));fd.set('document',input.files[0]);button.disabled=true;try{const response=await fetch('/api/employee-hr-documents',{method:'POST',body:fd,credentials:'same-origin'});const result=await response.json();if(!response.ok)throw new Error(result.error||'Upload failed.');flash=result.message||'Candidate document uploaded.';renderCareerApplicantHistory(content);}catch(err){alert(err.message);button.disabled=false;input.value='';}};});
      const uploadForm=$('#preOfferUploadForm',content);if(uploadForm)uploadForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(uploadForm);fd.set('action','upload-candidate-preoffer-document');fd.set('applicationId',String(a.id));try{const response=await fetch('/api/employee-hr-documents',{method:'POST',body:fd,credentials:'same-origin'});const result=await response.json();if(!response.ok)throw new Error(result.error||'Upload failed.');flash=result.message||'Candidate document uploaded.';renderCareerApplicantHistory(content);}catch(err){$('#preOfferUploadError',content).textContent=err.message;}};
      $('#preOfferEmailRequest',content)?.addEventListener('click',async()=>{const button=$('#preOfferEmailRequest',content),result=$('#preOfferEmailResult',content);button.disabled=true;try{const titles=(d.preOfferRequirements||[]).map(x=>x.document_title);await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-preoffer-request-email',applicationId:a.id,documents:titles})});result.textContent='Document request email sent to the candidate.';result.classList.add('success');}catch(err){result.textContent=err.message;}finally{button.disabled=false;}});
      $$('[data-preoffer-review]',content).forEach(button=>button.onclick=async()=>{const note=button.dataset.reviewStatus==='Verified'?'Document checked and verified.':await showPortalInputDialog({title:'Reject document',message:'Enter the reason for rejecting this document.',label:'Reason',required:true,confirmLabel:'Reject document'});if(note===null)return;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-preoffer-document-review',documentId:Number(button.dataset.preofferReview),status:button.dataset.reviewStatus,note})});flash='Document verification status updated.';renderCareerApplicantHistory(content);}catch(err){alert(err.message);}});
      const offerForm=$('#careerOfferApprovalForm',content);if(offerForm){const fixedInput=offerForm.elements.fixedPay,variableInput=offerForm.elements.variablePay,annualInput=offerForm.elements.annualCtc,monthlyInput=offerForm.elements.monthlyCtc;const calculateOffer=()=>{const fixed=Math.max(0,Number(fixedInput.value||0)),variable=Math.max(0,Number(variableInput.value||0));annualInput.value=(fixed+variable).toFixed(2);monthlyInput.value=(fixed/12).toFixed(2);};fixedInput.addEventListener('input',calculateOffer);variableInput.addEventListener('input',calculateOffer);calculateOffer();offerForm.onsubmit=async e=>{e.preventDefault();calculateOffer();if(Number(fixedInput.value)<=0){$('#careerOfferApprovalError',content).textContent='Enter annual fixed pay greater than zero.';return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-offer-approval-submit',applicationId:a.id,...formData(offerForm)})});flash='Proposed salary submitted to the Managing Director.';renderCareerApplicantHistory(content);}catch(err){$('#careerOfferApprovalError',content).textContent=err.message;}};}
      const offerReview=$('#careerOfferReviewForm',content);if(offerReview)offerReview.onsubmit=async e=>{e.preventDefault();const decision=e.submitter?.value||'Approved';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'career-offer-approval-review',approvalId:Number(d.offerApproval.id),decision,note:offerReview.elements.note.value})});flash=decision==='Approved'?'Salary and offer approved. HR can now issue the offer.':'Offer returned to HR.';renderCareerApplicantHistory(content);}catch(err){$('#careerOfferReviewError',content).textContent=err.message;}};
      const sendOfferForm=$('#careerSendOfferForm',content);if(sendOfferForm)sendOfferForm.onsubmit=async e=>{e.preventDefault();const error=$('#careerSendOfferError',content),button=sendOfferForm.querySelector('button[type=submit]');error.textContent='';button.disabled=true;try{const response=await fetch('/api/employee-hr-documents',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({action:'generate-candidate-appointment',applicationId:Number(a.id),...formData(sendOfferForm)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not send the candidate offer.');error.textContent=result.message+(result.emailed?'':' Please check SMTP delivery before advising the candidate.');error.classList.add('success');if(result.candidateDocumentId){const link=document.createElement('a');link.href=`/api/employee-hr-documents?candidateDocumentId=${Number(result.candidateDocumentId)}`;link.textContent=' Download appointment letter';link.className='portal-inline-link';error.appendChild(link);}flash='Offer issued by HR.';renderCareerApplicantHistory(content);}catch(err){error.textContent=err.message;button.disabled=false;}};
      return;
    }
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">CAREER MANAGEMENT</span><h2>${careerSelectedJobId?`Applications for selected job`:"Job Applicant Register"}</h2><p class="portal-muted">${careerSelectedJobId?"Review applicants for this specific vacancy and open an individual candidate record to see their full recruitment history.":"Search and manage applications across all published and historical vacancies."} Rejected applications are closed; eligible candidates can reapply.</p></div><div class="portal-actions"><button class="portal-button" data-view="career-candidate-directory">Search candidates &amp; history</button><button class="portal-button" data-view="career-job-postings">Job Postings</button></div></div><div class="portal-form-grid"><label>Search<input id="careerApplicantSearch" class="portal-input" placeholder="Application number, candidate or job"></label><label>Stage<select id="careerApplicantStage" class="portal-select"><option value="">All stages</option>${['Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn'].map(x=>`<option>${x}</option>`).join('')}</select></label><label>Application status<select id="careerApplicantStatus" class="portal-select"><option value="">All applications</option><option value="Open" ${careerSelectedApplicationStatus==='Open'?'selected':''}>Open</option><option value="Closed" ${careerSelectedApplicationStatus==='Closed'?'selected':''}>Closed</option></select></label></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application</th><th>Candidate</th><th>Job profile</th><th>Stage</th><th>Submitted</th><th>Action</th></tr></thead><tbody id="careerApplicantRows">${apps.map(careerApplicantRow).join('')||'<tr><td colspan="6" class="portal-empty">No applications found for this posting.</td></tr>'}</tbody></table></div></section>`;
    const draw=()=>{const q=$('#careerApplicantSearch',content).value.toLowerCase(),stage=$('#careerApplicantStage',content).value,status=$('#careerApplicantStatus',content).value;const rows=apps.filter(a=>(!stage||a.stage===stage)&&(!status||a.status===status)&&(!q||`${a.application_number} ${a.full_name} ${a.job_title}`.toLowerCase().includes(q)));$('#careerApplicantRows',content).innerHTML=rows.map(careerApplicantRow).join('')||'<tr><td colspan="6" class="portal-empty">No applications match these filters.</td></tr>';bind();};const bind=()=>{$$('[data-career-history]',content).forEach(b=>b.onclick=()=>{careerHistoryReturnView='career-applicant-history';careerSelectedApplicationId=Number(b.dataset.careerHistory);renderCareerApplicantHistory(content);});};$('#careerApplicantSearch',content).oninput=draw;$('#careerApplicantStage',content).onchange=draw;$('#careerApplicantStatus',content).onchange=()=>{careerSelectedApplicationStatus=$('#careerApplicantStatus',content).value;draw();};bind();
  }
  async function renderCareerCandidateDirectory(content) {
    if(user?.designation!=='HR')throw new Error('Candidate search and history are restricted to HR.');
    const data=await api('/api/portal?action=career-applications'),apps=data.applications||[],groups=new Map();
    apps.forEach(a=>{const key=String(a.candidate_id||a.email||a.id);if(!groups.has(key))groups.set(key,{candidateId:a.candidate_id,code:a.candidate_code,name:a.full_name,email:a.email,mobile:a.mobile,location:a.current_location,applications:[]});groups.get(key).applications.push(a);});
    const candidates=[...groups.values()].map(c=>({...c,applications:c.applications.sort((a,b)=>new Date(b.submitted_at||0)-new Date(a.submitted_at||0))})).sort((a,b)=>a.name.localeCompare(b.name));
    const renderRows=items=>items.map((c,index)=>{const latest=c.applications[0]||{};return `<tr class="career-candidate-directory-row"><td><strong>${esc(c.name||'Candidate')}</strong><br><small>${esc(c.code||'')}</small></td><td>${esc(c.email||'—')}<br><small>${esc(c.mobile||'')}</small></td><td>${esc(c.location||'—')}</td><td><strong>${c.applications.length}</strong><br><small>application${c.applications.length===1?'':'s'}</small></td><td>${esc(latest.job_title||'—')}<br><small>${esc(latest.stage||'—')} · ${esc(latest.status||'—')}</small></td><td><button class="portal-button" type="button" data-candidate-apps="${index}">View job history</button></td></tr><tr class="career-candidate-applications-row" data-candidate-history-row="${index}" hidden><td colspan="6"><div class="career-candidate-history-inline"><strong>All applications — ${esc(c.name||'Candidate')}</strong><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Application</th><th>Job profile</th><th>Job ID</th><th>Stage</th><th>Status</th><th>Submitted</th><th>Action</th></tr></thead><tbody>${c.applications.map(a=>`<tr><td>${esc(a.application_number||'—')}</td><td>${esc(a.job_title||'—')}<br><small>${esc(a.job_code||'')}</small></td><td>${Number(a.job_id||0)||'—'}</td><td>${esc(a.stage||'—')}</td><td><span class="portal-status-pill">${esc(a.status||'—')}</span></td><td>${esc(String(a.submitted_at||'').slice(0,10))}</td><td><button class="portal-button" type="button" data-candidate-manage="${Number(a.id)}">View / manage</button></td></tr>`).join('')}</tbody></table></div></div></td></tr>`;}).join('');
    content.innerHTML=takeFlash()+`<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">TALENT DATABASE</span><h2>Candidate Search &amp; Application History</h2><p class="portal-muted">One candidate profile can contain multiple applications. Search once to see every role they applied for and the latest status of each application.</p></div><button class="portal-button" type="button" data-view="career-job-postings">Job Postings</button></div><label>Search candidates<input id="careerDirectorySearch" class="portal-input" type="search" placeholder="Name, candidate ID, email, mobile, application number or job title"></label><div class="career-directory-summary"><strong>${candidates.length} candidates</strong><span>${apps.length} total applications</span></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Candidate</th><th>Contact</th><th>Location</th><th>Applications</th><th>Latest application</th><th>History</th></tr></thead><tbody id="careerCandidateDirectoryRows">${renderRows(candidates)||'<tr><td colspan="6" class="portal-empty">No candidates found.</td></tr>'}</tbody></table></div></section>`;
    const bind=items=>{$$('[data-candidate-apps]',content).forEach(b=>b.onclick=()=>{const row=$(`[data-candidate-history-row="${b.dataset.candidateApps}"]`,content);if(row)row.hidden=!row.hidden;b.textContent=row&&!row.hidden?'Hide job history':'View job history';});$$('[data-candidate-manage]',content).forEach(b=>b.onclick=()=>{careerSelectedJobId=0;careerSelectedApplicationStatus='';careerHistoryReturnView='career-candidate-directory';careerSelectedApplicationId=Number(b.dataset.candidateManage);renderCareerApplicantHistory(content);});};
    const draw=()=>{const q=$('#careerDirectorySearch',content).value.trim().toLowerCase();const filtered=candidates.filter(c=>`${c.name||''} ${c.code||''} ${c.email||''} ${c.mobile||''} ${c.location||''} ${c.applications.map(a=>`${a.application_number||''} ${a.job_title||''} ${a.job_code||''} ${a.stage||''} ${a.status||''}`).join(' ')}`.toLowerCase().includes(q));$('#careerCandidateDirectoryRows',content).innerHTML=renderRows(filtered)||'<tr><td colspan="6" class="portal-empty">No candidates match your search.</td></tr>';bind(filtered);};
    $('#careerDirectorySearch',content).oninput=draw;bind(candidates);
  }
  function careerStageControls(a){if(user?.designation!=='HR')return '<p class="portal-muted">Read-only leadership view. HR owns applicant stage changes.</p>';return `<form id="careerStageForm" class="portal-form"><label>Move to stage<select class="portal-select" name="stage" required>${['Received','HR Screening','Shortlisted','Interview','Selection Decision','Offer Management','Pre-employment Verification','Hired','Rejected','Withdrawn'].map(x=>`<option ${x===a.stage?'selected':''}>${x}</option>`).join('')}</select></label><label>Decision note / reason<textarea class="portal-input" name="note" rows="3" placeholder="Required for rejection or withdrawal"></textarea></label><button class="portal-button primary" type="submit">Save stage &amp; record history</button><p class="form-error" id="careerStageError" role="alert"></p></form>`;}
  function careerApplicantRow(a){return `<tr><td><strong>${esc(a.application_number)}</strong><br><small>${esc(a.status)}</small></td><td>${esc(a.full_name)}<br><small>${esc(a.mobile)}</small></td><td>${esc(a.job_title)}</td><td>${esc(a.stage)}</td><td>${esc(String(a.submitted_at||'').slice(0,10))}</td><td><button class="portal-button" data-career-history="${Number(a.id)}">View candidate history / manage</button></td></tr>`;}

  async function renderBankDetails(content) {
    const body=await api('/api/portal?action=account-reference-details'),d=body.details||{},has=!!(d.accountNumber||d.accountHolder||d.bankName||d.ifsc||d.branch);
    const readonly=has?'readonly':'';
    const actions=has?'hidden':'';
    content.innerHTML=takeFlash()+`<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">MY PAY</span><h2>Bank details</h2><p>Manage bank details saved for your reference. No bank verification or payment is performed here.</p></div></div><section class="portal-panel portal-hr-card portal-bank-details"><div class="portal-panel-head"><div><h2>Bank account</h2><p class="portal-muted">${has?'Saved details are read-only until you select Edit.':'Add your bank details to keep them on record.'}</p></div>${has?'<button class="portal-icon-button" id="editBankDetails" type="button" aria-label="Edit bank details" title="Edit bank details">✎</button>':''}</div><form class="portal-form portal-bank-edit-form" id="bankDetailsForm"><div class="portal-form-grid"><label>Account holder name<input class="portal-input" name="accountHolder" maxlength="120" value="${esc(d.accountHolder||'')}" ${readonly} required></label><label>Bank name<input class="portal-input" name="bankName" maxlength="120" value="${esc(d.bankName||'')}" ${readonly} required></label><label>Account number<input class="portal-input" name="accountNumber" maxlength="34" autocomplete="off" value="${esc(d.accountNumber||'')}" ${readonly} required></label><label>IFSC code<input class="portal-input" name="ifsc" maxlength="20" autocapitalize="characters" value="${esc(d.ifsc||'')}" ${readonly} required></label><label>Branch<input class="portal-input" name="branch" maxlength="120" value="${esc(d.branch||'')}" ${readonly}></label></div><div class="portal-form-actions" id="bankDetailsActions" ${actions}><button class="portal-button primary" type="submit">Save bank details</button><button class="portal-button" id="cancelBankEdit" type="button">Cancel</button></div><p class="form-error" id="bankDetailsError" role="alert"></p></form></section></div>`;
    const form=$('#bankDetailsForm',content),edit=$('#editBankDetails',content),actionsEl=$('#bankDetailsActions',content),cancel=$('#cancelBankEdit',content),original=Object.fromEntries(new FormData(form).entries());
    const setEditing=editing=>{form.querySelectorAll('input').forEach(input=>input.readOnly=!editing);actionsEl.hidden=!editing;if(edit)edit.hidden=editing;const note=$('.portal-bank-details .portal-muted',content);if(note)note.textContent=editing?'Make your changes and save, or cancel to discard them.':'Saved details are read-only until you select Edit.';};
    if(edit)edit.onclick=()=>setEditing(true);
    if(cancel)cancel.onclick=()=>{for(const [key,value] of Object.entries(original))if(form.elements[key])form.elements[key].value=value;$('#bankDetailsError',content).textContent='';setEditing(false);};
    form.onsubmit=async e=>{e.preventDefault();const err=$('#bankDetailsError',content);err.textContent='';const v=formData(form);v.ifsc=String(v.ifsc||'').toUpperCase().replace(/\s+/g,'');v.accountNumber=String(v.accountNumber||'').replace(/\s+/g,'');if(!/^\d{6,34}$/.test(v.accountNumber)){err.textContent='Enter a valid account number.';return;}if(!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.ifsc)){err.textContent='Enter a valid IFSC code (e.g. SBIN0001234).';return;}try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-account-reference-details',section:'bank',...v})});flash='Bank details saved for reference.';navigate('bank-details');}catch(x){err.textContent=x.message;}};
  }

  async function renderPayout(content, selectedEmployeeId = 0) {
    const canManagePayroll=role==='admin'||isHrUser()||user?.designation==='Managing Director';
    const body = await api('/api/portal?action=payouts' + (canManagePayroll && selectedEmployeeId ? '&employeeId='+encodeURIComponent(selectedEmployeeId) : ''));
    if(canManagePayroll&&!selectedEmployeeId){const list=body.employees||[];content.innerHTML=takeFlash()+`<div class="portal-hr-page"><section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><span class="portal-eyebrow">PAYROLL &amp; REWARDS</span><h2>Employee payroll</h2><p class="portal-muted">Search for an employee before viewing payout history, payslips or compensation records. Payroll data is not displayed by default.</p></div></div><label class="portal-payroll-search">Search employee<input id="payrollEmployeeTerm" class="portal-input" type="search" autocomplete="off" placeholder="Name, employee code or email"></label><div id="payrollEmployeeResults" class="portal-payroll-search-results" aria-live="polite"><p class="portal-muted">Enter at least two characters to find an employee.</p></div></section></div>`;const input=$('#payrollEmployeeTerm',content),results=$('#payrollEmployeeResults',content);input.oninput=()=>{const term=input.value.trim().toLowerCase();if(term.length<2){results.innerHTML='<p class="portal-muted">Enter at least two characters to find an employee.</p>';return;}const found=list.filter(e=>`${e.full_name||''} ${e.employee_code||''} ${e.email||''}`.toLowerCase().includes(term)).slice(0,20);results.innerHTML=found.map(e=>`<button class="portal-payroll-search-result" type="button" data-payroll-employee="${Number(e.id)}"><span><strong>${esc(e.full_name)}</strong><small>${esc(e.employee_code||'No employee code')} · ${esc(e.email||'')}</small></span><span>View payroll →</span></button>`).join('')||'<p class="portal-muted">No employees match your search.</p>';};$$('[data-payroll-employee]',results).forEach(button=>button.onclick=()=>renderPayout(content,Number(button.dataset.payrollEmployee)));results.addEventListener('click',event=>{const button=event.target.closest('[data-payroll-employee]');if(button)renderPayout(content,Number(button.dataset.payrollEmployee));});return;}
    const compensationBody = !canManagePayroll ? await api('/api/portal?action=employee-compensation') : {compensation:null};
    const compensation = compensationBody.compensation || null;
    const payouts = body.payouts || [];
    const currentMonthKey = new Date().toISOString().slice(0,7);
    const currentPayout = payouts.find(p=>String(p.period_start).slice(0,7)===currentMonthKey) || null;
    const recentPayouts = [...payouts].sort((a,b)=>String(a.period_start).localeCompare(String(b.period_start))).slice(-3);
    const total = payouts.reduce((sum,p)=>sum+Number(p.net_amount||0),0);
    const paid = payouts.filter(p=>p.status==='Paid').reduce((sum,p)=>sum+Number(p.net_amount||0),0);
    const pending = payouts.filter(p=>p.status!=='Paid').length;
    const money = value => '₹'+Number(value||0).toLocaleString('en-IN',{maximumFractionDigits:2});
    content.innerHTML = `<div class="portal-hr-page"><div class="portal-hr-welcome"><div><span class="portal-eyebrow">PAYROLL &amp; REWARDS</span><h2>${canManagePayroll?'Payroll & Payouts':'My Pay'}</h2><p>${canManagePayroll?'Manage employee payout records and payment status.':'Your compensation first, followed by earnings, payment status and payslip history.'}</p></div><div class="portal-actions"><button class="portal-button" type="button" id="backFromPayroll">← ${canManagePayroll?'Back to employee search':'Back to Dashboard'}</button>${canManagePayroll?`<button class="portal-button" type="button" id="changePayrollEmployee">Change employee</button><button class="portal-button primary" id="openPayoutForm">＋ Add payout</button>`:''}</div></div>${!canManagePayroll?`<section class="portal-panel portal-hr-card portal-compensation-card"><div class="portal-panel-head"><div><h2>My Pay</h2><p class="portal-muted">Your current compensation details as recorded by HR.</p></div></div><div class="portal-compensation-grid"><div><span>Annual CTC</span><strong>${compensation?money(compensation.annual_ctc):'Not recorded'}</strong></div><div><span>Monthly CTC</span><strong>${compensation?money(compensation.monthly_ctc):'Not recorded'}</strong></div><div><span>Effective from</span><strong>${esc(compensation?.effective_from?String(compensation.effective_from).slice(0,10):'—')}</strong></div><div><span>Last revision</span><strong>${esc(compensation?.change_reason||'—')}</strong></div></div></section>`:''}<div class="portal-hr-stat-grid"><article class="portal-hr-stat mint"><span>${canManagePayroll?'Total recorded':'Total earnings'}</span><strong>${money(total)}</strong><small>Current list</small></article><article class="portal-hr-stat blue"><span>Paid</span><strong>${money(paid)}</strong><small>Marked as paid</small></article><article class="portal-hr-stat violet"><span>Pending payouts</span><strong>${pending}</strong><small>Awaiting payment</small></article><article class="portal-hr-stat coral"><span>Records</span><strong>${payouts.length}</strong><small>Payroll entries</small></article></div>${!canManagePayroll?`<section class="portal-salary-insights"><article class="portal-panel portal-hr-card portal-salary-current"><div class="portal-panel-head"><div><h2>Current month salary</h2><p class="portal-muted">${esc(currentPayout?.period_label||'No current month payroll record')}</p></div><span class="portal-salary-pill">${esc(currentPayout?.status||'No record')}</span></div><div class="portal-salary-current-body"><div class="portal-salary-donut" style="--deduction:${currentPayout&&Number(currentPayout.gross_amount)>0?Math.max(0,Math.min(100,Number(currentPayout.deductions)/Number(currentPayout.gross_amount)*100)):0}%"><div><strong>${money(currentPayout?.net_amount||0)}</strong><small>Net pay</small></div></div><div class="portal-salary-legend"><span><i class="gross"></i>Gross earnings <b>${money(currentPayout?.gross_amount||0)}</b></span><span><i class="deduction"></i>Deductions <b>${money(currentPayout?.deductions||0)}</b></span><span><i class="net"></i>Net payout <b>${money(currentPayout?.net_amount||0)}</b></span></div></div></article><article class="portal-panel portal-hr-card portal-salary-trend"><div class="portal-panel-head"><div><h2>Last 3 months comparison</h2><p class="portal-muted">Gross, deductions and net payout</p></div></div><div class="portal-salary-chart">${recentPayouts.map(p=>{const max=Math.max(1,...recentPayouts.map(x=>Number(x.gross_amount||0)));const scale=v=>Math.max(3,Math.round(Number(v||0)/max*100));return `<div class="portal-salary-month"><div class="portal-salary-bars"><i class="gross" style="height:${scale(p.gross_amount)}%" title="Gross ${esc(money(p.gross_amount))}" data-tooltip="Gross · ${esc(money(p.gross_amount))}"></i><i class="deduction" style="height:${scale(p.deductions)}%" title="Deductions ${esc(money(p.deductions))}" data-tooltip="Deductions · ${esc(money(p.deductions))}"></i><i class="net" style="height:${scale(p.net_amount)}%" title="Net ${esc(money(p.net_amount))}" data-tooltip="Net · ${esc(money(p.net_amount))}"></i></div><strong>${esc(p.period_label)}</strong><small>Net ${money(p.net_amount)}</small></div>`}).join('')||'<p class="portal-empty">Add payroll records to see the comparison.</p>'}</div><div class="portal-salary-chart-legend"><span><i class="gross"></i>Gross</span><span><i class="deduction"></i>Deductions</span><span><i class="net"></i>Net</span></div></article></section>`:''}<section class="portal-panel portal-hr-card"><div class="portal-panel-head"><div><h2>Payout history &amp; payslips</h2><p class="portal-muted">View past payroll records, compare months and download available payslips.</p></div><label class="portal-hr-inline-filter">Status <select class="portal-select" id="payoutStatusFilter"><option value="all">All</option><option>Paid</option><option>Pending</option><option>On Hold</option></select></label></div>${!canManagePayroll?`<div class="portal-payslip-tools"><div class="portal-payslip-selection" id="payslipSelection" hidden><span id="payslipSelectedCount">0 selected</span><button class="portal-button" id="comparePayslips" type="button" hidden>Compare payslips</button></div><button class="portal-button primary" id="downloadPayslips" type="button">Download Payslip(s)</button></div><div id="payslipCompareResult" class="portal-payslip-compare" hidden></div>`:''}<div class="portal-payout-table-head"><span>Payroll records</span>${!canManagePayroll?'<span class="portal-muted">Payslip actions</span>':''}</div><div class="portal-table-wrap"><table class="portal-table portal-hr-table"><thead><tr>${!canManagePayroll?'<th class="portal-payslip-check-col">Select</th>':''}${canManagePayroll?'<th>Employee</th>':''}<th>Period</th><th>Payment date</th><th>Gross amount</th><th>Deductions</th><th>Net payout</th><th>Status</th><th>Reference</th>${!canManagePayroll?'<th class="portal-payslip-actions-head">Actions</th>':''}${canManagePayroll?'<th>Actions</th>':''}</tr></thead><tbody id="payoutRows">${payouts.map(p=>`<tr data-payout-month="${esc(String(p.period_start).slice(0,7))}">${!canManagePayroll?`<td><input class="portal-payslip-checkbox" type="checkbox" value="${esc(String(p.period_start).slice(0,7))}" aria-label="Select payslip ${esc(p.period_label)}"></td>`:''}${canManagePayroll?`<td><strong>${esc(p.employee_name||'')}</strong><small class="portal-cell-sub">${esc(p.employee_code||'')}</small></td>`:''}<td>${!canManagePayroll?`<button type="button" class="portal-payslip-month-link" data-payslip-view="${esc(String(p.period_start).slice(0,7))}">${esc(p.period_label)}</button>`:esc(p.period_label)}</td><td>${esc(p.payment_date||'—')}</td><td>${money(p.gross_amount)}</td><td>${money(p.deductions)}</td><td><strong>${money(p.net_amount)}</strong></td><td><span class="portal-hr-status ${String(p.status).toLowerCase().replace(/\s+/g,'-')}">${esc(p.status)}</span></td><td>${esc(p.reference||'—')}</td>${canManagePayroll?`<td><button class="portal-button" type="button" data-edit-payout="${Number(p.id)}">Edit</button></td>`:''}${!canManagePayroll?`<td class="portal-payslip-row-actions"><button type="button" class="portal-icon-button" data-payslip-download="${esc(String(p.period_start).slice(0,7))}" aria-label="Download ${esc(p.period_label)} payslip" title="Download payslip"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M5 17v3h14v-3"/></svg></button><button type="button" class="portal-icon-button" data-payslip-print="${esc(String(p.period_start).slice(0,7))}" aria-label="Print ${esc(p.period_label)} payslip" title="Print payslip"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7zM17 11h.01"/></svg></button></td>`:''}</tr>`).join('')||`<tr><td colspan="${canManagePayroll?8:7}" class="portal-empty">No payout records found.</td></tr>`}</tbody></table></div></section>${canManagePayroll?`<section class="portal-panel portal-hr-card" id="compensationFormPanel"><div class="portal-panel-head"><div><h2>Record employee CTC / hike</h2><p class="portal-muted">Add the new annual and monthly CTC with its effective date.</p></div></div><form class="portal-form" id="compensationForm"><div class="portal-form-grid"><label>Employee<select class="portal-select" name="employeeId" required>${(body.employees||[]).map(e=>`<option value="${Number(e.id)}" ${Number(e.id)===Number(selectedEmployeeId)?'selected':''}>${esc(e.full_name)} (${esc(e.employee_code||'Employee')})</option>`).join('')}</select></label><label>Annual CTC (₹)<input class="portal-input" name="annualCtc" type="number" min="0" step="0.01" required></label><label>Monthly CTC (₹)<input class="portal-input" name="monthlyCtc" type="number" min="0" step="0.01" required></label><label>Effective from<input class="portal-input" name="effectiveFrom" type="date" required></label><label>Revision note<input class="portal-input" name="changeReason" maxlength="200" placeholder="Annual hike / revision"></label></div><p class="form-error" id="compensationError"></p><button class="portal-button primary" type="submit">Save CTC details</button></form></section><section class="portal-panel portal-hr-card" id="payoutFormPanel" hidden><div class="portal-panel-head"><div><h2 id="payoutFormTitle">Add payout record</h2><p class="portal-muted">Record or correct the approved gross amount, deductions, and payment status.</p></div><button class="portal-button" id="closePayoutForm" type="button">Cancel</button></div><form class="portal-form" id="payoutForm"><input type="hidden" name="id" value=""><div class="portal-form-grid"><label>Employee<select class="portal-select" name="employeeId" required>${(body.employees||[]).map(e=>`<option value="${Number(e.id)}" ${Number(e.id)===Number(selectedEmployeeId)?'selected':''}>${esc(e.full_name)} (${esc(e.employee_code||'Employee')})</option>`).join('')}</select></label><label>Pay period<input class="portal-input" name="periodLabel" required placeholder="November 2026"></label><label>Payment date<input class="portal-input" name="paymentDate" type="date"></label><label>Gross amount (₹)<input class="portal-input" name="grossAmount" type="number" min="0" step="0.01" required></label><label>Deductions (₹)<input class="portal-input" name="deductions" type="number" min="0" step="0.01" value="0" required></label><label>Status<select class="portal-select" name="status"><option>Pending</option><option>Paid</option><option>On Hold</option></select></label><label>Payment reference<input class="portal-input" name="reference" maxlength="100"></label></div><p class="form-error" id="payoutError" role="alert"></p><button class="portal-button primary" id="payoutSubmitButton" type="submit">Save payout</button></form></section>`:''}</div>`;
    const backPayroll=$('#backFromPayroll',content);if(backPayroll)backPayroll.onclick=()=>{if(canManagePayroll)renderPayout(content,0);else navigate('overview');};
    if(!canManagePayroll){
      const payslipModal=document.createElement('div');payslipModal.className='portal-leave-modal-backdrop';payslipModal.id='payslipPreviewModal';payslipModal.hidden=true;content.appendChild(payslipModal);
      const closePayslip=()=>{payslipModal.hidden=true;document.body.classList.remove('portal-modal-open');};
      const openPayslip=(month,print=false)=>{const p=payouts.find(x=>String(x.period_start).slice(0,7)===month);if(!p)return;const date=p.payment_date?new Date(p.payment_date).toLocaleDateString('en-IN',{day:'2-digit',month:'long',year:'numeric'}):'Not recorded';payslipModal.innerHTML=`<section class="portal-payslip-paper portal-payslip-table-paper" role="dialog" aria-modal="true" aria-labelledby="payslipPreviewTitle"><button type="button" class="portal-payslip-close" id="closePayslipPreviewTop" aria-label="Close payslip preview" title="Close">×</button><header class="portal-payslip-table-header"><h2 id="payslipPreviewTitle">Payslip</h2><strong>SOBHAKRITA FINTECH SOLUTIONS</strong><span>PAYROLL &amp; HUMAN RESOURCES</span></header><div class="portal-payslip-employee portal-payslip-employee-grid"><div><small>EMPLOYEE NAME</small><strong>${esc(p.employee_name||user.full_name||'Employee')}</strong></div><div><small>EMPLOYEE CODE</small><strong>${esc(p.employee_code||'Not recorded')}</strong></div><div><small>PAY PERIOD</small><strong>${esc(p.period_label)}</strong></div><div><small>PAYMENT DATE</small><strong>${esc(date)}</strong></div><div><small>PAYMENT REFERENCE</small><strong>${esc(p.reference||'Not recorded')}</strong></div><div><small>PAYMENT STATUS</small><strong>${esc(p.status)}</strong></div></div><table class="portal-payslip-breakdown"><thead><tr><th>Earnings</th><th>Amount</th><th>Deductions</th><th>Amount</th></tr></thead><tbody><tr><td>Gross earnings</td><td>${money(p.gross_amount)}</td><td>Total deductions</td><td>${money(p.deductions)}</td></tr><tr><td>Other earnings / allowances</td><td>—</td><td>Other deductions</td><td>—</td></tr><tr class="portal-payslip-total-row"><th>Total earnings</th><th>${money(p.gross_amount)}</th><th>Total deductions</th><th>${money(p.deductions)}</th></tr></tbody></table><div class="portal-payslip-net"><div><small>NET PAY</small><strong>${money(p.net_amount)}</strong></div><span>Net payout</span></div><p class="portal-payslip-footnote">This payslip is generated from the payroll record stored in the employee portal. It is not a bank transfer confirmation.</p><div class="portal-payslip-signatures"><span><strong>For Sobhakrita Fintech Solutions Pvt. Ltd.</strong><small>Authorised payroll document</small></span><span class="portal-payslip-md-signature"><strong>Shalini P</strong><b>Managing Director</b><small>Sobhakrita Fintech Solutions Pvt. Ltd.</small></span></div><div class="portal-payslip-modal-actions"><button type="button" class="portal-button" id="closePayslipPreview">Close</button><button type="button" class="portal-button primary" id="downloadPreviewPayslip">Download PDF</button><button type="button" class="portal-button" id="printPreviewPayslip">Print</button></div></section>`;payslipModal.hidden=false;document.body.classList.add('portal-modal-open');$('#closePayslipPreview',payslipModal).onclick=closePayslip;$('#closePayslipPreviewTop',payslipModal).onclick=closePayslip;$('#downloadPreviewPayslip',payslipModal).onclick=()=>{window.location.href='/api/portal?action=payslip-download&range=current&month='+encodeURIComponent(month)+'&format=pdf';};$('#printPreviewPayslip',payslipModal).onclick=()=>{const w=window.open('','_blank','width=900,height=900');if(!w)return;w.document.write(`<html><head><title>Payslip ${esc(p.period_label)}</title><link rel="stylesheet" href="/portal/portal.css"></head><body>${$('.portal-payslip-paper',payslipModal).outerHTML}</body></html>`);w.document.close();w.focus();w.print();};if(print)$('#printPreviewPayslip',payslipModal).onclick();}
      $$('[data-payslip-view]',content).forEach(b=>b.onclick=()=>openPayslip(b.dataset.payslipView));
      $$('[data-payslip-download]',content).forEach(b=>b.onclick=()=>{window.location.href='/api/portal?action=payslip-download&range=current&month='+encodeURIComponent(b.dataset.payslipDownload)+'&format=pdf';});
      $$('[data-payslip-print]',content).forEach(b=>b.onclick=()=>openPayslip(b.dataset.payslipPrint,true));
    }

    const applyPayoutFilters=()=>{$$('#payoutRows tr',content).forEach(tr=>{const status=tr.querySelector('.portal-hr-status')?.textContent||'';const statusHidden=$('#payoutStatusFilter',content).value!=='all'&&status!==$('#payoutStatusFilter',content).value;tr.hidden=statusHidden;});};$('#payoutStatusFilter',content).onchange=applyPayoutFilters;
    if(!canManagePayroll){
      const checks=()=>$$('.portal-payslip-checkbox:checked',content);const selection=$('#payslipSelection',content),compare=$('#comparePayslips',content),selectedCount=$('#payslipSelectedCount',content);
      const updateSelection=()=>{const n=checks().length;selection.hidden=n===0;compare.hidden=n<2;compare.disabled=n<2||n>3;compare.textContent=n>3?'Select up to 3 payslips':'Compare payslips';selectedCount.textContent=`${n} payslip${n===1?'':'s'} selected`;};updateSelection();
      $$('.portal-payslip-checkbox',content).forEach(box=>box.addEventListener('change',updateSelection));
      compare.onclick=()=>{const months=checks().map(x=>x.value);const selected=months.map(m=>payouts.find(p=>String(p.period_start).slice(0,7)===m)).filter(Boolean);if(selected.length<2||selected.length>3)return;const w=window.open('','_blank','width=1100,height=760');if(!w)return;const rows=[['Gross earnings',...selected.map(p=>money(p.gross_amount))],['Deductions',...selected.map(p=>money(p.deductions))],['Net payout',...selected.map(p=>money(p.net_amount))],['Payment date',...selected.map(p=>p.payment_date?new Date(p.payment_date).toLocaleDateString('en-IN'):'—')],['Status',...selected.map(p=>p.status)],['Reference',...selected.map(p=>p.reference||'—')]];w.document.write(`<html><head><title>Payslip comparison</title><link rel="stylesheet" href="/portal/portal.css"><style>body{padding:28px;background:#f5f8f6}.compare-wrap{max-width:1050px;margin:auto;background:white;padding:26px;border-radius:16px}.compare-table{width:100%;border-collapse:collapse}.compare-table th,.compare-table td{padding:15px;border:1px solid #dce6e0;text-align:left}.compare-table thead th{background:#edf5f0;color:#174d3b}.compare-table tbody th{background:#f8faf9}</style></head><body><main class="compare-wrap"><h1>Payslip comparison</h1><p>${selected.length} selected months</p><table class="compare-table"><thead><tr><th>Component</th>${selected.map(p=>`<th>${esc(p.period_label)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th>${esc(r[0])}</th>${r.slice(1).map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></main></body></html>`);w.document.close();};
      const downloadModal=document.createElement('div');downloadModal.className='portal-leave-modal-backdrop';downloadModal.id='payslipDownloadModal';downloadModal.hidden=true;downloadModal.innerHTML=`<section class="portal-panel portal-hr-card portal-leave-modal" role="dialog" aria-modal="true" aria-labelledby="payslipDownloadTitle"><div class="portal-panel-head"><div><h2 id="payslipDownloadTitle">Download payslips</h2><p class="portal-muted">Choose the payslip period and file format.</p></div><button class="portal-button" type="button" id="closePayslipDownload" aria-label="Close">×</button></div><form id="payslipDownloadForm" class="portal-form"><label>Date range<select class="portal-select" name="range"><option value="latest">Latest payslip</option><option value="last3">Last 3 months</option><option value="last6">Last 6 months</option><option value="custom">Custom dates</option></select></label><div class="portal-form-grid" id="payslipCustomDates" hidden><label>From<input class="portal-input" type="date" name="from"></label><label>To<input class="portal-input" type="date" name="to"></label></div><label>Format<select class="portal-select" name="format"><option value="pdf">PDF</option><option value="xlsx">Excel (.xlsx)</option><option value="doc">Word (.doc)</option></select></label><p class="form-error" id="payslipDownloadError" role="alert"></p><button class="portal-button primary" type="submit">Download</button></form></section>`;content.appendChild(downloadModal);
      const dlForm=$('#payslipDownloadForm',content);dlForm.elements.range.onchange=()=>{$('#payslipCustomDates',content).hidden=dlForm.elements.range.value!=='custom';};$('#downloadPayslips',content).onclick=()=>{downloadModal.hidden=false;document.body.classList.add('portal-modal-open');};const closeDl=()=>{downloadModal.hidden=true;document.body.classList.remove('portal-modal-open');};$('#closePayslipDownload',content).onclick=closeDl;
      dlForm.onsubmit=e=>{e.preventDefault();const v=formData(dlForm);if(v.range==='custom'&&(!v.from||!v.to||v.from>v.to)){$('#payslipDownloadError',content).textContent='Choose a valid date range.';return;}const params=new URLSearchParams({action:'payslip-download',range:v.range,format:v.format,month:String(payouts[0]?.period_start||'').slice(0,7),from:v.from||'',to:v.to||''});closeDl();window.location.href='/api/portal?'+params.toString();};
    }
    if(canManagePayroll){const changeEmployee=$('#changePayrollEmployee',content);if(changeEmployee)changeEmployee.onclick=()=>renderPayout(content,0);const payoutForm=$('#payoutForm',content);const payoutTitle=$('#payoutFormTitle',content);const payoutSubmit=$('#payoutSubmitButton',content);$$('[data-edit-payout]',content).forEach(button=>button.onclick=()=>{const payout=payouts.find(x=>Number(x.id)===Number(button.dataset.editPayout));if(!payout)return;payoutForm.elements.id.value=payout.id;payoutForm.elements.employeeId.value=String(payout.employee_id);payoutForm.elements.periodLabel.value=payout.period_label||'';payoutForm.elements.paymentDate.value=payout.payment_date?String(payout.payment_date).slice(0,10):'';payoutForm.elements.grossAmount.value=payout.gross_amount;payoutForm.elements.deductions.value=payout.deductions;payoutForm.elements.status.value=payout.status;payoutForm.elements.reference.value=payout.reference||'';payoutTitle.textContent='Edit payout record';payoutSubmit.textContent='Save changes';$('#payoutFormPanel',content).hidden=false;$('#payoutFormPanel',content).scrollIntoView({behavior:'smooth',block:'center'});});const cf=$('#compensationForm',content);if(cf)cf.onsubmit=async e=>{e.preventDefault();try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'save-employee-compensation',...formData(cf)})});flash='Employee CTC details saved.';navigate('payout');}catch(err){$('#compensationError',content).textContent=err.message;}};$('#openPayoutForm',content).onclick=()=>{payoutForm.reset();payoutForm.elements.id.value='';if(selectedEmployeeId)payoutForm.elements.employeeId.value=String(selectedEmployeeId);payoutTitle.textContent='Add payout record';payoutSubmit.textContent='Save payout';$('#payoutFormPanel',content).hidden=false;$('#payoutFormPanel',content).scrollIntoView({behavior:'smooth'});};$('#closePayoutForm',content).onclick=()=>{$('#payoutFormPanel',content).hidden=true;};$('#payoutForm',content).onsubmit=async event=>{event.preventDefault();const values=formData(event.currentTarget),editing=!!values.id;try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:editing?'update-payout':'create-payout',...values})});flash=editing?'Payout record updated.':'Payout record saved.';navigate('payout');}catch(e){$('#payoutError',content).textContent=e.message;}};}
  }

  /* ---------- Notifications ---------- */
  function initNotifications() {
    const toggle = $('#notifyToggle');
    const pop = $('#notifyPop');
    if (!toggle || !pop) return;

    const closePop = () => {
      pop.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', async event => {
      event.stopPropagation();
      if (!pop.hidden) {
        closePop();
        return;
      }
      pop.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      await loadNotifications();
      renderNotifyPop();
    });

    const closeButton = $('#notifyClose');
    if (closeButton) closeButton.addEventListener('click', closePop);
    const settingsButton = $('#notificationSettings');
    if (settingsButton) settingsButton.addEventListener('click', async () => {
      let modal = $('#notificationPreferencesModal');
      if (!modal) {
        modal = document.createElement('div'); modal.id = 'notificationPreferencesModal'; modal.className = 'portal-leave-modal-backdrop'; modal.hidden = true;
        modal.innerHTML = `<section class="portal-panel portal-hr-card portal-leave-modal" role="dialog" aria-modal="true" aria-labelledby="notificationPreferencesTitle"><div class="portal-panel-head"><div><h2 id="notificationPreferencesTitle">Communication preferences</h2><p class="portal-muted">Choose how Sobhakrita sends operational updates. Security alerts remain mandatory.</p></div><button class="portal-button" type="button" id="closeNotificationPreferences" aria-label="Close">×</button></div><div id="notificationContactSummary" class="portal-muted"></div><form id="notificationPreferencesForm" class="portal-form"><label><span><input type="checkbox" name="email_enabled"> Email notifications</span></label><p class="portal-muted">SMS and WhatsApp messaging are not used for portal notifications or account recovery. In-app notifications stay available in your portal.</p><p class="form-error" id="notificationPreferencesError" role="alert"></p><button class="portal-button primary" type="submit">Save preferences</button></form><div class="portal-panel-head"><div><h3>Send a test notification</h3><p class="portal-muted">Save your preferences first, then test the enabled channels.</p></div></div><div class="portal-button-row"><button class="portal-button" type="button" data-test-notification="email">Test email</button></div><div class="portal-panel-head"><div><h3>Recent delivery history</h3><p class="portal-muted">Provider submission status, not proof that a message was read.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Event</th><th>Channel</th><th>Status</th><th>Date</th></tr></thead><tbody id="notificationHistoryRows"><tr><td colspan="4">Loading…</td></tr></tbody></table></div>${role==='admin'?'<div class="portal-panel-head"><div><h3>Administrator delivery monitor</h3><p class="portal-muted">Pending and failed provider jobs across the portal. Recipient details are masked.</p></div></div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Event</th><th>Recipient</th><th>Channel</th><th>Status</th><th>Attempts</th><th>Error</th></tr></thead><tbody id="notificationAdminRows"><tr><td colspan="6">Loading…</td></tr></tbody></table></div>':''}</section>`;
        document.body.appendChild(modal);
        const close = () => { modal.hidden = true; document.body.classList.remove('portal-modal-open'); };
        $('#closeNotificationPreferences', modal).addEventListener('click', close);
        modal.addEventListener('click', event => { if (event.target === modal) close(); });
        $$('[data-test-notification]',modal).forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{const result=await api('/api/portal',{method:'POST',body:JSON.stringify({action:'notification-test',channel:button.dataset.testNotification})});$('#notificationPreferencesError',modal).textContent=result.message;}catch(error){$('#notificationPreferencesError',modal).textContent=error.message;}finally{button.disabled=false;}}));
        $('#notificationPreferencesForm', modal).addEventListener('submit', async event => { event.preventDefault(); const form = event.currentTarget; const payload = { email_enabled: form.elements.email_enabled.checked }; try { await api('/api/portal', { method:'POST', body:JSON.stringify({action:'notification-preferences',...payload}) }); $('#notificationPreferencesError',modal).textContent='Preferences saved.'; } catch(error) { $('#notificationPreferencesError',modal).textContent=error.message; } });
      }
      modal.hidden = false; document.body.classList.add('portal-modal-open');
      try {
        const [prefData,historyData] = await Promise.all([api('/api/portal?action=notification-preferences'),api('/api/portal?action=notification-history')]);
        const form = $('#notificationPreferencesForm',modal); form.elements.email_enabled.checked = !!Number(prefData.preferences.email_enabled);
        $('#notificationContactSummary',modal).textContent = `Registered email: ${prefData.contact.email || 'Not available'} · Mobile: ${prefData.contact.phone || 'Not available'}`;
        const items=historyData.items||[];$('#notificationHistoryRows',modal).innerHTML=items.length?items.map(item=>`<tr><td>${esc(item.event_key)}</td><td>${esc(item.channel)}</td><td>${esc(item.status)}</td><td>${esc(fmt(item.created_at))}</td></tr>`).join(''):'<tr><td colspan="4">No notification history yet.</td></tr>';
        if(role==='admin'){const monitor=await api('/api/portal?action=notification-admin-monitor');const rows=monitor.items||[];$('#notificationAdminRows',modal).innerHTML=rows.length?rows.map(item=>`<tr><td>${esc(item.event_key)}</td><td>${esc(item.recipient_masked)}</td><td>${esc(item.channel)}</td><td>${esc(item.status)}</td><td>${Number(item.attempts)}</td><td>${esc(item.last_error||'—')}</td></tr>`).join(''):'<tr><td colspan="6">No pending or failed deliveries.</td></tr>';}
      } catch(error) { $('#notificationPreferencesError',modal).textContent=error.message; }
    });

    if (!state.notifyBound) {
      state.notifyBound = true;
      document.addEventListener('click', event => {
        const host = $('#portalNotify');
        const panel = $('#notifyPop');
        if (!host || !panel || panel.hidden) return;
        if (event.target.closest('#portalNotify')) return;
        panel.hidden = true;
        const bell = $('#notifyToggle');
        if (bell) bell.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('keydown', event => {
        const panel = $('#notifyPop');
        if (event.key !== 'Escape' || !panel || panel.hidden) return;
        panel.hidden = true;
        const bell = $('#notifyToggle');
        if (bell) {
          bell.setAttribute('aria-expanded', 'false');
          bell.focus();
        }
      });
    }

    loadNotifications();
    if (!state.notifyPoll) state.notifyPoll = window.setInterval(() => { if (!document.hidden) loadNotifications(); }, 30000);
  }

  async function loadNotifications() {
    try {
      const body = await api('/api/portal?action=notifications');
      state.notifications = body.notifications || [];
    } catch (error) {
      state.notifications = [];
    }
    renderNotifyBadge();
    renderNotifyPop();
  }

  function renderNotifyBadge() {
    const badge = $('#notifyBadge');
    if (!badge) return;
    const unread = state.notifications.filter(row => !Number(row.is_read)).length;
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.hidden = unread === 0;
    const toggle = $('#notifyToggle');
    if (toggle) toggle.setAttribute('aria-label', unread ? `Notifications, ${unread} unread` : 'Notifications');
  }

  function renderNotifyPop() {
    const list = $('#notifyList');
    if (!list) return;
    const rows = state.notifications;
    list.innerHTML = rows.length
      ? rows.slice(0, 100).map(row => `
        <button type="button" class="portal-notify-item is-unread" data-notification-id="${Number(row.id)}" data-notification-query="${Number(row.query_id || 0)}" data-notification-app="${Number(row.application_id || 0)}" data-notification-event="${esc(row.event_key || '')}">
          <span class="portal-notify-dot" aria-hidden="true"></span>
          <div>
            <strong>${esc(row.detail || row.event_key || 'Account update')}</strong>
            <small>${esc(fmt(row.created_at))}</small>
          </div>
          <span class="portal-notify-open" aria-hidden="true">Open</span>
        </button>`).join('')
      : `<div class="portal-notify-empty">
          <strong>You're all caught up</strong>
          <p class="portal-muted">New updates will appear here.</p>
        </div>`;
    $$('#notifyList [data-notification-id]').forEach(item => item.addEventListener('click', async () => {
      const notificationId = Number(item.dataset.notificationId || 0);
      const queryId = Number(item.dataset.notificationQuery || 0);
      const applicationId = Number(item.dataset.notificationApp || 0);
      const pop = $('#notifyPop'); if (pop) pop.hidden = true;
      const bell = $('#notifyToggle'); if (bell) bell.setAttribute('aria-expanded', 'false');
      if (!notificationId) return;
      item.disabled = true;
      try {
        await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'mark-notification-read', id: notificationId }) });
        state.notifications = state.notifications.filter(row => Number(row.id) !== notificationId);
        renderNotifyBadge();
        renderNotifyPop();
      } catch (error) {
        item.disabled = false;
        flash = 'We could not update this notification. Please try again.';
        return;
      }
      const eventKey=String(item.dataset.notificationEvent||'');
      if (eventKey.startsWith('leave.')) await navigate('leave');
      else if (queryId) await queryDetail(queryId);
      else if (applicationId) await applicationDetail(applicationId);
      else await navigate(role==='employee'?'overview':'support');
    }));
  }

  /* ---------- Sobhi chat widget ---------- */
  function initChatWidget() {
    if (role !== 'customer') return;
    const panel = $('#portalSobhiPanel');
    const toggle = $('#portalChatToggle');
    if (!panel || !toggle) return;

    const pill = $('#portalChatPill');
    if (pill) setTimeout(() => pill.classList.add('is-hidden'), 6000);

    toggle.addEventListener('click', () => {
      if (panel.hidden) openChat(); else closeChat();
    });

    const closeButton = $('[data-chat-close]', panel);
    if (closeButton) closeButton.addEventListener('click', closeChat);

    const newButton = $('[data-chat-new]', panel);
    if (newButton) newButton.addEventListener('click', newChat);

    const form = $('#portalSobhiForm');
    if (form) {
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const input = $('#portalSobhiInput');
        const message = input.value.trim();
        if (!message) return;
        input.value = '';
        await sendChat(message);
      });
    }

    if (!state.chatBound) {
      state.chatBound = true;
      document.addEventListener('click', event => {
        const trigger = event.target.closest('[data-open-chat]');
        if (!trigger) return;
        event.preventDefault();
        openChat();
      });
    }
  }

  async function openChat() {
    const panel = $('#portalSobhiPanel');
    const toggle = $('#portalChatToggle');
    if (!panel) return;
    panel.hidden = false;
    if (toggle) toggle.setAttribute('aria-expanded', 'true');
    const pill = $('#portalChatPill');
    if (pill) pill.classList.add('is-hidden');
    if (!state.chat.loading) await loadChat(state.chat.loaded);
    const input = $('#portalSobhiInput');
    if (input) setTimeout(() => input.focus(), 120);
  }

  function closeChat() {
    const panel = $('#portalSobhiPanel');
    const toggle = $('#portalChatToggle');
    if (panel) panel.hidden = true;
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  async function loadChat(silent) {
    if (state.chat.loading) return;
    state.chat.loading = true;
    state.chat.error = '';
    if (!silent) renderChatLog(true);
    try {
      let body = await api('/api/portal?action=chat-session');
      if (!body.session) {
        await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'start-chat' }) });
        body = await api('/api/portal?action=chat-session');
      }
      state.chat.session = body.session || null;
      state.chat.messages = body.messages || [];
      state.chat.loaded = true;
    } catch (error) {
      if (!silent) state.chat.error = error.message;
    } finally {
      state.chat.loading = false;
      renderChatLog();
    }
  }

  function renderChatLog(connecting) {
    const log = $('#portalSobhiLog');
    if (!log) return;
    if (connecting) {
      log.innerHTML = '<p class="portal-sobhi-empty">Connecting you to Sobhi…</p>';
      return;
    }
    if (state.chat.error) {
      log.innerHTML = `<p class="portal-sobhi-empty is-error">${esc(state.chat.error)}</p>`;
      return;
    }
    const messages = state.chat.messages;
    log.innerHTML = messages.length
      ? messages.map(message => {
          const mine = message.sender_type === 'customer';
          return `<div class="sobhi-msg sobhi-msg--${mine ? 'user' : 'assistant'}">
            ${mine ? '' : '<span class="sobhi-msg-avatar" aria-hidden="true">S</span>'}
            <div class="sobhi-bubble">
              <div class="sobhi-bubble-text">${mine ? esc(message.message_text) : renderSobhiText(message.message_text).replace(/\b(SFSL|SFSI)(\d{10,})\b/g, (match) => `<span class="portal-reference-inline">${match}${copyControl(match)}</span>`)}</div>
              <span class="portal-sobhi-stamp">${mine ? 'You' : 'Sobhi'} · ${esc(fmt(message.created_at))}</span>
            </div>
          </div>`;
        }).join('')
      : '<p class="portal-sobhi-empty">Hi! Ask me about your enquiry, documents or next steps.</p>';
    log.scrollTop = log.scrollHeight;
  }

  async function sendChat(text) {
    if (!state.chat.session) await loadChat();
    if (!state.chat.session) return;
    const sessionId = state.chat.session.id;
    state.chat.messages.push({ sender_type: 'customer', message_text: text, created_at: new Date().toISOString() });
    renderChatLog();
    try {
      await api('/api/portal', {
        method: 'POST',
        body: JSON.stringify({ action: 'chat-message', sessionId, message: text })
      });
      const body = await api('/api/portal?action=chat-session');
      state.chat.session = body.session || state.chat.session;
      state.chat.messages = body.messages || state.chat.messages;
    } catch (error) {
      state.chat.messages.push({ sender_type: 'sobhi', message_text: `Sorry, I could not send that. ${error.message}`, created_at: new Date().toISOString() });
    }
    renderChatLog();
  }

  async function newChat() {
    if (!(await showPortalActionDialog({ title: 'Start a new conversation', message: 'Start a new conversation? This chat stays in your support history.', confirmLabel: 'Start new conversation' }))?.confirmed) return;
    try {
      if (state.chat.session) {
        await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'close-chat', sessionId: state.chat.session.id }) });
      }
      state.chat = { session: null, messages: [], loading: false, loaded: false, error: '' };
      await loadChat();
      const input = $('#portalSobhiInput');
      if (input) input.focus();
    } catch (error) {
      alert(error.message);
    }
  }

  /* ---------- Administrator lender management ---------- */
  async function renderSecurity(content) {
    if (role !== 'admin'&&user?.designation!=='Managing Director') throw new Error('Company leadership access required.');
    content.innerHTML = `<div class="portal-security-page"><section class="portal-security-hero"><div class="portal-security-hero-icon" aria-hidden="true">⌑</div><div><p class="portal-eyebrow">ACCOUNT ADMINISTRATION</p><h2>Account access &amp; recovery</h2><p>Find a customer or employee account to review sign-in status, restore access or send a secure, single-use password reset link.</p></div></section><section class="portal-panel portal-security-search-card"><div class="portal-panel-head"><div><h3>Find an account</h3><p class="portal-muted">Search by name, email, phone number or account ID.</p></div></div><form id="securitySearchForm" class="portal-security-search-form"><label>Account type<span class="portal-security-type-select"><select name="type"><option value="customer">Customer account</option><option value="employee">Employee account</option></select></span></label><label class="portal-security-query-label">Search account<input name="term" minlength="2" required autocomplete="off" aria-autocomplete="list" aria-controls="securityAccountSuggestions" placeholder="Enter at least 3 characters to see matches"><div id="securityAccountSuggestions" class="portal-security-suggestions" role="listbox" aria-label="Matching accounts" hidden></div></label><button class="portal-button primary" type="submit"><span aria-hidden="true">⌕</span> Search accounts</button></form><p class="portal-security-privacy"><span aria-hidden="true">♢</span> For security, reset links are sent only to the account’s registered email address.</p><p id="securityError" class="form-error" role="alert"></p></section><section class="portal-panel portal-security-results-card"><div class="portal-panel-head"><div><h3>Search results</h3><p class="portal-muted">Account details and available recovery actions appear here after a search.</p></div></div><div id="securityResults"><div class="portal-security-empty"><span aria-hidden="true">⌕</span><strong>Search for an account to begin</strong><p>Matching accounts and their current login-lock status will appear here.</p></div></div></section></div>`;
    const form=$('#securitySearchForm',content),results=$('#securityResults',content),error=$('#securityError',content),termInput=form.elements.term,suggestions=$('#securityAccountSuggestions',content),typeInput=form.elements.type;
    let suggestionTimer=null,suggestionRequest=0;
    const hideSuggestions=()=>{suggestions.hidden=true;suggestions.innerHTML='';termInput.setAttribute('aria-expanded','false');};
    const loadSuggestions=async()=>{
      const term=String(termInput.value||'').trim();
      if(term.length<3){hideSuggestions();return;}
      const request=++suggestionRequest;
      try{
        const data=await api(`/api/portal?action=admin-security-search&type=${encodeURIComponent(typeInput.value)}&term=${encodeURIComponent(term)}`);
        if(request!==suggestionRequest||term!==String(termInput.value||'').trim())return;
        const items=Array.isArray(data.items)?data.items:[];
        suggestions.innerHTML=items.length?items.map(item=>`<button type="button" class="portal-security-suggestion" role="option" data-account-id="${Number(item.id)}" data-account-name="${esc(item.full_name||'')}" ><span class="portal-security-suggestion-name">${esc(item.full_name||'Unnamed account')}</span><small>${esc(item.account_reference||`${typeInput.value==='employee'?'Employee':'Customer'} #${item.id}`)}</small></button>`).join(''):'<div class="portal-security-suggestion-empty">No matching accounts</div>';
        suggestions.hidden=false;termInput.setAttribute('aria-expanded','true');
      }catch(_){if(request===suggestionRequest)hideSuggestions();}
    };
    termInput.addEventListener('input',()=>{clearTimeout(suggestionTimer);suggestionTimer=setTimeout(loadSuggestions,220);});
    typeInput.addEventListener('change',()=>{clearTimeout(suggestionTimer);hideSuggestions();if(String(termInput.value||'').trim().length>=3)loadSuggestions();});
    suggestions.addEventListener('click',e=>{const option=e.target.closest('[data-account-id]');if(!option)return;termInput.value=option.dataset.accountName||termInput.value;hideSuggestions();form.requestSubmit();});
    termInput.addEventListener('keydown',e=>{if(e.key==='Escape')hideSuggestions();if(e.key==='ArrowDown'&&!suggestions.hidden){const first=suggestions.querySelector('[data-account-id]');if(first){e.preventDefault();first.focus();}}});
    suggestions.addEventListener('keydown',e=>{const options=[...suggestions.querySelectorAll('[data-account-id]')],index=options.indexOf(e.target);if(e.key==='ArrowDown'){e.preventDefault();options[Math.min(index+1,options.length-1)]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();if(index<=0)termInput.focus();else options[index-1].focus();}else if(e.key==='Escape'){hideSuggestions();termInput.focus();}});
    form.onsubmit=async e=>{e.preventDefault();hideSuggestions();error.textContent='';results.innerHTML='<p class="portal-muted">Searching…</p>';try{const f=formData(form);const data=await api(`/api/portal?action=admin-security-search&type=${encodeURIComponent(f.type)}&term=${encodeURIComponent(f.term)}`);results.innerHTML=data.items.length?`<div class="portal-table-wrap"><table class="portal-table portal-security-table"><thead><tr><th>Account</th><th>Contact</th><th>Login status</th><th>Actions</th></tr></thead><tbody>${data.items.map(item=>`<tr><td><strong>${esc(item.full_name)}</strong><br><small>${esc(item.account_reference||item.id)} · ${esc(f.type)}</small></td><td>${esc(item.email||'No email')}<br>${esc(item.phone_masked||'No mobile')}</td><td>${item.locked?`<span class="status-pill status-warning">Locked until ${esc(new Date(item.locked_until).toLocaleString())}</span>`:`<span class="status-pill">Not locked</span>`}<br><small>${Number(item.failed_attempts||0)} failed attempt(s)</small></td><td><button class="btn btn-secondary" data-security-unlock="${item.id}" data-security-type="${f.type}">Unlock</button> <button class="btn btn-primary" data-security-reset="${item.id}" data-security-type="${f.type}">Email reset link</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="portal-security-empty"><span aria-hidden="true">⌕</span><strong>No matching accounts</strong><p>Try another name, email address, phone number or ID.</p></div>'; }catch(err){results.innerHTML='';error.textContent=err.message;}};
    results.onclick=async e=>{const unlock=e.target.closest('[data-security-unlock]'),reset=e.target.closest('[data-security-reset]');if(!unlock&&!reset)return;const button=unlock||reset;button.disabled=true;try{const payload={action:unlock?'admin-security-unlock':'admin-password-reset-link',userType:button.dataset.securityType,userId:Number(button.dataset[unlock?'securityUnlock':'securityReset'])};const out=await api('/api/portal',{method:'POST',body:JSON.stringify(payload)});flash=out.message||'Security action completed.';form.requestSubmit();}catch(err){error.textContent=err.message;button.disabled=false;}};
  }

  async function renderLenderManagement(content) {
    if (role !== 'admin'&&user?.designation!=='Managing Director') throw new Error('Company leadership access is required.');
    const body = await api('/api/portal?action=lender-management');
    const lenders = body.lenders || [];
    content.innerHTML = takeFlash() + `
      <section class="portal-page-intro"><p class="portal-eyebrow">ADMINISTRATION</p><h2>Lender Management</h2><p>Maintain approved lenders and their unique DSA codes. Existing applications retain their lender associations.</p></section>
      ${panel('Lenders', `
        <div class="portal-toolbar"><label>Search lenders<input class="portal-input" id="lenderSearch" type="search" placeholder="Search lender name or DSA code"></label><label>Status<select class="portal-select" id="lenderStatusFilter"><option value="all">All lenders</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label></div>
        <div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Lender</th><th>DSA code</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody id="lenderTableBody"></tbody></table></div>
        <p class="portal-muted" id="lenderResultCount" aria-live="polite"></p>
      `)}
      ${panel('Add lender', `
        <form class="portal-form" id="lenderManagementForm">
          <input type="hidden" name="id" value="">
          <div class="portal-form-grid">
            <label>Lender name<input class="portal-input" name="name" maxlength="160" minlength="2" required placeholder="Enter lender name"></label>
            <label>Unique DSA code<input class="portal-input" name="dsaCode" maxlength="64" minlength="1" pattern="[A-Za-z0-9][A-Za-z0-9._/-]{0,63}" required placeholder="e.g. ABC123"></label>
          </div>
          <p class="portal-field-help">DSA codes are stored in uppercase and must be unique across lenders.</p>
          <div class="portal-form-actions"><button class="portal-button primary" id="saveLenderButton" type="submit">Add lender</button><button class="portal-button" id="cancelLenderEdit" type="button" hidden>Cancel edit</button></div>
          <p class="form-error" id="lenderManagementError" role="alert"></p>
        </form>
      `)}`;

    if(currentView==='lenders') { const addPanel=Array.from(content.querySelectorAll('section')).find(section=>/Add lender/i.test(section.innerText||'')); if(addPanel)addPanel.hidden=true; const intro=Array.from(content.querySelectorAll('section')).find(section=>/Lender Management/i.test(section.innerText||'')); if(intro&&!intro.querySelector('[data-view=\"lender-create\"]')){const action=document.createElement('button');action.className='portal-button primary';action.type='button';action.dataset.view='lender-create';action.textContent='＋ Add lender';(intro.querySelector('.portal-page-intro')||intro.querySelector('.portal-panel-head')||intro).appendChild(action);} }
    const tableBody = $('#lenderTableBody', content);
    const search = $('#lenderSearch', content);
    const statusFilter = $('#lenderStatusFilter', content);
    const count = $('#lenderResultCount', content);
    const form = $('#lenderManagementForm', content);
    const errorNode = $('#lenderManagementError', content);
    const saveButton = $('#saveLenderButton', content);
    const cancelButton = $('#cancelLenderEdit', content);
    const drawRows = () => {
      const term = String(search.value || '').trim().toLowerCase();
      const status = statusFilter.value;
      const filtered = lenders.filter(item => {
        const matchesTerm = !term || `${item.name || ''} ${item.dsa_code || ''}`.toLowerCase().includes(term);
        const active = Number(item.is_active) === 1;
        return matchesTerm && (status === 'all' || (status === 'active' ? active : !active));
      });
      tableBody.innerHTML = filtered.map(item => `<tr>
        <td><strong>${esc(item.name)}</strong></td><td>${esc(item.dsa_code || 'Not assigned')}</td>
        <td><span class="status-pill">${Number(item.is_active) === 1 ? 'Active' : 'Inactive'}</span></td>
        <td>${esc(fmt(item.created_at))}</td>
        <td><div class="portal-actions"><button class="portal-button portal-button-quiet" type="button" data-edit-lender="${Number(item.id)}">Edit</button><button class="portal-button ${Number(item.is_active) === 1 ? 'portal-button-danger' : ''}" type="button" data-toggle-lender="${Number(item.id)}" data-active="${Number(item.is_active) === 1 ? '1' : '0'}">${Number(item.is_active) === 1 ? 'Deactivate' : 'Activate'}</button></div></td>
      </tr>`).join('') || '<tr><td colspan="5" class="portal-empty">No lenders match your search.</td></tr>';
      count.textContent = `Showing ${filtered.length} of ${lenders.length} lender${lenders.length === 1 ? '' : 's'}.`;
    };
    const resetForm = () => {
      form.reset();
      form.elements.id.value = '';
      saveButton.textContent = 'Add lender';
      cancelButton.hidden = true;
      errorNode.textContent = '';
    };
    search.addEventListener('input', drawRows);
    statusFilter.addEventListener('change', drawRows);
    tableBody.addEventListener('click', async event => {
      const editButton = event.target.closest('[data-edit-lender]');
      const toggleButton = event.target.closest('[data-toggle-lender]');
      if (editButton) {
        const item = lenders.find(row => Number(row.id) === Number(editButton.dataset.editLender));
        if (!item) return;
        form.elements.id.value = item.id;
        form.elements.name.value = item.name || '';
        form.elements.dsaCode.value = item.dsa_code || '';
        saveButton.textContent = 'Save changes';
        cancelButton.hidden = false;
        errorNode.textContent = '';
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        form.elements.name.focus();
        return;
      }
      if (toggleButton) {
        const id = Number(toggleButton.dataset.toggleLender);
        const currentlyActive = toggleButton.dataset.active === '1';
        const item = lenders.find(row => Number(row.id) === id);
        const verb = currentlyActive ? 'deactivate' : 'reactivate';
        if (!item) return;
        const decision = await showPortalActionDialog({ title: `${currentlyActive ? 'Deactivate' : 'Reactivate'} lender`, message: `Are you sure you want to ${verb} ${item.name}?`, confirmLabel: `${currentlyActive ? 'Deactivate' : 'Reactivate'} lender`, tone: currentlyActive ? 'danger' : 'success' });
        if (!decision?.confirmed) return;
        toggleButton.disabled = true;
        try {
          await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'set-lender-active', id, isActive: !currentlyActive }) });
          flash = `Lender ${currentlyActive ? 'deactivated' : 'reactivated'} successfully.`;
          await renderLenderManagement(content);
        } catch (error) {
          toggleButton.disabled = false;
          await showPortalNotice('Could not update lender status', error.message);
        }
      }
    });
    cancelButton.addEventListener('click', resetForm);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      errorNode.textContent = '';
      if (!form.reportValidity()) return;
      const fields = formData(form);
      const editing = Boolean(fields.id);
      saveButton.disabled = true;
      try {
        await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: editing ? 'update-lender' : 'create-lender', ...fields }) });
        flash = editing ? 'Lender details updated successfully.' : 'Lender added successfully.';
        await renderLenderManagement(content);
      } catch (error) {
        errorNode.textContent = error.message || 'Unable to save lender details.';
        saveButton.disabled = false;
      }
    });
    drawRows();
  }

  async function loadBusinessMoneySummary(content) {
    const slot=$('#applicationBusinessMoneySummary',content);if(!slot)return;
    try{
      const period=new Date().toISOString().slice(0,7),data=await api('/api/portal?action=business-performance&period='+encodeURIComponent(period));
      if(!slot.isConnected)return;
      const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:0});
      const achieved=x=>Number(x.achieved_amount||0),target=x=>Number(x.target_amount||0);
      const state=x=>!target(x)?'not-set':achieved(x)>=target(x)?'green':achieved(x)>=target(x)*.7?'amber':'red';
      const ranked=(items)=>items.slice().sort((a,b)=>achieved(b)-achieved(a)).slice(0,6);
      const renderRankChart=(items,label)=>{
        const list=ranked(items),max=Math.max(1,...list.map(x=>achieved(x)),...list.map(x=>target(x)));
        return list.map((x,i)=>{const name=x.full_name||x.name||'Unassigned',pct=target(x)?Math.round(achieved(x)/target(x)*100):null;return `<div class="portal-business-chart-row"><div class="portal-business-chart-row-head"><span class="portal-business-chart-rank">${String(i+1).padStart(2,'0')}</span><div class="portal-business-chart-name"><strong>${esc(name)}</strong><small>${target(x)?money(target(x))+' target':'Target not set'}</small></div><b class="portal-target-status ${state(x)}">${pct===null?'—':pct+'%'}</b><strong class="portal-business-chart-value">${money(achieved(x))}</strong></div><div class="portal-business-chart-track"><i class="target" style="width:${target(x)/max*100}%"></i><i class="achieved ${state(x)}" style="width:${achieved(x)/max*100}%"></i></div></div>`;}).join('')||'<div class="portal-chart-empty"><strong>No business recorded yet</strong><p>Disbursed business will appear here as applications are completed.</p></div>';
      };
      const employeeRows=ranked(data.employees||[]),employeeTotal=(data.employees||[]).reduce((n,x)=>n+achieved(x),0);
      const palette=['#4779e6','#18a889','#9b7be8','#e5a13a','#e36d7b','#69a8c8'];
      const donutItems=employeeRows.map((x,i)=>({label:x.full_name||x.name||'Employee',value:achieved(x),color:palette[i%palette.length]}));
      const otherEmployees=Math.max(0,(data.employees||[]).length-employeeRows.length);
      if(otherEmployees){const topTotal=donutItems.reduce((n,x)=>n+x.value,0);donutItems.push({label:'Other employees',value:Math.max(0,employeeTotal-topTotal),color:'#b9c5d1'});}
      let donutOffset=0;const donutStops=donutItems.map(x=>{const from=employeeTotal?donutOffset/employeeTotal*100:0;donutOffset+=x.value;return `${x.color} ${from}% ${employeeTotal?donutOffset/employeeTotal*100:100}%`;}).join(', ');
      const donut=`<div class="portal-business-donut-layout"><div class="portal-business-donut ${employeeTotal?'':'is-empty'}" style="--business-donut:conic-gradient(${employeeTotal?donutStops:'#e9eef0 0% 100%'});"><div><small>EMPLOYEE BUSINESS</small><strong>${money(employeeTotal)}</strong><span>This month</span></div></div><div class="portal-business-donut-legend">${donutItems.map(x=>`<div><i style="--legend-color:${x.color}"></i><span>${esc(x.label)}</span><strong>${money(x.value)}</strong><small>${employeeTotal?Math.round(x.value/employeeTotal*100):0}%</small></div>`).join('')||'<p class="portal-muted">No employee business to display.</p>'}</div></div>`;
      const employeeTargets=data.employees||[],targetGroups=[{label:'Target met',color:'#15966a',count:employeeTargets.filter(x=>target(x)>0&&achieved(x)>=target(x)).length},{label:'Needs attention',color:'#e7a23b',count:employeeTargets.filter(x=>target(x)>0&&achieved(x)>=target(x)*.7&&achieved(x)<target(x)).length},{label:'Below target',color:'#e15b65',count:employeeTargets.filter(x=>target(x)>0&&achieved(x)<target(x)*.7).length},{label:'Target not set',color:'#aab5c0',count:employeeTargets.filter(x=>target(x)<=0).length}];
      const targetCount=employeeTargets.length;let healthOffset=0;const healthStops=targetGroups.map(g=>{const from=targetCount?healthOffset/targetCount*100:0;healthOffset+=g.count;return `${g.color} ${from}% ${targetCount?healthOffset/targetCount*100:100}%`;}).join(', ');
      const healthDonut=`<div class="portal-business-health-layout"><div class="portal-business-donut portal-business-health-donut ${targetCount?'':'is-empty'}" style="--business-donut:conic-gradient(${targetCount?healthStops:'#e9eef0 0% 100%'});"><div><small>EMPLOYEES</small><strong>${targetCount}</strong><span>in scope</span></div></div><div class="portal-business-donut-legend">${targetGroups.map(g=>`<div><i style="--legend-color:${g.color}"></i><span>${g.label}</span><strong>${g.count}</strong><small>${targetCount?Math.round(g.count/targetCount*100):0}%</small></div>`).join('')}</div></div>`;
      slot.innerHTML=`<section class="portal-panel portal-business-money-summary"><div class="portal-panel-head"><div><span class="portal-eyebrow">BUSINESS VALUE · ${esc(period)}</span><h2>Disbursed business performance</h2><p class="portal-muted">Business value is based on disbursed applications and their recorded loan amount. All charts show the current reporting month.</p><div class="portal-performance-legend"><span><i class="portal-dot target"></i>Monthly target</span><span><i class="portal-dot achieved"></i>Disbursed business</span><span class="portal-target-status green"><i></i>Target met · 100%+</span><span class="portal-target-status amber"><i></i>Needs attention · 70–99%</span><span class="portal-target-status red"><i></i>Below target · under 70%</span><span class="portal-target-status not-set"><i></i>Target not set</span></div></div><button class="portal-button" type="button" data-view="performance-dashboard">Open Performance</button></div><div class="portal-business-money-grid"><article><span>Employee business</span><strong>${money(employeeTotal)}</strong><small>Disbursed this month</small></article><article><span>Branch business</span><strong>${money((data.branches||[]).reduce((n,x)=>n+achieved(x),0))}</strong><small>Branch aggregation · same business roll-up</small></article><article><span>Regional business</span><strong>${money((data.regions||[]).reduce((n,x)=>n+achieved(x),0))}</strong><small>Regional aggregation · same business roll-up</small></article></div><div class="portal-business-overview-chart-grid"><section class="portal-business-overview-chart"><div class="portal-business-chart-heading"><span class="portal-eyebrow">CONTRIBUTION</span><h3>Employee business mix</h3><p>Share of disbursed business by employee.</p></div>${donut}<p class="portal-chart-footnote-text">Employee values are used for this mix to avoid double-counting branch and regional roll-ups.</p></section><section class="portal-business-overview-chart"><div class="portal-business-chart-heading"><span class="portal-eyebrow">TARGET HEALTH</span><h3>Employee target status</h3><p>How employee records compare with monthly targets.</p></div>${healthDonut}</section><section class="portal-business-overview-chart"><div class="portal-business-chart-heading"><span class="portal-eyebrow">LEADERBOARD</span><h3>Top employees</h3><p>Ranked by disbursed business, with target progress.</p></div><div class="portal-business-rank-chart">${renderRankChart(data.employees||[],'Employee')}</div><div class="portal-chart-footnote"><span><i class="portal-dot target"></i>Target</span><span><i class="portal-dot achieved"></i>Disbursed</span></div></section><section class="portal-business-overview-chart"><div class="portal-business-chart-heading"><span class="portal-eyebrow">BRANCH PERFORMANCE</span><h3>Branch achievement</h3><p>Highest disbursed branches and progress against target.</p></div><div class="portal-business-rank-chart">${renderRankChart(data.branches||[],'Branch')}</div><div class="portal-chart-footnote"><span><i class="portal-dot target"></i>Target</span><span><i class="portal-dot achieved"></i>Disbursed</span></div></section><section class="portal-business-overview-chart portal-business-overview-chart-wide"><div class="portal-business-chart-heading"><span class="portal-eyebrow">REGIONAL PERFORMANCE</span><h3>Regional achievement</h3><p>Compare regional business outcomes for the reporting month.</p></div><div class="portal-business-region-chart">${renderRankChart(data.regions||[],'Region')}</div><div class="portal-chart-footnote"><span><i class="portal-dot target"></i>Target</span><span><i class="portal-dot achieved"></i>Disbursed</span></div></section></div><p class="portal-chart-footnote-text">Employee, branch and regional totals are different organisational views of the same business and must not be added together.</p></section>`;
    }catch(error){if(slot.isConnected)slot.innerHTML='<section class="portal-panel portal-business-money-summary"><p class="portal-muted">Business value analytics will be available after the business-target database migration is applied.</p></section>';}
  }

  /* ---------- Admin dashboard ---------- */
  function renderAdminDashboard(content, body) {
    const m=body.metrics||{},moneyless=n=>Number(n||0).toLocaleString('en-IN');
    const metricCards=[['Applications',m.total,'All matching applications'],['Active pipeline',m.active,'Not yet closed'],['Approved / disbursed',m.approved,'Positive outcomes'],['Rejected',m.rejected,'Declined applications'],['In progress',m.inProgress,'Awaiting a next step'],['Documents requested',m.documents,'Requires follow-up']];
    const metricsHtml=`<section class="portal-exec-metrics">${metricCards.map((x,i)=>`<article class="portal-exec-metric metric-tone-${i}"><span>${x[0]}</span><strong>${moneyless(x[1])}</strong><small>${x[2]}</small></article>`).join('')}</section>`;
    const options=(items,valueKey,labelFn,selected)=>items.map(x=>`<option value="${esc(String(x[valueKey]))}" ${String(x[valueKey])===String(selected||'')?'selected':''}>${esc(labelFn(x))}</option>`).join('');
    const filters=`<section class="portal-panel portal-exec-filter"><div class="portal-panel-head"><div><h2>Business filters</h2><p class="portal-muted">Apply the same scope to headline metrics, charts and application records.</p></div><button class="portal-button" type="button" id="resetExecutiveFilters">Reset filters</button></div><form id="executiveFilterForm" class="portal-exec-filter-grid"><label>Region<select class="portal-select" name="regionId"><option value="">All regions</option>${options(body.regions||[],'id',x=>x.name,body.regionId)}</select></label><label>Branch<select class="portal-select" name="branchId"><option value="">All branches</option>${options(body.branches||[],'id',x=>`${x.name} · ${String(x.branch_number||0).padStart(3,'0')}`,body.branchId)}</select></label><label>Application status<select class="portal-select" name="status"><option value="">All statuses</option>${['Submitted','Assigned','Under Review','Documents Required','Awaiting Customer','Verification','On Hold','Approved','Disbursed','Rejected','Withdrawn','Closed'].map(x=>`<option ${x===body.status?'selected':''}>${x}</option>`).join('')}</select></label><label>From date<input class="portal-input" name="from" type="date" value="${esc(body.from||'')}"></label><label>To date<input class="portal-input" name="to" type="date" value="${esc(body.to||'')}"></label><div class="portal-exec-filter-actions"><button class="portal-button primary" type="submit">Apply filters</button></div></form></section>`;
    const months=body.monthly||[],weeks=body.weekly||[],maxMonth=Math.max(1,...months.map(x=>Number(x.total||0))),maxWeek=Math.max(1,...weeks.map(x=>Number(x.total||0)));
    const bars=months.slice(-8).map(x=>`<div class="portal-exec-bar-item"><div class="portal-exec-stacked-bar"><i class="approved" style="height:${Math.max(0,Number(x.approved||0)/maxMonth*100)}%"></i><i class="rejected" style="height:${Math.max(0,Number(x.rejected||0)/maxMonth*100)}%"></i><i class="active" style="height:${Math.max(0,Number(x.active||0)/maxMonth*100)}%"></i></div><strong>${esc(String(x.month||'').slice(5))}</strong><small>${moneyless(x.total)}</small></div>`).join('')||'<p class="portal-empty">No monthly trend data for this selection.</p>';
    const points=months.slice(-10).map((x,i,arr)=>{const width=520,height=160,pad=18,xx=pad+(arr.length<=1?0:i*(width-pad*2)/(arr.length-1)),yy=height-pad-(Number(x.total||0)/maxMonth)*(height-pad*2);return `${xx},${yy}`}).join(' ');
    const lineChart=`<svg class="portal-exec-line-svg" viewBox="0 0 520 160" role="img" aria-label="Monthly application trend"><line x1="18" y1="142" x2="502" y2="142"/><line x1="18" y1="88" x2="502" y2="88"/><line x1="18" y1="34" x2="502" y2="34"/><polyline points="${points}"/>${months.slice(-10).map((x,i,arr)=>{const xx=18+(arr.length<=1?0:i*484/(arr.length-1)),yy=142-(Number(x.total||0)/maxMonth)*124;return `<circle cx="${xx}" cy="${yy}" r="3.5"><title>${esc(x.month)}: ${moneyless(x.total)}</title></circle>`}).join('')}</svg>`;
    const total=Number(m.total||0),approved=Number(m.approved||0),active=Number(m.active||0),rejected=Number(m.rejected||0),rate=total?Math.round(approved/total*100):0;
    const charts=`<section class="portal-exec-chart-grid"><article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Application volume by month</h2><p class="portal-muted">Stacked outcomes for the selected filters</p></div></div><div class="portal-exec-bars">${bars}</div><div class="portal-exec-legend"><span><i class="approved"></i>Approved / disbursed</span><span><i class="rejected"></i>Rejected</span><span><i class="active"></i>Active pipeline</span></div></article><article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Application trend</h2><p class="portal-muted">Monthly submissions</p></div></div>${lineChart}<div class="portal-exec-axis-labels">${months.slice(-10).map(x=>`<span>${esc(String(x.month||'').slice(5))}</span>`).join('')}</div></article><article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Portfolio mix</h2><p class="portal-muted">Current result distribution</p></div></div><div class="portal-exec-donut-wrap"><div class="portal-exec-donut" style="--approved:${total?approved/total*100:0}%;--rejected:${total?rejected/total*100:0}%"><div><strong>${moneyless(total)}</strong><small>Applications</small></div></div><div class="portal-exec-legend vertical"><span><i class="approved"></i>Approved / disbursed <b>${moneyless(approved)}</b></span><span><i class="rejected"></i>Rejected <b>${moneyless(rejected)}</b></span><span><i class="active"></i>Active pipeline <b>${moneyless(active)}</b></span></div></div></article><article class="portal-panel portal-exec-chart"><div class="portal-panel-head"><div><h2>Outcome indicators</h2><p class="portal-muted">Share of approved outcomes in current result set</p></div></div><div class="portal-exec-progress-list"><div><span>Approval / disbursal</span><strong>${rate}%</strong><i><b style="width:${rate}%"></b></i></div><div><span>Active pipeline</span><strong>${total?Math.round(active/total*100):0}%</strong><i><b style="width:${total?Math.round(active/total*100):0}%"></b></i></div><div><span>Rejection</span><strong>${total?Math.round(rejected/total*100):0}%</strong><i><b style="width:${total?Math.round(rejected/total*100):0}%"></b></i></div></div></article></section>`;
    const rows=body.recent||[];const overview=`<section class="portal-panel portal-exec-applications"><div class="portal-panel-head"><div><h2>Application overview</h2><p class="portal-muted">${rows.length} latest matching records · exports respect the selected filters.</p></div><div class="portal-actions"><button class="portal-button" type="button" id="exportApplicationsCsv">Download Excel (.xlsx)</button><button class="portal-button primary" type="button" id="exportApplicationsPdf">Print / Save as PDF</button></div></div><label class="portal-exec-search">Search applications<input id="executiveApplicationSearch" class="portal-input" type="search" placeholder="Reference, customer, product or employee"></label><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Reference</th><th>Applicant / product</th><th>Region / branch</th><th>Assigned to</th><th>Status</th><th>Priority</th><th>Submitted</th></tr></thead><tbody id="executiveApplicationRows">${rows.map(x=>`<tr data-application-search="${esc([x.reference_number,x.customer_name,x.product_name,x.assigned_employee_name,x.branch_name,x.region_name,x.status].join(' ').toLowerCase())}"><td><a href="#application-${Number(x.id)}" class="portal-reference-link" data-analytics-app="${Number(x.id)}">${esc(x.reference_number||'—')}</a></td><td>${esc(x.customer_name||'—')}<br><small>${esc(x.product_name||x.application_type||'—')}</small></td><td>${esc(x.region_name||'—')}<br><small>${esc(x.branch_name||'—')}</small></td><td>${esc(x.assigned_employee_name||'Unassigned')}</td><td><span class="portal-hr-status ${String(x.status||'').toLowerCase().replace(/\s+/g,'-')}">${esc(x.status||'—')}</span></td><td>${esc(x.priority||'Normal')}</td><td>${esc(fmt(x.submitted_at))}</td></tr>`).join('')||'<tr><td colspan="7" class="portal-empty">No applications match the selected filters.</td></tr>'}</tbody></table></div></section>`;
    content.innerHTML=takeFlash()+`<div class="portal-hr-welcome"><div><span class="portal-eyebrow">APPLICATION INTELLIGENCE</span><h2>Leads Analytics &amp; Status Overview</h2><p>Filter the portfolio by region, branch, status and submission dates. Charts, records and exports follow the same selection.</p></div><span class="portal-muted">Portfolio trends, filters and exportable records</span></div>`+metricsHtml+filters+charts+`<div id="applicationBusinessMoneySummary"></div>`+overview;loadBusinessMoneySummary(content);
    const form=$('#executiveFilterForm',content);form.onsubmit=async e=>{e.preventDefault();const f=formData(form);if(f.from&&f.to&&f.from>f.to){alert('From date must be on or before To date.');return;}const params=new URLSearchParams(Object.entries(f).filter(([,v])=>v));try{const next=await api('/api/portal?action=dashboard&'+params.toString());renderAdminDashboard(content,next);}catch(err){alert(err.message);}};
    $('#resetExecutiveFilters',content).onclick=async()=>{try{const next=await api('/api/portal?action=dashboard');renderAdminDashboard(content,next);}catch(err){alert(err.message);}};
    $('#executiveApplicationSearch',content).oninput=e=>$$('[data-application-search]',content).forEach(row=>row.hidden=!row.dataset.applicationSearch.includes(e.target.value.trim().toLowerCase()));
    $$('[data-analytics-app]',content).forEach(link=>link.addEventListener('click',async event=>{event.preventDefault();await openCustomerApplicationModal(Number(link.dataset.analyticsApp),'application-analytics');}));
    const visibleRows=()=>Array.from($$('#executiveApplicationRows tr[data-application-search]',content)).filter(row=>!row.hidden);
    $('#exportApplicationsCsv',content).onclick=()=>{const fields=formData($('#executiveFilterForm',content)),term=$('#executiveApplicationSearch',content).value.trim(),params=new URLSearchParams(Object.entries(fields).filter(([,v])=>v));if(term)params.set('term',term);window.location.href='/api/portal?action=application-report-export&'+params.toString();};
    $('#exportApplicationsPdf',content).onclick=()=>{const printWindow=window.open('','_blank');if(!printWindow){alert('Allow pop-ups to print or save the report as PDF.');return;}try{printWindow.opener=null;}catch(_){}const table=$('.portal-exec-applications .portal-table',content).outerHTML;printWindow.document.write(`<!doctype html><html><head><title>Sobhakrita Application Overview</title><meta charset="utf-8"><style>body{font:12px Arial,sans-serif;color:#182230;padding:24px}h1{font-size:22px}p{color:#596579}table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9e1ea;padding:8px;text-align:left}th{background:#eef3f8}small{display:block;color:#596579;margin-top:3px}@media print{body{padding:0}}</style></head><body><h1>Sobhakrita · Application overview</h1><p>Generated ${new Date().toLocaleString('en-IN')}</p>${table}</body></html>`);printWindow.document.close();printWindow.focus();printWindow.print();};
  }

  /* ---------- Application detail ---------- */
  async function applicationDetail(id, staffSearch = false, fromHistory = false, returnViewOverride = '') {
    const content = $('#portalContent');
    const fromCustomerSearch = returnViewOverride ? returnViewOverride === 'search-applications' : (staffSearch || (role !== 'customer' && currentView === 'search-applications')); 
    const fromOverview = returnViewOverride ? returnViewOverride === 'overview' : (role !== 'customer' && !fromCustomerSearch && currentView === 'overview');
    previousView = currentView || 'overview';
    if (role !== 'customer') {
      leadSearchReturnView = fromCustomerSearch ? 'search-applications' : fromOverview ? 'overview' : 'applications';
      if (!fromHistory) { try { history.pushState({ portalApplicationDetail: Number(id), portalReturnView: leadSearchReturnView, leadSearchTerm, portalLeadFilter: leadMetricFilter, portalDashboardFilter: dashboardLeadState.filter, portalDashboardSearch: dashboardLeadState.search, portalDashboardPage: dashboardLeadState.page }, '', '#application-' + Number(id)); } catch (_) { /* history may be unavailable */ } }
    }
    const pageFooter = $('#portalPageFooter');
    if (pageFooter) pageFooter.hidden = false;
    const heading = root.querySelector('.portal-top h1');
    if (heading) heading.textContent = 'Application details';
    document.title = `Application details | ${ROLE_LABEL[role] || 'Secure'} portal | Sobhakrita Fintech`;
    try {
      const body = await api('/api/portal?action=application&id=' + id + (fromCustomerSearch ? '&staffSearch=1' : ''));
      const application = body.application;
      const staffCanManageThisApp = role === 'admin' || Number(application.assigned_employee_id) === Number(user && user.id);
      let reassignmentRoster=[];if(role==='admin'){try{const roster=await api('/api/portal?action=employees');reassignmentRoster=(roster.employees||[]).filter(x=>Number(x.is_active)===1);}catch(_){}}else if(role==='employee'&&staffCanManageThisApp){try{const roster=await api('/api/portal?action=team');reassignmentRoster=(roster.members||[]).filter(x=>Number(x.id)!==Number(user.id));}catch(_){}}
      let payload = application.payload_json || {};
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload || '{}'); }
        catch (_) { payload = { submittedInformation: payload }; }
      }

      // Customer-facing progress follows explicit, persisted workflow statuses.
      // Legacy statuses are mapped to the closest truthful customer milestone.
      const phaseLabels = [
        ['Submitted', 'Application submitted successfully. Sit back and relax — our team will take care of the next steps.'],
        ['In Progress', 'Our team is reviewing your application and checking the information provided.'],
        ['Processing', 'We are checking documents and completing the required verification.'],
        ['Forwarded to lender', 'Your application has been sent to a suitable lending partner.'],
        ['With bank', 'The lender is reviewing your application. Final decisions and timelines depend on the lender.'],
        ['Decision', 'The lender is completing the sanction decision and any final checks.'],
        ['Disbursed', 'The lender has confirmed that the funds have been disbursed.']
      ];
      const appStatus = String(application.status || 'Submitted').trim().toLowerCase();
      const completedDisbursal = appStatus === 'disbursed';
      const terminalStatus = ['rejected', 'withdrawn', 'closed'].includes(appStatus);
      let activePhase = 0;
      if (['assigned', 'under review', 'in progress'].includes(appStatus)) activePhase = 1;
      if (['documents required', 'awaiting customer', 'verification', 'on hold', 'processing'].includes(appStatus)) activePhase = 2;
      if (['forwarded to lender', 'lender selected'].includes(appStatus)) activePhase = 3;
      if (appStatus === 'with bank') activePhase = 4;
      if (['approved', 'sanctioned', 'sanction pending', 'disbursement pending'].includes(appStatus)) activePhase = 5;
      if (completedDisbursal) activePhase = 6;
      const phaseTracker = `<div class="portal-phase-title"><span class="portal-eyebrow">Your application journey</span><p class="portal-muted">We’ll keep this tracker updated as your application progresses.</p></div>
        <ol class="portal-phase-list ${completedDisbursal ? 'is-complete' : ''}">
          ${phaseLabels.map((phase, index) => {
            const done = completedDisbursal || index < activePhase;
            const current = !completedDisbursal && !terminalStatus && index === activePhase;
            return `<li class="portal-phase-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''} ${terminalStatus && index === activePhase ? 'is-stopped' : ''}">
              <span class="portal-phase-marker" aria-hidden="true">${done ? '✓' : index === 6 ? '₹' : index + 1}</span>
              <div><strong>${esc(phase[0])}</strong><p>${esc(phase[1])}</p>${current ? '<small class="portal-phase-state">Current status</small>' : ''}</div>
            </li>`;
          }).join('')}
        </ol>
        ${completedDisbursal ? '<p class="portal-phase-complete-note">✓ Funds disbursed successfully</p>' : terminalStatus ? `<p class="portal-phase-status-note">Your application status is <strong>${esc(application.status)}</strong>. Please contact support if you need clarification.</p>` : `<p class="portal-phase-status-note">Current status: <strong>${esc(application.status || 'Submitted')}</strong></p>`}`;

      content.innerHTML = `${takeFlash()}
        
        <div class="portal-detail-heading"><div><p class="portal-eyebrow">Application overview</p><h2 class="portal-reference-inline"><strong class="portal-reference-number">${esc(application.reference_number)}</strong>${copyControl(application.reference_number)}</h2><p class="portal-muted">${esc(application.product_name || (application.application_type === 'insurance' ? 'Insurance application' : 'Loan application'))}</p></div><span class="status-pill">${esc(application.status)}</span></div>
        ${role === 'customer' ? `<aside class="portal-phase-tracker">${panel('Application progress', phaseTracker)}</aside>` : ''}
        ${role !== 'customer' ? panel('Lead management details', `<dl class="portal-detail-grid"><div class="portal-detail-field"><dt>Lead source</dt><dd>${esc(application.lead_source||'Unknown')}${application.lead_source_detail?' · '+esc(application.lead_source_detail):''}</dd></div><div class="portal-detail-field"><dt>Stage SLA due</dt><dd>${application.sla_due_at?esc(fmt(application.sla_due_at)):'Not configured'}${application.sla_breached_at?' · <strong class="portal-text-danger">Breached</strong>':''}</dd></div><div class="portal-detail-field"><dt>Lost reason</dt><dd>${esc(application.lost_reason||'—')}</dd></div><div class="portal-detail-field"><dt>Next follow-up</dt><dd>${application.next_followup_at?esc(fmt(application.next_followup_at)):'Not scheduled'}</dd></div></dl>`) : ''}
        ${panel('Applicant information', `<dl class="portal-detail-grid">
          <div class="portal-detail-field"><dt>${role==='employee'?'Lead name':'Applicant name'}</dt><dd>${esc(application.customer_name || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Mobile number</dt><dd>${esc(application.phone || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Email address</dt><dd>${esc(application.email || '—')}</dd></div>
          <div class="portal-detail-field"><dt>Application type</dt><dd>${esc(humanLabel(application.application_type))}</dd></div>
          <div class="portal-detail-field"><dt>Submitted on</dt><dd>${esc(fmt(application.submitted_at))}</dd></div>
          <div class="portal-detail-field"><dt>Last updated</dt><dd>${esc(fmt(application.updated_at))}</dd></div>
        </dl>`)}
        ${panel('Application details', payloadSections(payload))}
        ${['employee', 'admin'].includes(role) && staffCanManageThisApp ? `<aside class="portal-lender-sidepanel">${panel('Lender processing', `
          ${role === 'admin' ? `<form class="portal-form" id="lenderForm">
            <label>Processing lender
              <select class="portal-select" name="lenderId" id="applicationLender"><option value="">Loading lenders…</option></select>
            </label>
            <label>Change note (optional)<textarea class="portal-textarea" name="note" rows="2" maxlength="1000" placeholder="Reason for selecting or changing the lender"></textarea></label>
            <button class="portal-button primary" type="submit">Save lender</button>
            <p class="form-error" id="lenderError" role="alert"></p>
          </form>
          <div class="portal-add-lender-link"><button class="portal-button portal-button-quiet" type="button" id="openLenderManagement">Manage lenders &amp; DSA codes</button></div>`
          : `<div class="portal-lender-status"><span class="portal-lender-status-dot" aria-hidden="true"></span><div><strong>${esc(application.lender_name || 'Not yet forwarded to a lender')}</strong><small>${application.lender_name ? 'Currently assigned lender' : 'The application has not been forwarded yet'}</small></div></div>`}
          <h4>Lender history</h4>
          ${body.history.some(item => item.event_type === 'lender_changed') ? `<ol class="portal-lender-history">${body.history.filter(item => item.event_type === 'lender_changed').map(item => `<li><strong>${esc(item.new_value || 'Not assigned')}</strong><small>${esc(fmt(item.created_at))} · ${esc(item.actor_name || 'Staff')}</small>${item.note ? `<p>${esc(item.note)}</p>` : ''}</li>`).join('')}</ol>` : ''}
        `)}</aside>` : ''}
        ${role === 'admin' ? `
          <form class="portal-form" id="assignForm">
            <h3>Assign application</h3>
            <label>Employee<select class="portal-select" name="employeeId" required><option value="">Loading employees…</option></select></label>
            <label>Assignment note<textarea class="portal-textarea" name="note" rows="2"></textarea></label>
            <button class="portal-button" type="submit">Assign</button>
            <p id="assignError" class="form-error"></p>
          </form>` : ''}
        ${['employee', 'admin'].includes(role) && staffCanManageThisApp ? `
          <form class="portal-form" id="statusForm">
            <label>Update status
              <select class="portal-select" name="status">
                ${['Assigned', 'Under Review', 'In Progress', 'Documents Required', 'Awaiting Customer', 'Verification', 'On Hold', 'Processing', 'Forwarded to Lender', 'With Bank', 'Approved', 'Disbursed', 'Rejected', 'Withdrawn', 'Closed']
                  .filter(status => role === 'admin' || !['Approved', 'Disbursed', 'Rejected', 'Closed'].includes(status))
                  .map(status => `<option ${status === application.status ? 'selected' : ''}>${status}</option>`).join('')}
              </select>
            </label>
            <label>Lost reason (required for Rejected / Withdrawn)<select class="portal-select" name="lostReason"><option value="">Not applicable</option><option>Eligibility</option><option>Customer withdrew</option><option>Incomplete documents</option><option>Duplicate application</option><option>Lender declined</option><option>Unable to contact</option><option>Other</option></select></label>
            <label>Lost reason details<textarea class="portal-textarea" name="lostReasonNote" rows="2" maxlength="1000" placeholder="Optional context for management reporting"></textarea></label>
            <label>Reason / note<textarea class="portal-textarea" name="note" rows="2"></textarea></label>
            <button class="portal-button primary" type="submit">Save status</button>
            <p id="statusError" class="form-error"></p>
          </form>
          <form class="portal-form" id="docRequest">
            <h3>Request a document</h3>
            <label>Document name<input class="portal-input" name="documentName" required></label>
            <label>Instructions<textarea class="portal-textarea" name="instructions" rows="2"></textarea></label>
            <label>Due date<input class="portal-input" name="dueAt" type="date"></label>
            <button class="portal-button" type="submit">Request document</button>
            <p id="docError" class="form-error"></p>
          </form>` : ''}
        ${(() => {
          const docs = body.documents || [];
          const applicationDocs = (body.applicationDocuments || []).map(document => ({ ...document, status: 'Uploaded', request_id: null }));
          const allUploadedDocs = [...docs.filter(document => document.document_id).map(document => ({ ...document, request_id: document.id })), ...applicationDocs];
          const pendingDocs = docs.filter(document => document.status !== 'Accepted');
          const canUploadApplicationDocument = ['customer','employee','admin'].includes(role) && !['Closed', 'Withdrawn'].includes(application.status) && (!fromCustomerSearch || role==='admin' || Number(application.assigned_employee_id)===Number(user.id));
          const canManageDocs = ['employee','admin'].includes(role) ? staffCanManageThisApp : role === 'customer';
          const documentAction = document => `<div class="portal-document-actions"><a class="portal-button portal-button-quiet portal-document-view-btn" href="/api/documents?id=${Number(document.document_id)}&view=1" target="_blank" rel="noopener">View</a>${(canManageDocs && document.status !== 'Accepted' && (role !== 'customer' || canCustomerDeleteDocument(document))) ? `<button class="portal-button portal-button-danger portal-delete-document" type="button" data-delete-document="${Number(document.document_id)}">Remove</button>` : document.status === 'Accepted' ? '<span class="portal-document-protected">Accepted · protected</span>' : ''}</div>`;
          const eligible = [ ['Identity proof','PAN Card'], ['Identity proof','Aadhaar Card'], ['Address proof','Address Proof'], ['Photograph','Passport-size Photograph'], ['Income proof','Salary Slips / Income Proof'], ['Bank statement','Bank Statements'], ['Tax document','ITR / Form 16'], ['Other','Employment / Business Proof'], ['Other','Loan-specific Supporting Document'] ];
          const usedIds = new Set();
          const eligibleRows = eligible.map(([category,name]) => {
            const match = allUploadedDocs.find(document => !usedIds.has(Number(document.document_id)) && [document.document_name, document.category, String(document.original_name || '').replace(/\.[^.]+$/, '')].some(value => String(value || '').trim().toLowerCase() === name.toLowerCase()));
            if (match) usedIds.add(Number(match.document_id));
            return `<div class="portal-eligible-doc-row ${match ? 'is-uploaded' : ''}"><div class="portal-eligible-doc-copy"><strong>${esc(name)}</strong><small>${esc(category)}${match ? ' · Uploaded' : ' · Not uploaded yet'}</small></div>${match ? documentAction(match) : canUploadApplicationDocument ? `<button type="button" class="portal-link portal-document-upload-icon" data-upload-doc="${esc(name)}" data-upload-category="${esc(category)}">Upload</button>` : '<span class="portal-document-pending">Pending</span>'}</div>`;
          }).join('');
          const requestRows = pendingDocs.map(document => `<tr><td><strong>${esc(document.document_name)}</strong>${document.due_at ? `<small class="portal-table-sub">Due ${esc(fmt(document.due_at))}</small>` : ''}</td><td><span class="status-pill">${esc(document.status)}</span></td><td>${esc((document.instructions || 'No additional instructions') + (document.review_note ? ' · Review: ' + document.review_note : ''))}</td><td>${document.document_id ? `<a class="portal-link" href="/api/documents?id=${Number(document.document_id)}&view=1" target="_blank" rel="noopener">View file</a>` : 'Awaiting upload'}</td>${['employee','admin'].includes(role) && staffCanManageThisApp ? `<td><form class="portal-document-review" data-review-document="${Number(document.id)}"><select class="portal-select" name="decision"><option value="Accepted">Accept</option><option value="Rejected">Needs replacement</option></select><input class="portal-input" name="note" placeholder="Review note (optional)" maxlength="1000"><button class="portal-button portal-button-quiet" type="submit">Save review</button></form></td>` : ''}</tr>`).join('');
          const requestHead = ['employee','admin'].includes(role) ? '<th>Review</th>' : '';
          const documentLibrary = `<section class="portal-panel portal-document-library"><div class="portal-panel-head"><div><h2>Document library</h2><p class="portal-muted">Documents attached to this application.</p></div><div class="portal-document-library-actions"><span class="portal-doc-count">${allUploadedDocs.length} uploaded</span>${canUploadApplicationDocument ? '<button class="portal-button primary" type="button" id="openApplicationDocumentModal">＋ Add document</button>' : ''}</div></div><div class="portal-eligible-doc-list">${eligibleRows}</div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Additional document</th><th>File name</th><th>Review status</th><th>Uploaded</th><th>Action</th></tr></thead><tbody>${allUploadedDocs.filter(document => !usedIds.has(Number(document.document_id)) && String(document.category || '').toLowerCase() !== 'disbursal').map(document => `<tr><td><strong>${esc(document.document_name || document.category || 'Additional document')}</strong></td><td>${esc(document.original_name || 'Uploaded file')}</td><td><span class="status-pill">${esc(document.status || 'Uploaded')}</span></td><td>${esc(fmt(document.uploaded_at))}</td><td>${documentAction(document)}</td></tr>`).join('') || '<tr><td colspan="5" class="portal-empty">No additional documents uploaded.</td></tr>'}</tbody></table></div></section>`;
          const uploadModal = canUploadApplicationDocument ? `<div class="portal-modal-backdrop" id="applicationDocumentModal" hidden><section class="portal-modal" role="dialog" aria-modal="true" aria-labelledby="applicationDocumentModalTitle"><div class="portal-modal-heading"><div><p class="portal-eyebrow">Application documents</p><h2 id="applicationDocumentModalTitle">Add a document</h2><p class="portal-muted">Choose a document and attach it to this application.</p></div><button class="portal-modal-close" type="button" id="closeApplicationDocumentModal" aria-label="Close document form">×</button></div><form class="portal-form" id="applicationDocumentUpload" enctype="multipart/form-data"><input type="hidden" name="applicationId" value="${application.id}"><label>Document category<select class="portal-select" name="category" required><option value="">Choose category</option><option>Identity proof</option><option>Address proof</option><option>Income proof</option><option>Bank statement</option><option>Photograph</option><option>Tax document</option><option>Other</option><option>Disbursal</option></select></label><label>Document name<input class="portal-input" name="documentName" maxlength="150" placeholder="e.g. Latest salary slip" required></label><label class="portal-file-picker">Choose file<input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required></label><small class="portal-upload-hint">PDF, JPG or PNG · Maximum 8 MB</small><p class="form-error" id="applicationDocumentError" role="alert"></p><div class="portal-modal-actions"><button class="portal-button" type="button" id="cancelApplicationDocument">Cancel</button><button class="portal-button primary" type="submit">Upload document</button></div></form></section></div>` : '';
          const othersPanel = canUploadApplicationDocument ? `<section class="portal-panel"><div class="portal-panel-head"><div><h2>Other documents</h2><p class="portal-muted">Upload multiple supporting files that do not fit the document types above.</p></div></div><form id="otherApplicationDocuments" class="portal-form"><input type="hidden" name="applicationId" value="${application.id}"><label class="portal-file-picker">Choose files<input type="file" name="otherDocuments" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" multiple required></label><small class="portal-upload-hint">You can select multiple PDF, JPG or PNG files. Maximum 8 MB per file.</small><p class="form-error" id="otherDocumentsError" role="alert"></p><button class="portal-button primary" type="submit">Upload selected files</button></form></section>` : '';
          const disbursalPanel = `<section class="portal-panel"><div class="portal-panel-head"><div><h2>Disbursal documents</h2><p class="portal-muted">Sanction letters, disbursal confirmations and related records will appear here.</p></div>${canUploadApplicationDocument && role !== 'customer' ? '<button class="portal-button" type="button" id="openDisbursalUpload">＋ Add document</button>' : ''}</div><div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Document</th><th>File name</th><th>Uploaded</th><th>Action</th></tr></thead><tbody>${allUploadedDocs.filter(document => String(document.category || '').toLowerCase() === 'disbursal').map(document => `<tr><td>${esc(document.document_name || 'Disbursal document')}</td><td>${esc(document.original_name || '—')}</td><td>${esc(fmt(document.uploaded_at))}</td><td>${documentAction(document)}</td></tr>`).join('') || '<tr><td colspan="4" class="portal-empty">No disbursal documents have been added yet.</td></tr>'}</tbody></table></div></section>`;
          const requestedPanel = role === 'customer'
            ? panel('Requested documents', `<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Requested document</th><th>Status</th><th>Instructions</th><th>File</th></tr></thead><tbody>${requestRows || '<tr><td colspan="4" class="portal-empty">There are no outstanding document requests for this application.</td></tr>'}</tbody></table></div>`)
            : (['employee','admin'].includes(role) && pendingDocs.length ? panel('Review requested documents', `<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Requested document</th><th>Status</th><th>Instructions</th><th>File</th>${requestHead}</tr></thead><tbody>${requestRows}</tbody></table></div>`) : '');
          return `${documentLibrary}${uploadModal}${othersPanel}${disbursalPanel}${requestedPanel}`;
        })()}
        ${role === 'customer' ? panel('Need help?', `<p class="portal-section-description">Have a question about this application? Send us a message and we’ll reply in Support.</p><form class="portal-form" id="applicationSupportRequest"><input type="hidden" name="applicationId" value="${application.id}"><div class="portal-form-grid"><label>Subject<input class="portal-input" name="subject" maxlength="180" placeholder="e.g. Update on my application" required></label><label>Category<select class="portal-select" name="category"><option>Application status</option><option>Documents &amp; Verification</option><option>Eligibility &amp; Loan Details</option><option>EMI &amp; Repayment</option><option>Disbursement</option><option>Insurance &amp; Claims</option><option>Technical Support</option><option>Complaint &amp; Feedback</option><option>General Enquiry</option></select></label></div><label>Your message<textarea class="portal-textarea" name="message" rows="3" maxlength="10000" placeholder="Tell us how we can help…" required></textarea></label><p class="form-error" id="applicationSupportError" role="alert"></p><button class="portal-button primary" type="submit">Send request</button></form>`) : ''}
        ${panel(role === 'customer' ? 'Open requests' : 'Requests', `<div class="portal-table-wrap"><table class="portal-table"><thead><tr><th>Request reference</th><th>Subject</th><th>Status</th><th>Priority</th><th>Last updated</th><th>Action</th></tr></thead><tbody>${(body.openRequests || []).map(request => `<tr><td><strong class="portal-reference-number">${esc(request.reference_number || '—')}</strong></td><td>${esc(request.subject)}</td><td><span class="status-pill">${esc(request.status)}</span></td><td>${esc(request.priority)}</td><td>${esc(fmt(request.updated_at))}</td><td><button class="portal-button portal-button-quiet" type="button" data-application-query="${request.id}">View request</button></td></tr>`).join('') || '<tr><td colspan="6" class="portal-empty">There are no requests linked to this application.</td></tr>'}</tbody></table></div>`)}
        ${role !== 'customer' && staffCanManageThisApp ? `<section class="portal-panel portal-activity-panel"><div class="portal-panel-head"><div><h2>Assignment history</h2><p class="portal-muted">Previous and current application owners, including offboarding transfers.</p></div></div>${(body.assignmentHistory||[]).length?`<ol class="portal-activity-timeline">${body.assignmentHistory.map(item=>`<li><span class="portal-activity-dot"></span><div><strong>${esc(item.previous_employee_name||'Unassigned')} → ${esc(item.new_employee_name||'Unassigned')}</strong><small>${esc(fmt(item.created_at))} · ${esc(item.changed_by_type==='system'?'System':item.changed_by_type)}</small><p>${esc(item.reason||'Assignment updated')}</p></div></li>`).join('')}</ol>`:'<p class="portal-muted">No reassignment history recorded yet.</p>'}${reassignmentRoster.length?`<form class="portal-form" id="manualReassignForm"><div class="portal-form-grid"><label>Reassign to<select class="portal-select" name="employeeId" required><option value="">Choose an active team member</option>${reassignmentRoster.map(person=>`<option value="${Number(person.id)}">${esc(person.full_name)} · ${esc(person.designation||person.job_title||person.role||'Employee')}</option>`).join('')}</select></label><label>Reason (optional)<input class="portal-input" name="note" maxlength="500" placeholder="e.g. Workload balancing"></label></div><button class="portal-button primary" type="submit">Reassign application</button><p class="form-error" id="manualReassignError" role="alert"></p></form>`:''}</section>` : ''}
        ${role !== 'customer' && body.history.filter(item => item.event_type !== 'lender_changed').length ? `<section class="portal-panel portal-activity-panel"><div class="portal-panel-head"><h2>Application history</h2><span class="portal-muted">Latest updates</span></div><ol class="portal-activity-timeline">${body.history.filter(item => item.event_type !== 'lender_changed').map(item => `<li><span class="portal-activity-dot" aria-hidden="true"></span><div><strong>${esc(humanLabel(item.event_type))}</strong><small>${esc(fmt(item.created_at))}</small>${item.new_value ? `<p>${esc(item.new_value)}</p>` : ''}${item.note ? `<p>${esc(item.note)}</p>` : ''}</div></li>`).join('')}</ol></section>` : ''}
        ${role !== 'customer' ? `<div class="portal-detail-footer-actions"><button class="portal-button portal-detail-back" id="backApps" type="button"><span aria-hidden="true">←</span> Back to ${fromCustomerSearch ? 'search results' : 'leads'}</button></div>` : ''}`;

      const manualReassignForm=$('#manualReassignForm',content);if(manualReassignForm)manualReassignForm.onsubmit=async event=>{event.preventDefault();const error=$('#manualReassignError',content);error.textContent='';try{await api('/api/portal',{method:'POST',body:JSON.stringify({action:'reassign-application',id:Number(id),...formData(manualReassignForm)})});flash='Application reassigned and assignment history updated.';applicationDetail(id,staffSearch,true,returnViewOverride);}catch(e){error.textContent=e.message;}};
      const backApps = $('#backApps');
      if (backApps) backApps.onclick = () => { const target = fromCustomerSearch ? 'search-applications' : fromOverview ? 'overview' : 'applications'; if (role !== 'customer') { pendingLeadSearchTerm = leadSearchTerm; requestedAppFilter = leadMetricFilter; try { history.replaceState({ portalView: target, portalLeadFilter: leadMetricFilter, portalDashboardFilter: dashboardLeadState.filter, portalDashboardSearch: dashboardLeadState.search, portalDashboardPage: dashboardLeadState.page }, '', '#' + target); } catch (_) {} navigate(target, { fromHistory: true }); } else navigate(target); };
      $$('[data-application-query]', content).forEach(button => {
        button.onclick = () => queryDetail(Number(button.dataset.applicationQuery));
      });

      const appDocumentModal = $('#applicationDocumentModal');
      const openDocumentModal = $('#openApplicationDocumentModal');
      const closeDocumentModal = () => {
        if (!appDocumentModal) return;
        appDocumentModal.hidden = true;
        document.body.classList.remove('portal-modal-open');
      };
      const showDocumentModal = (name = '', category = 'Other') => {
        if (!appDocumentModal) return;
        const form = $('#applicationDocumentUpload');
        form.elements.documentName.value = name;
        form.elements.category.value = category;
        appDocumentModal.hidden = false;
        document.body.classList.add('portal-modal-open');
        form.elements.document.focus();
      };
      if (openDocumentModal && appDocumentModal) openDocumentModal.onclick = () => showDocumentModal();
      $('#openDisbursalUpload')?.addEventListener('click', () => showDocumentModal('Disbursal document', 'Disbursal'));
      $$('[data-upload-doc]', content).forEach(button=>button.onclick=()=>showDocumentModal(button.dataset.uploadDoc||'',button.dataset.uploadCategory||'Other'));
      ['closeApplicationDocumentModal', 'cancelApplicationDocument'].forEach(id => {
        const button = $('#' + id);
        if (button) button.onclick = closeDocumentModal;
      });
      if (appDocumentModal) {
        appDocumentModal.addEventListener('click', event => { if (event.target === appDocumentModal) closeDocumentModal(); });
        appDocumentModal.addEventListener('keydown', event => { if (event.key === 'Escape') closeDocumentModal(); });
      }
      const appUploadForm = $('#applicationDocumentUpload');
      if (appUploadForm) appUploadForm.onsubmit = async event => {
        event.preventDefault();
        const errorNode = $('#applicationDocumentError'); errorNode.textContent = '';
        const file = appUploadForm.querySelector('[name="document"]').files[0];
        if (!file) { errorNode.textContent = 'Choose a document to upload.'; return; }
        if (file.size > 8 * 1024 * 1024) { errorNode.textContent = 'Files must be 8 MB or smaller.'; return; }
        const submit = appUploadForm.querySelector('button[type="submit"]'); submit.disabled = true;
        try {
          const response = await fetch('/api/documents', { method: 'POST', body: new FormData(appUploadForm), credentials: 'same-origin' });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.ok) throw new Error(result.error || 'Upload failed.');
          flash = 'Your document was uploaded to this application.'; closeDocumentModal(); applicationDetail(id);
        } catch (error) { errorNode.textContent = error.message; submit.disabled = false; }
      };

      const otherDocsForm = $('#otherApplicationDocuments');
      if (otherDocsForm) otherDocsForm.onsubmit = async event => {
        event.preventDefault();
        const errorNode = $('#otherDocumentsError'); errorNode.textContent = '';
        const files = Array.from(otherDocsForm.elements.otherDocuments.files || []);
        if (!files.length) { errorNode.textContent = 'Choose at least one file.'; return; }
        if (files.some(file => file.size > 8 * 1024 * 1024)) { errorNode.textContent = 'Each file must be 8 MB or smaller.'; return; }
        const submit = otherDocsForm.querySelector('[type="submit"]'); submit.disabled = true; submit.textContent = 'Uploading…';
        let uploadedCount = 0;
        try {
          for (const file of files) {
            const data = new FormData(); data.append('applicationId', String(id)); data.append('category', 'Other'); data.append('documentName', file.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Supporting document'); data.append('document', file);
            const response = await fetch('/api/documents', { method: 'POST', body: data, credentials: 'same-origin' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.ok) throw new Error(result.error || `Could not upload ${file.name}.`);
            uploadedCount++;
          }
          flash = `${uploadedCount} supporting document${uploadedCount === 1 ? '' : 's'} uploaded.`; applicationDetail(id);
        } catch (error) {
          if (uploadedCount) { flash = `${uploadedCount} file${uploadedCount === 1 ? '' : 's'} uploaded. The remaining upload stopped: ${error.message}`; applicationDetail(id); }
          else { errorNode.textContent = error.message; submit.disabled = false; submit.textContent = 'Upload selected files'; }
        }
      };

      $$('[data-review-document]', content).forEach(form => form.onsubmit = async event => {
        event.preventDefault();
        const data = formData(form);
        try {
          await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'review-document', requestId: Number(form.dataset.reviewDocument), ...data }) });
          flash = 'Document review saved.'; applicationDetail(id);
        } catch (error) { alert(error.message); }
      });

      const appSupportForm = $('#applicationSupportRequest');
      if (appSupportForm) appSupportForm.onsubmit = async event => {
        event.preventDefault();
        const errorNode = $('#applicationSupportError'); errorNode.textContent = '';
        const submit = appSupportForm.querySelector('button[type="submit"]'); submit.disabled = true;
        try {
          const result = await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'create-query', ...formData(appSupportForm) }) });
          flash = `Support request ${result.referenceNumber} was created successfully.`; applicationDetail(id);
        } catch (error) { errorNode.textContent = error.message; submit.disabled = false; }
      };

      if ($('#lenderForm')) {
        try {
          const lenderData = await api('/api/portal?action=lenders');
          $('#applicationLender').innerHTML = '<option value="">Not assigned</option>' + lenderData.lenders.map(lender =>
            `<option value="${lender.id}" ${Number(lender.id) === Number(application.lender_id) ? 'selected' : ''}>${esc(lender.name)}</option>`).join('');
          $('#openLenderManagement')?.addEventListener('click', () => navigate('lenders'));
          $('#lenderForm').onsubmit = async event => {
            event.preventDefault();
            const errorNode = $('#lenderError'); errorNode.textContent = '';
            try {
              await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'set-lender', id, ...formData(event.currentTarget) }) });
              flash = 'Lender assignment updated.';
              applicationDetail(id);
            } catch (error) { errorNode.textContent = error.message; }
          };
        } catch (error) { $('#lenderError').textContent = error.message; }
      }

      if ($('#assignForm')) {
        try {
          const employees = await api('/api/portal?action=employees');
          $('#assignForm select').innerHTML = '<option value="">Select employee</option>' + employees.employees
            .filter(employee => employee.is_active)
            .map(employee => `<option value="${employee.id}" ${Number(employee.id) === Number(application.assigned_employee_id) ? 'selected' : ''}>${esc(employee.full_name)} (${esc(employee.email)})</option>`)
            .join('');
        } catch (error) {
          $('#assignError').textContent = error.message;
        }
        $('#assignForm').onsubmit = async event => {
          event.preventDefault();
          try {
            await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'assign', id, ...formData(event.currentTarget) }) });
            applicationDetail(id);
          } catch (error) {
            $('#assignError').textContent = error.message;
          }
        };
      }

      if ($('#statusForm')) {
        $('#statusForm').onsubmit = async event => {
          event.preventDefault();
          try {
            const values=formData(event.currentTarget);if(['Rejected','Withdrawn'].includes(values.status)&&!values.lostReason){$('#statusError').textContent='Choose a lost reason before rejecting or withdrawing this lead.';return;}await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'update-status', id, ...values }) });
            applicationDetail(id);
          } catch (error) {
            $('#statusError').textContent = error.message;
          }
        };
      }

      if ($('#docRequest')) {
        $('#docRequest').onsubmit = async event => {
          event.preventDefault();
          try {
            await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'request-document', id, ...formData(event.currentTarget) }) });
            applicationDetail(id);
          } catch (error) {
            $('#docError').textContent = error.message;
          }
        };
      }

      $$('.reviewDocForm', content).forEach(form => {
        form.onsubmit = async event => {
          event.preventDefault();
          try {
            await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'review-document', ...formData(form) }) });
            applicationDetail(id);
          } catch (error) {
            alert(error.message);
          }
        };
      });

      $$('.uploadForm', content).forEach(form => {
        form.onsubmit = async event => {
          event.preventDefault();
          try {
            const response = await fetch('/api/documents', { method: 'POST', body: new FormData(form), credentials: 'same-origin' });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.ok) throw new Error(result.error || 'Upload failed.');
            flash = 'Your document was uploaded successfully.';
            applicationDetail(id);
          } catch (error) {
            const message = $('.upload-error', form);
            if (message) message.textContent = error.message;
            else alert(error.message);
          }
        };
      });
      $$('[data-delete-document]', content).forEach(button => button.onclick = async () => {
        if (!(await showPortalActionDialog({ title: 'Delete document', message: 'Delete this uploaded document? If your advisor requested it, you can upload a replacement.', confirmLabel: 'Delete', tone: 'danger' }))?.confirmed) return;
        button.disabled = true;
        try { await api('/api/documents?id=' + encodeURIComponent(button.dataset.deleteDocument), { method: 'DELETE' }); flash = 'Document deleted. You can upload a replacement if needed.'; applicationDetail(id); }
        catch (error) { alert(error.message); button.disabled = false; }
      });
    } catch (error) {
      content.innerHTML = panel('Unable to open application', `<p class="form-error">${esc(error.message)}</p>`);
    }
  }

  /* ---------- Query detail ---------- */
  async function queryDetail(id, returnView=currentView) {
    const content = $('#portalContent');
    const heading = root.querySelector('.portal-top h1');
    if (heading) heading.textContent = 'Request details';
    document.title = `Request details | ${ROLE_LABEL[role] || 'Secure'} portal | Sobhakrita Fintech`;
    try {
      const body = await api('/api/portal?action=query-messages&id=' + id);
      const query = body.query || {};
      const summaryFields = [
        ['Reference', query.reference_number],
        ['Status', query.status],
        ['Category', query.category],
        ['Priority', query.priority],
        ['Submitted', query.created_at ? fmt(query.created_at) : ''],
        ['Last updated', query.updated_at ? fmt(query.updated_at) : '']
      ].filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '');
      content.innerHTML = `
        <div class="portal-request-layout">
          <main class="portal-request-main">
            <section class="portal-panel portal-request-conversation">
              <div class="portal-request-heading">
                <div><p class="portal-eyebrow">Support request</p><h2>Request conversation</h2><p class="portal-muted">${esc(query.reference_number || '')}</p></div>
                <span class="status-pill">${esc(query.status || 'Open')}</span>
              </div>
        ${(role === 'admin'||['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation)) ? `
          <form class="portal-form" id="assignQuery">
            <label>Assign to employee<select class="portal-select" name="employeeId" required><option>Loading employees…</option></select></label>
            <button class="portal-button" type="submit">Assign request</button>
            <p id="assignQueryError" class="form-error"></p>
          </form>` : ''}
        ${['employee', 'admin'].includes(role) ? `
          <form class="portal-toolbar" id="queryStatusForm">
            <label>Request status
              <select class="portal-select" name="status">
                ${['Open', 'In Progress', 'Waiting for Customer', 'Closed'].map(status => `<option ${status === body.query.status ? 'selected' : ''}>${status}</option>`).join('')}
              </select>
            </label>
            <button class="portal-button" type="submit">Update status</button>
          </form>` : ''}
        <h3>${esc(query.subject || 'Support request')}</h3>
        <div class="portal-thread" aria-label="Request message history">
          ${(body.messages || []).map(message => `<article class="portal-thread-item"><div class="portal-thread-meta"><strong>${esc(message.sender_name || message.sender_type)}</strong><small>${esc(fmt(message.created_at))}</small></div><p>${esc(message.message_text)}</p></article>`).join('') || '<p class="portal-empty">No messages have been added to this request yet.</p>'}
        </div>
        <form class="portal-form" id="replyForm">
          <label>Message<textarea class="portal-textarea" name="message" required rows="3" placeholder="Write your message…"></textarea></label>
          <button class="portal-button primary" type="submit">Send message</button>
          <p id="replyError" class="form-error"></p>
        </form>
            </section>
          </main>
          <aside class="portal-request-aside" aria-label="Request summary">
            <section class="portal-panel portal-request-summary">
              <h2>Request summary</h2>
              <p class="portal-muted">Key details about this support request.</p>
              <dl class="portal-summary-grid">${summaryFields.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
              ${query.application_reference ? `<p class="portal-request-linked">Linked to application <a class="portal-reference-link" href="#applications" data-view="applications">${esc(query.application_reference)}</a></p>` : '<p class="portal-request-linked">This request is not linked to an application.</p>'}
            </section>
          </aside>
        </div>
        ${role !== 'customer' ? `<div class="portal-detail-footer-actions"><button class="portal-button portal-detail-back" id="backQueries" type="button">← Back to ${returnView==='request-analytics'?'Request Analytics':'enquiries'}</button></div>` : ''}`;


      const backQueries = $('#backQueries', content);
      if (backQueries) backQueries.onclick = () => navigate(returnView==='request-analytics'?'request-analytics':'queries');

      if ($('#assignQuery')) {
        try {
          const employees = await api('/api/portal?action=org-directory');
          $('#assignQuery select').innerHTML = '<option value="">Select frontline employee</option>' + employees.employees
            .filter(employee => employee.is_active && employee.role !== 'admin' && !['HR','Branch Manager','Regional Manager','Managing Director'].includes(String(employee.designation||'')))
            .map(employee => `<option value="${employee.id}" ${Number(employee.id) === Number(body.query.assigned_employee_id) ? 'selected' : ''}>${esc(employee.full_name)}</option>`)
            .join('');
        } catch (error) {
          $('#assignQueryError').textContent = error.message;
        }
        $('#assignQuery').onsubmit = async event => {
          event.preventDefault();
          try {
            await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'assign-query', id, ...formData(event.currentTarget) }) });
            queryDetail(id);
          } catch (error) {
            $('#assignQueryError').textContent = error.message;
          }
        };
      }

      if ($('#queryStatusForm')) {
        $('#queryStatusForm').onsubmit = async event => {
          event.preventDefault();
          try {
            await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'update-query-status', id, ...formData(event.currentTarget) }) });
            queryDetail(id);
          } catch (error) {
            alert(error.message);
          }
        };
      }

      $('#replyForm').onsubmit = async event => {
        event.preventDefault();
        try {
          await api('/api/portal', { method: 'POST', body: JSON.stringify({ action: 'reply-query', id, ...formData(event.currentTarget) }) });
          queryDetail(id);
        } catch (error) {
          $('#replyError').textContent = error.message;
        }
      };
    } catch (error) {
      content.innerHTML = panel('Unable to open request', `<p class="form-error">${esc(error.message)}</p>`);
    }
  }

  /* ---------- Customer session safety ---------- */
  function initCustomerSessionGuards() {
    const IDLE_LIMIT = 15 * 60 * 1000;
    const WARNING_LIMIT = 60;
    let idleTimer = 0, countdownTimer = 0, remaining = WARNING_LIMIT, modalOpen = false, modalTimed = false, lastActivityBroadcast = 0, lastActivityAt = Date.now();
    const modal = document.createElement('div');
    modal.className = 'portal-confirm-backdrop';
    modal.hidden = true;
    modal.innerHTML = `<section class="portal-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="portalConfirmTitle" aria-describedby="portalConfirmMessage"><span class="portal-confirm-icon" aria-hidden="true">!</span><h2 id="portalConfirmTitle"></h2><p id="portalConfirmMessage"></p><p class="portal-session-countdown" id="portalSessionCountdown" aria-live="polite" hidden></p><div class="portal-confirm-actions"><button type="button" class="portal-button" id="portalConfirmCancel">Stay signed in</button><button type="button" class="portal-button primary" id="portalConfirmYes">Sign out</button></div></section>`;
    document.body.appendChild(modal);
    const title = $('#portalConfirmTitle', modal), message = $('#portalConfirmMessage', modal);
    const cancel = $('#portalConfirmCancel', modal), confirm = $('#portalConfirmYes', modal);
    const countdown = $('#portalSessionCountdown', modal);
    let confirmAction = null, cancelAction = null;
    const closeModal = () => { modal.hidden = true; modalOpen = false; modalTimed = false; if (countdownTimer) clearInterval(countdownTimer); countdownTimer = 0; };
    const openModal = (heading, copy, yesLabel, noLabel, yesAction, noAction, timed = false) => {
      clearTimeout(idleTimer);
      title.textContent = heading; message.textContent = copy;
      confirm.textContent = yesLabel; cancel.textContent = noLabel;
      confirmAction = yesAction; cancelAction = noAction;
      countdown.hidden = !timed; modal.hidden = false; modalOpen = true; modalTimed = timed;
      window.setTimeout(() => (timed ? confirm : cancel).focus(), 0);
    };
    const logout = async () => {
      closeModal();
      try { await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) }); }
      catch (_) { /* Clear the local navigation path even if the network is unavailable. */ }
      location.replace('/');
    };
    confirm.addEventListener('click', () => { const action = confirmAction; closeModal(); if (action) action(); });
    cancel.addEventListener('click', () => { const action = cancelAction; closeModal(); if (action) action(); });
    function armIdleTimer(broadcast = true) {
      if (modalOpen) return;
      if (broadcast) {
        lastActivityAt = Date.now();
        if (Date.now() - lastActivityBroadcast > 5000) {
          lastActivityBroadcast = lastActivityAt;
          try { localStorage.setItem('sfsPortalLastActivity', String(lastActivityBroadcast)); } catch (_) { /* storage may be unavailable */ }
        }
      }
      clearTimeout(idleTimer);
      const remainingIdle = Math.max(0, IDLE_LIMIT - (Date.now() - lastActivityAt));
      idleTimer = window.setTimeout(() => {
        remaining = WARNING_LIMIT;
        openModal('Are you still there?', 'For your security, we will sign you out in 60 seconds because there has been no activity. Select Continue session to stay signed in.', 'Continue session', 'Sign out now', () => armIdleTimer(), () => logout(), true);
        countdown.textContent = `You will be signed out in ${remaining} seconds.`;
        countdownTimer = window.setInterval(() => {
          remaining -= 1;
          countdown.textContent = `You will be signed out in ${remaining} seconds.`;
          if (remaining <= 0) logout();
        }, 1000);
      }, remainingIdle);
    }
    ['pointerdown', 'pointermove', 'mousemove', 'keydown', 'touchstart', 'scroll', 'input'].forEach(type => document.addEventListener(type, armIdleTimer, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !modalOpen) armIdleTimer(false); });
    window.addEventListener('storage', event => {
      if (event.key === 'sfsPortalLastActivity' && Number(event.newValue) > lastActivityAt) {
        lastActivityBroadcast = Number(event.newValue);
        lastActivityAt = Number(event.newValue);
        if (modalOpen && modalTimed) closeModal();
        if (!modalOpen) armIdleTimer(false);
      }
    });
    armIdleTimer(false);

    // Keep browser Back inside the authenticated portal until the customer confirms sign-out.
    try { history.pushState({ portalSessionGuard: true }, '', location.href); } catch (_) { /* unsupported history mode */ }
    window.addEventListener('popstate', () => {
      try { history.pushState({ portalSessionGuard: true }, '', location.href); } catch (_) { /* ignore */ }
      if (modalOpen) return;
      openModal('Leave your customer portal?', 'Would you like to sign out and return to the Sobhakrita home page? Choose Stay in portal to keep your session active.', 'Yes, sign out', 'Cancel', () => logout(), () => armIdleTimer(), false);
    });
    window.addEventListener('pageshow', event => { if (event.persisted) armIdleTimer(); });
  }

  // A page restored from the back/forward cache must revalidate its session before remaining usable.
  window.addEventListener('pageshow', event => {
    if (!event.persisted || !root) return;
    api('/api/me').then(body => {
      if (!body.user || body.user.role !== role) throw new Error('Session is no longer valid.');
    }).catch(() => {
      root.replaceChildren();
      location.replace(role === 'customer' ? '/' : '/login.html');
    });
  });

  /* ---------- Bootstrap ---------- */
  (async () => {
    try {
      const body = await api('/api/me');
      user = body.user;
      if (user.role !== role) {
        location.href = { customer: '/portal/customer.html', employee: '/portal/employee.html', admin: '/portal/admin.html' }[user.role];
        return;
      }

      if (user.must_change_password) {
        const host = $('#portalRoot');
        host.innerHTML = `
          <main class="auth-card">
            <p class="eyebrow">Security required</p>
            <h1>Change your temporary password</h1>
            <p>Your account needs a new password before you can use the portal.</p>
            <form id="forcePassword">
              <label>Current password<input name="currentPassword" type="password" required autocomplete="current-password"></label>
              <label class="portal-password-strength-field">New password (12+ characters)<input name="newPassword" type="password" minlength="12" required autocomplete="new-password"><span class="portal-password-meter" id="forcePasswordStrengthMeter" aria-label="Password strength"><i></i><i></i><i></i><i></i></span><small id="forcePasswordStrengthLabel" class="portal-password-strength-label" aria-live="polite">Enter a password · 12 characters minimum</small></label>
              <label>Confirm new password<input name="confirmPassword" type="password" minlength="12" required autocomplete="new-password"></label>
              <button class="portal-button primary" type="submit">Update password</button>
              <p id="forcePasswordError" class="form-error" role="alert"></p>
            </form>
            <div class="auth-actions">
              <button class="portal-button" id="forceLogout" type="button">Sign out</button>
            </div>
          </main>
        `;
        const forcePasswordInput=$('#forcePassword [name="newPassword"]'),forceMeter=$('#forcePasswordStrengthMeter'),forceStrengthLabel=$('#forcePasswordStrengthLabel');forcePasswordInput.addEventListener('input',()=>{const value=forcePasswordInput.value;let score=0;if(value.length>=12)score++;if(/[a-z]/.test(value)&&/[A-Z]/.test(value))score++;if(/\d/.test(value))score++;if(/[^A-Za-z0-9]/.test(value))score++;const level=value.length<12?0:score<=2?1:score===3?2:3;forceMeter.dataset.level=String(level);forceStrengthLabel.textContent=!value?'Enter a password · 12 characters minimum':value.length<12?`${12-value.length} more character(s) required`:['','Weak','Normal','Strong'][level];});
        $('#forcePassword').onsubmit = async event => {
          event.preventDefault();
          $('#forcePasswordError').textContent = '';
          const fields = formData(event.currentTarget);
          if (fields.newPassword.length < 12) {
            $('#forcePasswordError').textContent = 'Use a password with at least 12 characters.';
            return;
          }
          if (fields.newPassword === fields.currentPassword) {
            $('#forcePasswordError').textContent = 'Your new password must be different from your current password.';
            return;
          }
          if (fields.newPassword !== fields.confirmPassword) {
            $('#forcePasswordError').textContent = 'The new passwords do not match.';
            return;
          }
          try {
            await api('/api/auth', {
              method: 'POST',
              body: JSON.stringify({ action: 'change-password', currentPassword: fields.currentPassword, newPassword: fields.newPassword })
            });
            location.reload();
          } catch (error) {
            $('#forcePasswordError').textContent = error.message;
          }
        };
        $('#forceLogout').onclick = async () => {
          try {
            await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
          } finally {
            location.href = role === 'customer' ? '/' : '/login.html';
          }
        };
        return;
      }

      shell(role === 'customer' ? 'Home' : 'Dashboard', '');
      // Ensure every employee workspace page has the same green title panel.
      // Pages that already provide a dedicated hero keep their own header.
      if (role === 'employee') {
        const employeePageSubtitles = {
          overview: 'Your workspace, updates and priorities in one place.',
          applications: 'Review and manage the leads and applications assigned to you.',
          documents: 'Access documents associated with your account and applications.',
          'pending-actions': 'Review requested documents and actions that need your attention.',
          profile: 'View and maintain your personal and contact information.',
          'personal-information': 'View and maintain your personal and contact information.',
          employment: 'Review your employment information and HR-managed records.',
          'exit-formalities': 'Track resignation requests, manager decisions and offboarding steps.',
          kyc: 'Manage your saved KYC reference details securely.',
          'change-password': 'Keep your account secure by updating your password.',
          queries: 'Track support requests, follow conversations and raise a new request.',
          support: 'Track support requests, follow conversations and raise a new request.',
          'new-query': 'Send a request to the team and follow its progress.',
          team: 'Explore your reporting structure, departments and colleagues.',
          leave: 'Review leave balances, holidays and your time-off requests.',
          'employee-documents': 'Manage employee document requests, uploads and issued letters.',
          'my-documents': 'View your personal employment documents and request letters from HR.',
          payout: 'Review salary information, payout history and available payslips.',
          'bank-details': 'View your saved bank details and edit them when needed.'
        };
        const employeePageLabels = {
          'personal-information': 'Personal Information',
          'pending-actions': 'Pending Actions',
          'exit-formalities': 'Exit Formalities',
          'new-query': 'New Support Request',
          queries: 'Support Requests',
          support: 'Support Requests',
          'employee-documents': 'People Documents & Letters',
          'my-documents': 'My Documents',
          'bank-details': 'Bank Details'
        };
        const employeeContent = $('#portalContent');
        if (employeeContent && !employeeContent.dataset.greenHeaderObserver) {
          employeeContent.dataset.greenHeaderObserver = '1';
          const ensureEmployeePageHero = () => {
            if (role !== 'employee' || !employeeContent.isConnected) return;
            if (employeeContent.textContent.trim() === 'Loading…') return;
            if (employeeContent.querySelector('.portal-hr-welcome, .portal-org-hero, .portal-partner-welcome, .portal-home-hero, .portal-employee-page-hero')) return;
            const label = employeePageLabels[currentView] || VIEW_LABELS[currentView] || 'Employee Workspace';
            const subtitle = employeePageSubtitles[currentView] || 'Your employee workspace information and actions.';
            const hero = document.createElement('section');
            hero.className = 'portal-employee-page-hero';
            hero.setAttribute('aria-labelledby', 'portalEmployeePageHeading');
            hero.innerHTML = `<div class="portal-employee-page-hero-copy"><span class="portal-eyebrow">EMPLOYEE WORKSPACE</span><h2 id="portalEmployeePageHeading"></h2><p></p></div><span class="portal-employee-page-hero-mark" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M32 5 53 13v16c0 14-9 23-21 30C20 52 11 43 11 29V13L32 5Z" stroke="currentColor" stroke-width="2.5"/><path d="m22 32 7 7 14-16" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
            hero.querySelector('h2').textContent = label;
            hero.querySelector('p').textContent = subtitle;
            employeeContent.prepend(hero);
          };
          const employeeHeaderObserver = new MutationObserver(() => {
            if (employeeContent.querySelector(':scope > *:not(.portal-muted)')) ensureEmployeePageHero();
          });
          employeeHeaderObserver.observe(employeeContent, { childList: true, subtree: false });
          // Also run after each navigation once the renderer has replaced its loading state.
          queueMicrotask(ensureEmployeePageHero);
        }
      }
      if (role === 'customer') initCustomerSessionGuards();
      const routeViews = role === 'customer'
        ? ['overview', 'applications', 'documents', 'profile', 'support', 'new-application', 'new-query']
        : role !== 'customer' && isHrUser()
          ? ['overview','profile','employment','my-documents','personal-information','kyc','change-password','organization-management','employee-create','employee-onboarding','team','careers-management','career-vacancies','career-candidates','career-job-create','career-job-postings','career-applicant-history','career-candidate-directory','my-time','leave','leave-policy','holidays','promotions','employee-documents','exit-formalities','self-exit']
          : nav.map(item => item[0]).filter(viewName => !(['Managing Director','Regional Manager','Branch Manager'].includes(user?.designation) && ['queries','pending-actions','new-query','leadership-scope'].includes(viewName))).concat('profile', 'personal-information', 'my-documents', 'new-application', 'leave', 'my-time', 'team-leave-approvals');
      const view = location.hash.slice(1) || 'overview';
      currentView = view;
      navigate(routeViews.includes(view) ? view : 'overview', { fromHistory: true });
      window.addEventListener('popstate', event => {
        const historyState = event.state || {};
        if (historyState.portalApplicationDetail) {
          leadMetricFilter = historyState.portalLeadFilter || '';
          applicationDetail(Number(historyState.portalApplicationDetail), historyState.portalReturnView === 'search-applications', true, historyState.portalReturnView || 'applications');
          return;
        }
        if (historyState.portalView === 'applications') {
          leadMetricFilter = historyState.portalLeadFilter || '';
          requestedAppFilter = leadMetricFilter;
        }
        if (historyState.portalDashboardFilter !== undefined || historyState.portalDashboardSearch !== undefined || historyState.portalDashboardPage !== undefined) {
          dashboardLeadState.filter = historyState.portalDashboardFilter || '';
          dashboardLeadState.search = historyState.portalDashboardSearch || '';
          dashboardLeadState.page = Number(historyState.portalDashboardPage) || 1;
        }
        const nextView = location.hash.slice(1) || 'overview';
        if (routeViews.includes(nextView)) navigate(nextView, { fromHistory: true });
        else if (nextView.startsWith('application-')) {
          navigate(historyState.portalReturnView || 'applications', { fromHistory: true });
        }
      });
    } catch (error) {
	console.error('[Portal bootstrap failed]', error);
        console.error('[Portal bootstrap stack]', error?.stack);
        const host = document.getElementById('portalRoot');

        const isAuthFailure = Number(error?.status) === 401 || (Number(error?.status) === 403 && /session|sign.?in|authenticat/i.test(String(error?.message || '')));
        host.innerHTML = `
          <main class="auth-card">
            <p class="eyebrow">${isAuthFailure ? 'Authentication required' : 'Portal startup error'}</p>
            <h1>${isAuthFailure ? 'Please sign in to continue' : 'Your workspace could not finish loading'}</h1>
            <p>${isAuthFailure ? 'Your sign-in session is not valid. Please sign in again.' : 'Your session may still be valid, but the workspace failed while loading data. Retry before signing out.'}</p>
            <p class="form-error" role="alert">${esc(error?.message || 'Unexpected portal startup error.')}</p>
            <div class="auth-actions">
              ${isAuthFailure ? '<a class="btn btn-primary" href="/login.html">Sign in</a>' : '<button class="portal-button primary" id="retryPortalStartup" type="button">Retry workspace</button><a class="btn btn-primary" href="/login.html">Sign in</a>'}
              <a class="back-link" href="/index.html">Return to Sobhakrita home</a>
            </div>
          </main>
        `;
        const retry = document.getElementById('retryPortalStartup');
        if (retry) retry.onclick = () => location.reload();
      }
  })();
})();
