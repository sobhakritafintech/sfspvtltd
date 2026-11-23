'use strict';
// Customer-portal Sobhi answer service. Uses the same Gemini model/configuration
// and governed FAQ knowledge base as the public Sobhi widget.
const fs = require('node:fs');
const path = require('node:path');
const CONFIG = require('./config');
const FAQ_PATH = path.join(__dirname, 'data', 'chat-faqs.txt');

function readFaqEntries() {
  const source = fs.readFileSync(FAQ_PATH, 'utf8');
  return source.split(/\n\s*---\s*\n/g).map(block => {
    const get = key => {
      const match = block.match(new RegExp('^' + key + ':\\s*(.*)$', 'im'));
      return match ? match[1].trim() : '';
    };
    return { question: get('Q'), answer: get('A'), page: get('PAGE'), tags: get('TAGS') };
  }).filter(item => item.question && item.answer);
}

function tokens(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(/\s+/)
    .filter(word => word.length > 2 && !['the','and','for','with','what','when','how','can','you','your','are','our','does','did','was','is','about','tell'].includes(word));
}

function retrieveFaq(question, limit = 5) {
  const query = tokens(question);
  if (!query.length) return '';
  const singleTermAllowed = new Set(['emi','cibil','pan','aadhaar','aadhar','otp','upi','loan','loans','insurance','documents','eligibility','interest','sobhakrita','sobhi','application','status','foreclosure','prepayment','collateral','mortgage','vehicle','education','agriculture','business','personal','home','gold','credit','repayment']);
  if (query.length === 1 && !singleTermAllowed.has(query[0])) return '';
  const entries = readFaqEntries();
  const ranked = entries.map(entry => {
    const q = new Set(tokens(entry.question));
    const a = new Set(tokens(entry.answer));
    const tags = new Set(tokens(entry.tags));
    let score = 0;
    let matchedTerms = 0;
    for (const word of query) {
      const matched = q.has(word) || tags.has(word) || a.has(word);
      if (matched) matchedTerms += 1;
      if (q.has(word)) score += 5;
      if (tags.has(word)) score += 4;
      if (a.has(word)) score += 1;
    }
    // Prefer company overview when the user asks about the company/identity.
    if (/who are you|what is sobhakrita|about sobhakrita|your company/i.test(question) && /company/i.test(entry.question)) score += 5;
    return { entry, score, matchedTerms };
  }).filter(item => item.score > 0 && (item.matchedTerms >= Math.min(2, query.length) || (query.length === 1 && singleTermAllowed.has(query[0])))).sort((a,b) => b.score - a.score).slice(0, limit);
  return ranked.map(({entry}) => `Q: ${entry.question}\nA: ${entry.answer}\nPAGE: ${entry.page}`).join('\n\n');
}


function applicationReference(value) {
  const match = String(value || '').toUpperCase().match(/\b(?:SFSL|SFSI)\d{8,14}\b/);
  return match ? match[0] : '';
}

function isApplicationStatusIntent(value) {
  const text = String(value || '').toLowerCase();
  return /\b(application|loan|insurance)\b.{0,45}\b(status|track|tracking|progress|update)\b/.test(text) ||
    /\b(status|track|tracking|progress|update)\b.{0,45}\b(application|loan|insurance)\b/.test(text) ||
    /\bwhere\s+is\s+my\s+(application|loan)\b/.test(text);
}

function isConfirmation(value) {
  return /^(yes|y|yeah|yep|confirm|confirmed|sure|please do|go ahead|ok|okay|proceed|show me)\s*[.!]*$/i.test(String(value || '').trim());
}

function isDecline(value) {
  return /^(no|n|nope|don't|do not|not now|cancel)\s*[.!]*$/i.test(String(value || '').trim());
}

function statusConversation(history) {
  const items = Array.isArray(history) ? history.slice(-10) : [];
  const statusAsked = items.some(item => item.sender_type === 'customer' && isApplicationStatusIntent(item.message_text));
  const confirmationAsked = items.some(item => item.sender_type === 'sobhi' && /confirm.{0,50}(application|status)|before.{0,50}(status|application)/i.test(item.message_text || ''));
  const reference = items.slice().reverse().filter(item => item.sender_type === 'customer')
    .map(item => applicationReference(item.message_text)).find(Boolean) || '';
  return { statusAsked, confirmationAsked, reference };
}

function formatApplicationStatus(application, reference) {
  const kind = application.application_type === 'insurance' ? 'Insurance' : 'Loan';
  const product = application.product_name || `${kind} application`;
  const decisionNote = application.application_type === 'insurance'
    ? 'The partner insurer makes the final decision on policy issuance and coverage.'
    : 'The partner lender makes the final decision on sanction, terms and disbursement.';
  return `**Latest application update**\n\n- **Application:** ${product}\n- **Reference number:** ${reference}\n- **Current status:** ${application.status}\n\nThis is the latest status recorded in your Sobhakrita account. ${decisionNote} I can also help you understand what this status usually means or connect you with our support team.`;
}

function isEmiIntent(value) {
  const text = String(value || '').toLowerCase();
  return /\b(emi|equated monthly|monthly instal+ment|monthly payment|loan calculator|calculate.{0,20}repayment)\b/.test(text) ||
    (/\b(personal loan|home loan|car loan|business loan)\b/.test(text) && /\b(calculate|how much|monthly|repay|instal+ment)\b/.test(text));
}

function parseLoanAmount(value) {
  const text = String(value || '').toLowerCase();
  const patterns = [
    /(?:₹|rs\.?\s*)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|laks|l)\b/,
    /(?:₹|rs\.?\s*)?\s*(\d+(?:\.\d+)?)\s*(?:crore|crores|cr)\b/,
    /(?:₹|rs\.?\s*)\s*(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?)/,
    /\b(?:amount|loan|principal|of)\s*(?:is|of|:)?\s*(\d{1,3}(?:,\d{2,3})+|\d{5,})\b/
  ];
  for (let i=0;i<patterns.length;i++) {
    const m=text.match(patterns[i]);
    if (m) {
      const n=Number(String(m[1]).replace(/,/g,''));
      const amount=i===0?n*100000:i===1?n*10000000:n;
      if (Number.isFinite(amount) && amount>0) return amount;
    }
  }
  return null;
}

function parseEmiInputs(history, question) {
  const customerHistory=(Array.isArray(history)?history:[]).filter(x=>x.sender_type==='customer').map(x=>x.message_text||'').slice(-12).join(' ');
  const current=String(question||'');
  const historyText=customerHistory;
  const amount=parseLoanAmount(current) || parseLoanAmount(historyText);
  const ratePattern=/(?:at|interest(?:\s+rate)?|rate|roi)\s*(?:of|is|:)?\s*(\d+(?:\.\d+)?)\s*(?:%|percent|per\s+annum|p\.?a\.?)|\b(\d+(?:\.\d+)?)\s*(?:%|percent)\b/i;
  const rateMatch=current.match(ratePattern) || historyText.match(ratePattern);
  const annualRate=rateMatch?Number(rateMatch[1]||rateMatch[2]):null;
  const tenurePattern={months:/\b(\d{1,3})\s*(?:months?|mos?)\b/i,years:/\b(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\b/i};
  const currentMonth=current.match(tenurePattern.months), historyMonth=historyText.match(tenurePattern.months);
  const currentYear=current.match(tenurePattern.years), historyYear=historyText.match(tenurePattern.years);
  let months=null;
  if(currentMonth) months=Number(currentMonth[1]);
  else if(currentYear) months=Math.round(Number(currentYear[1])*12);
  else if(historyMonth) months=Number(historyMonth[1]);
  else if(historyYear) months=Math.round(Number(historyYear[1])*12);
  const flatRate=/\bflat\s*(?:rate|interest)\b/i.test(current)||/\bflat\s*(?:rate|interest)\b/i.test(historyText);
  const reducing=/\breducing\s*balance\b|\bdiminishing\s*balance\b/i.test(current)||/\breducing\s*balance\b|\bdiminishing\s*balance\b/i.test(historyText);
  return {amount,annualRate,months,flatRate,reducing};
}

function formatMoney(value) {
  return '₹' + Math.round(value).toLocaleString('en-IN');
}

function calculateEmi(principal, annualRate, months) {
  const monthlyRate = annualRate / 1200;
  if (monthlyRate === 0) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return principal * monthlyRate * factor / (factor - 1);
}

function emiReply(history, question) {
  const input = parseEmiInputs(history, question);
  const missing=[];
  if (!input.amount) missing.push('loan amount');
  if (input.annualRate === null || !Number.isFinite(input.annualRate)) missing.push('annual interest rate');
  if (!input.months) missing.push('repayment tenure');
  if (missing.length) return `I can calculate an approximate EMI for you. Please share the ${missing.join(', ')}${missing.length===1?'':' respectively'}. For example: ₹5 lakh, 5 years, at 10.5% annual interest.`;
  if (input.amount < 1000 || input.amount > 1000000000) return 'Please enter a loan amount between ₹1,000 and ₹100 crore so I can calculate a meaningful estimate.';
  if (input.annualRate < 0 || input.annualRate > 60) return 'Please check the annual interest rate and share a value between 0% and 60%.';
  if (input.months < 1 || input.months > 360) return 'Please share a repayment tenure between 1 and 360 months (up to 30 years).';
  if (input.flatRate) return 'I can estimate a reducing-balance EMI, but you mentioned a flat interest rate. Flat-rate and reducing-balance calculations differ significantly. Would you like an estimate using the flat-rate method, or should I calculate using reducing balance?';
  const emi=calculateEmi(input.amount,input.annualRate,input.months);
  const total=emi*input.months;
  const interest=total-input.amount;
  const rate=input.annualRate.toFixed(2).replace(/\.00$/,'');
  return `For a loan of ${formatMoney(input.amount)} at ${rate}% annual interest over ${input.months} months, your estimated monthly EMI is **${formatMoney(emi)}**.\n\n- Loan amount: ${formatMoney(input.amount)}\n- Tenure: ${input.months} months\n- Estimated total repayment: ${formatMoney(total)}\n- Estimated total interest: ${formatMoney(interest)}\n\nThis estimate assumes a standard monthly reducing-balance loan with a constant rate. It excludes processing fees, insurance, taxes and other charges. The partner lender's Key Fact Statement and repayment schedule will confirm the actual EMI. Would you like me to compare a different tenure or interest rate?`;
}

function isSupportIntent(value) {
  const text=String(value||'');
  return /\b(talk|speak|connect|contact|raise|create|open|register|escalate|need|want)\b.{0,35}\b(support|agent|human|person|team|ticket|complaint|callback|call)\b/i.test(text) ||
    /\b(support|customer care|customer service|representative|human agent|complaint|callback)\b/i.test(text) ||
    /\b(call me|please call|call back|ring me)\b/i.test(text);
}
function hasEmiConversation(history) {
  const items=Array.isArray(history)?history.slice(-6):[];
  const lastBot=items.slice().reverse().find(item=>item.sender_type==='sobhi');
  const lastCustomer=items.slice().reverse().find(item=>item.sender_type==='customer');
  // Continue an EMI thread only when Sobhi's latest reply explicitly invited
  // an EMI comparison. Older EMI messages must never hijack a new topic.
  return !!(lastBot && lastCustomer && /compare a different tenure|compare another tenure|what repayment tenure or annual interest rate/i.test(lastBot.message_text||'') && isEmiIntent(lastCustomer.message_text||''));
}
function isEmiFollowUp(question) {
  const text=String(question||'').trim();
  return isConfirmation(text) || /^(\d{1,3}\s*(?:months?|mos?|years?|yrs?)|(?:at\s*)?\d+(?:\.\d+)?\s*(?:%|percent))(?:\s*(?:interest|annual|rate))?[.! ]*$/i.test(text);
}
function isDocumentIntent(question) {
  return /\b(document|documents|paperwork|proofs?|salary slips?|bank statements?|kyc|what should i submit)\b/i.test(String(question||''));
}
function emiComparisonWasOffered(history) {
  return (Array.isArray(history)?history:[]).slice(-6).some(item => item.sender_type==='sobhi' && /compare a different tenure|compare another tenure|different interest rate/i.test(item.message_text||''));
}
function supportWasOffered(history) {
  return (Array.isArray(history)?history:[]).slice(-8).some(item => item.sender_type==='sobhi' && /support team|connect you with support|raise a support|create a support|human support/i.test(item.message_text||''));
}
function supportIssueSummary(history, question) {
  const customerMessages=(Array.isArray(history)?history:[]).filter(x=>x.sender_type==='customer').slice(-6).map(x=>String(x.message_text||'').trim()).filter(Boolean);
  const current=String(question||'').trim();
  const all=[...customerMessages,current].filter(value=>value && !isConfirmation(value) && !isDecline(value));
  return [...new Set(all)].slice(-6).join('\n').slice(0,4000) || 'Customer requested assistance through Sobhi.';
}

function fallbackAnswer(question, context) {
  if (!context) return 'I could not find a reliable answer in our current information. I can ask our support team to help you with this.';
  const first = context.split(/\n\n/)[0];
  const answer = first.match(/^A:\s*([\s\S]*?)(?:\nPAGE:|$)/m);
  return answer ? answer[1].trim() : 'I could not find a reliable answer in our current information. I can ask our support team to help you with this.';
}

function quickConversationReply(question, options = {}) {
  const normalized = String(question || '').trim().toLowerCase()
    .replace(/[!?.。]+$/g, '').replace(/\s+/g, ' ');
  if (/^(hi|hello|hey|hii+|heyy+|good morning|good afternoon|good evening|namaste|namaskaram)(\s+(sobhi|there|team))?$/.test(normalized) ||
      /^(how are you|how are you doing|what's up|whats up)$/.test(normalized)) {
    const rawName=String(options.customerName||'').trim();
    const firstName=rawName ? rawName.split(/\s+/)[0].replace(/[^\p{L}\p{M}'-]/gu, '') : '';
    return `Hello${firstName ? ` ${firstName}` : ''}! I'm Sobhi, your Sobhakrita support assistant. I can help with loan options, eligibility, documents, applications and the next steps for your enquiry. What would you like to know?`;
  }
  if (/^(how can you help( me)?|what can you help( me)? with|what do you do|what can i ask you|what are your services)$/.test(normalized)) {
    return `I can help you with your Sobhakrita enquiry. Here are a few things you can ask me about:

- **Loan options:** personal, business, home, vehicle and other loan categories
- **Eligibility:** the factors lenders may consider for your profile
- **Documents:** the usual identity, address, income and bank-statement documents
- **EMI estimates:** an indicative monthly repayment calculation
- **Applications:** check the latest status of an application linked to your account
- **Support:** raise a request for our team to follow up

You can ask in your own words, for example: “What documents do I need for a personal loan?”`;
  }
  if (/^(thanks|thank you|thank u|thx|ok thanks|that's helpful|that is helpful)$/.test(normalized)) {
    return "You're welcome! If you have another question about your application, loan options or documents, I'm here to help.";
  }
  if (/^(bye|goodbye|see you|talk to you later)$/.test(normalized)) {
    return "Thank you for chatting with Sobhakrita. Have a good day! You can return here whenever you need help.";
  }
  return '';
}

async function answerCustomerMessage(question, history = [], options = {}) {
  const reference = applicationReference(question);
  const flow = statusConversation(history);
  const statusContext = flow.statusAsked || flow.confirmationAsked;

  if (isApplicationStatusIntent(question)) {
    if (!reference) return 'I can check the latest status recorded in your Sobhakrita portal. Please share your application reference number. For your privacy, I will ask you to confirm before displaying the status.';
    return `I have your reference number ${reference}. Would you like me to retrieve and display its latest status from the application linked to your signed-in account? Please reply Yes to confirm.`;
  }
  if (reference && statusContext) return `I have your reference number ${reference}. Would you like me to retrieve and display its latest status from the application linked to your signed-in account? Please reply Yes to confirm.`;
  if (reference && !statusContext) return `I recognise ${reference} as an application reference. Are you asking me to check its latest status in your signed-in account? Please reply Yes to confirm, or tell me what else you need.`;
  if (statusContext && isDecline(question)) return 'No problem. I will not retrieve or display the application status. You can ask me whenever you are ready.';
  if (flow.confirmationAsked && isConfirmation(question)) {
    const pendingReference=flow.reference;
    if (!pendingReference) return 'Please share your application reference number first. I will then ask you to confirm before displaying its status.';
    if (typeof options.lookupApplication!=='function') return 'I cannot access the application records right now. Please try again later or contact our support team.';
    const application=await options.lookupApplication(pendingReference);
    if (!application) return `I could not find an application with reference ${pendingReference} linked to your signed-in account. Please check the number in your Applications page. For privacy, I can only check applications linked to this account.`;
    return formatApplicationStatus(application,pendingReference);
  }

  // Support handoff: a short confirmation such as "yes" is interpreted only
  // when Sobhi explicitly offered support in the recent conversation.
  if (supportWasOffered(history) && isDecline(question)) return 'No problem. I will not raise a support request. You can ask me whenever you need help.';
  if (emiComparisonWasOffered(history) && isConfirmation(question)) return 'Sure. I can compare another scenario using the same loan amount. What repayment tenure or annual interest rate would you like to try?';
  if ((supportWasOffered(history) && isConfirmation(question)) || isSupportIntent(question)) {
    if (typeof options.createSupportQuery!=='function') {
      return 'I can help raise a support request, but the support service is temporarily unavailable. Please use the Support section in your customer portal or try again shortly.';
    }
    const issue=supportIssueSummary(history,question);
    const created=await options.createSupportQuery({subject:'Customer assistance requested via Sobhi',message:issue,category:'Sobhi Chat Support',applicationReference:flow.reference||reference||null});
    if (!created || !created.referenceNumber) return 'I could not submit your support request just now. Please try again or create a request from the Support section in your customer portal.';
    return `I've raised a support request for you successfully. Your support reference number is ${created.referenceNumber}. Our team can follow up through the Support section of your customer portal. Please keep this reference number for future updates.`;
  }

  const conversationalReply=quickConversationReply(question, options);
  if (conversationalReply) return conversationalReply;
  // Explicit new intents always take priority over stale conversation context.
  if (isEmiIntent(question) || (!isDocumentIntent(question) && hasEmiConversation(history) && isEmiFollowUp(question))) return emiReply(history,question);

  const context=retrieveFaq(question);
  const fallback=fallbackAnswer(question,context);
  const apiKey=String(process.env.GEMINI_API_KEY||'').trim();
  if (!apiKey || !context) return fallback;
  const model=String((CONFIG.gemini&&CONFIG.gemini.model)||'gemini-3.1-flash-lite').trim();
  const endpoint=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const system=[
    'You are Sobhi, the friendly customer-support assistant for Sobhakrita Fintech Solutions Private Limited.',
    'Answer using only the FAQ context supplied below. Do not invent company facts, rates, fees, eligibility, lender decisions, approval promises, or document requirements.',
    'Sobhakrita is a loan facilitator/DSA, not a bank or NBFC. The partner lender decides sanction, rates, fees and disbursement.',
    'Never request OTP, UPI PIN, card PIN, banking passwords or full card credentials.',
    'Do not claim to have created a support ticket or checked live lender systems unless a backend action explicitly confirms it.',
    'If the answer is not supported by the context, say so honestly and offer to raise a support request. Be natural, concise and customer-friendly.',
    'Use polished conversation design: simple questions get a short natural paragraph; document requirements get a clearly grouped checklist with identity/address, income and bank-statement sections when supported by the FAQ; EMI answers put the estimated monthly amount first followed by a compact breakdown; application status gets a concise status summary; processes use numbered steps; comparisons use short labelled sections.',
    'Use **bold** sparingly for labels and important figures, plus simple bullets and numbered lists. Do not use Markdown tables, large headings, decorative separators or excessive emojis. Keep the response easy to scan on a mobile screen. Do not force headings or follow-up questions into simple answers. Ask at most one relevant follow-up question.'
  ].join(' ');
  const contents=[];
  for (const item of history.slice(-8)) {
    const role=item.sender_type==='customer'?'user':'model';
    const value=String(item.message_text||'').slice(0,3000);
    if(value) contents.push({role,parts:[{text:value}]});
  }
  contents.push({role:'user',parts:[{text:`FAQ CONTEXT:\n${context}\n\nCUSTOMER QUESTION:\n${question}`} ]});
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),Number(CONFIG.gemini.timeoutMs||25000));
  try {
    const response=await fetch(endpoint,{method:'POST',headers:{'x-goog-api-key':apiKey,'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,generationConfig:{temperature:Number(CONFIG.gemini.temperature??0.2),maxOutputTokens:Number(CONFIG.gemini.maxOutputTokens||1200),topP:Number(CONFIG.gemini.topP??0.9),topK:Number(CONFIG.gemini.topK||40)}}),signal:controller.signal});
    if(!response.ok) throw new Error(`Gemini request failed (${response.status})`);
    const data=await response.json();
    const parts=data?.candidates?.[0]?.content?.parts||[];
    const answer=parts.map(part=>typeof part.text==='string'?part.text:'').join('').trim();
    return answer && !/^\[(NO_CONTEXT|OFF_TOPIC)\]$/i.test(answer)?answer.slice(0,6000):fallback;
  } catch(error) {
    console.error('[sobhi-customer] answer generation failed:',error.message);
    return fallback;
  } finally { clearTimeout(timer); }
}

module.exports = { retrieveFaq, answerCustomerMessage, quickConversationReply, applicationReference, isApplicationStatusIntent, isEmiIntent, parseEmiInputs, calculateEmi, isSupportIntent, hasEmiConversation };
