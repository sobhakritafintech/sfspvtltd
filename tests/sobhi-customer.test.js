'use strict';
const assert = require('node:assert/strict');
const { retrieveFaq, answerCustomerMessage, applicationReference, isApplicationStatusIntent } = require('../sobhi-customer');

(async () => {
  const company = retrieveFaq('When was Sobhakrita established and what does the company do?');
  assert.match(company, /18 August 2023/i, 'company establishment answer should be retrievable');
  assert.match(company, /loan facilitation/i, 'company profile should be retrievable');

  const privacy = retrieveFaq('Should I share my OTP or UPI PIN with support?');
  assert.ok(privacy.length > 0, 'security guidance should be retrievable');

  const irrelevant = retrieveFaq('What is the capital of France?');
  assert.equal(irrelevant, '', 'unrelated question should not retrieve unrelated FAQ content');

  const greeting = await answerCustomerMessage('hello');
  assert.match(greeting, /Hello!/i, 'greetings should receive a natural welcome instead of the no-context fallback');
  assert.match(greeting, /loan options/i, 'greeting should explain what Sobhi can help with');
  const namedGreeting = await answerCustomerMessage('hello', [], { customerName: 'Karthik Peddineni' });
  assert.match(namedGreeting, /^Hello Karthik!/i, 'signed-in greeting should use the customer first name');
  const helpReply = await answerCustomerMessage('how can you help me');
  assert.match(helpReply, /Loan options/i, 'Sobhi should explain the support topics instead of using a generic fallback');
  assert.match(helpReply, /Applications/i, 'Sobhi help response should include application-status support');
  assert.match(helpReply, /Support/i, 'Sobhi help response should include human support handoff');

  const thanks = await answerCustomerMessage('thank you');
  assert.match(thanks, /welcome/i, 'thanks should receive a natural conversational response');

  assert.equal(applicationReference('SFSL2026000004'), 'SFSL2026000004');
  assert.equal(isApplicationStatusIntent('application status'), true);
  const askReference = await answerCustomerMessage('application status');
  assert.match(askReference, /share your application reference number/i);
  assert.match(askReference, /confirm/i);

  const statusHistory = [
    { sender_type: 'customer', message_text: 'application status' },
    { sender_type: 'sobhi', message_text: askReference }
  ];
  const askConfirmation = await answerCustomerMessage('SFSL2026000004', statusHistory);
  assert.match(askConfirmation, /reply Yes to confirm/i);

  let lookedUpReference = '';
  const confirmationHistory = statusHistory.concat([
    { sender_type: 'customer', message_text: 'SFSL2026000004' },
    { sender_type: 'sobhi', message_text: askConfirmation }
  ]);
  const status = await answerCustomerMessage('Yes', confirmationHistory, {
    lookupApplication: async reference => {
      lookedUpReference = reference;
      return { reference_number: reference, application_type: 'loan', product_name: 'Personal Loan', status: 'Under Review' };
    }
  });
  assert.equal(lookedUpReference, 'SFSL2026000004', 'application lookup only happens after confirmation');
  assert.match(status, /Under Review/);
  assert.match(status, /Personal Loan/);
  assert.match(status, /Latest application update/i);
  assert.match(status, /Reference number/i);

  const notOwned = await answerCustomerMessage('Yes', confirmationHistory, { lookupApplication: async () => null });
  assert.match(notOwned, /linked to your signed-in account/i, 'missing or another customer application must not be disclosed');

  const emi = await answerCustomerMessage('approximate EMI of personal loan of amount 25 lakhs for a tenure of 60 months with an interest of 10.3%');
  assert.match(emi, /₹53,487/, 'EMI should be calculated deterministically for amount, tenure and rate');
  assert.match(emi, /total interest/i, 'EMI response should include total interest');
  const unrelatedAfterEmi = await answerCustomerMessage('eligible documents for personal loan', [
    { sender_type: 'customer', message_text: 'approximate EMI of personal loan of amount 25 lakhs for a tenure of 60 months with an interest of 10.3%' },
    { sender_type: 'sobhi', message_text: 'For a loan of ₹25,00,000 at 10.30% annual interest over 60 months, your estimated monthly EMI is ₹53,487. Would you like me to compare a different tenure or interest rate?' }
  ]);
  assert.doesNotMatch(unrelatedAfterEmi, /₹53,487|₹25,00,000/, 'a new document question must not reuse stale EMI inputs');
  const missingEmi = await answerCustomerMessage('calculate my EMI for 25 lakhs');
  assert.match(missingEmi, /annual interest rate.*repayment tenure/i, 'missing EMI inputs should be requested');
  const noBotValueLeak = await answerCustomerMessage('what is my EMI?', [{ sender_type: 'sobhi', message_text: 'For example: ₹5 lakh, 5 years, at 10.5% annual interest.' }]);
  assert.match(noBotValueLeak, /loan amount.*annual interest rate.*repayment tenure/i, 'Sobhi example values must not be mistaken for customer-provided values');
  const contextEmi = await answerCustomerMessage('what is my EMI?', [
    { sender_type: 'customer', message_text: 'personal loan amount 25 lakhs' },
    { sender_type: 'customer', message_text: 'tenure 60 months at 10.3%' }
  ]);
  assert.match(contextEmi, /₹53,487/, 'EMI calculator should use values supplied in recent conversation');
  const emiComparePrompt = await answerCustomerMessage('yes', [
    { sender_type: 'customer', message_text: 'EMI of 25 lakhs for 60 months at 10.3%' },
    { sender_type: 'sobhi', message_text: 'Your estimated monthly EMI is ₹53,487. Would you like me to compare a different tenure or interest rate?' }
  ]);
  assert.match(emiComparePrompt, /what repayment tenure or annual interest rate/i, 'yes after EMI comparison offer should ask for the alternative');
  const emiCompared = await answerCustomerMessage('48 months', [
    { sender_type: 'customer', message_text: 'EMI of 25 lakhs for 60 months at 10.3%' },
    { sender_type: 'sobhi', message_text: 'Your estimated monthly EMI is ₹53,487. Would you like me to compare a different tenure or interest rate?' }
  ]);
  assert.match(emiCompared, /48 months/, 'new comparison tenure should override the original tenure');
  const flatEmi = await answerCustomerMessage('EMI for 5 lakh for 5 years at 12% flat interest');
  assert.match(flatEmi, /flat-rate and reducing-balance/i, 'flat rate must not be silently calculated as reducing balance');
  const commaEmi = await answerCustomerMessage('calculate EMI on ₹25,00,000 for 60 months at 10.3%');
  assert.match(commaEmi, /₹53,487/, 'Indian comma-formatted amounts should parse correctly');
  const zeroRateEmi = await answerCustomerMessage('EMI for 1 lakh for 12 months at 0%');
  assert.match(zeroRateEmi, /₹8,333/, 'zero-interest edge case should calculate without division errors');
  const invalidRateEmi = await answerCustomerMessage('EMI for 1 lakh for 12 months at 75%');
  assert.match(invalidRateEmi, /between 0% and 60%/i, 'out-of-range rates should be rejected safely');
  const standaloneReference = await answerCustomerMessage('SFSL2026000004');
  assert.match(standaloneReference, /Are you asking me to check its latest status/i, 'standalone application references should be recognised without revealing data');

  let createdTicket = null;
  const supportHistory = [
    { sender_type: 'customer', message_text: 'My application has been pending for two weeks.' },
    { sender_type: 'sobhi', message_text: 'Would you like me to connect you with our support team?' }
  ];
  const supportReply = await answerCustomerMessage('yes', supportHistory, {
    createSupportQuery: async request => { createdTicket = request; return { referenceNumber: 'SFSQ2026000001' }; }
  });
  assert.match(supportReply, /SFSQ2026000001/, 'yes after support offer should create and confirm a support ticket');
  assert.match(createdTicket.message, /pending for two weeks/i, 'support ticket should preserve the issue context');
  const declinedSupport = await answerCustomerMessage('no', supportHistory, { createSupportQuery: async () => { throw new Error('must not create'); } });
  assert.match(declinedSupport, /will not raise/i, 'no should cancel support handoff');
  const unavailableSupport = await answerCustomerMessage('yes', supportHistory);
  assert.match(unavailableSupport, /temporarily unavailable/i, 'must not claim a ticket was created when backend is unavailable');

  const answer = await answerCustomerMessage('When was Sobhakrita established?');
  assert.match(answer, /18 August 2023/i, 'without a Gemini key the customer chat should still return a grounded FAQ answer');
  console.log('Sobhi customer-chat tests passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
