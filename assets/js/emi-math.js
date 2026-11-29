/* ==========================================================================
   Sobhakrita Fintech Solutions — EMI calculation core
   Dependency-free reducing-balance maths shared by the browser calculator and
   the Node regression tests. Keeping the maths in one module prevents the
   displayed figures and the automated tests from drifting apart.
   ========================================================================== */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SobhakritaEMI = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var MIN_MONTHS = 1;
  var MAX_MONTHS = 600;
  var MAX_RATE = 100;

  function toNumber(value) {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") return Number(value);
    return NaN;
  }

  /**
   * Validate and normalise calculator inputs.
   * Returns { ok: true, principal, annualRate, years, months } or
   * { ok: false, errors: { field: message } }.
   */
  function validateInputs(input) {
    var principal = toNumber(input && input.principal);
    var annualRate = toNumber(input && input.annualRate);
    var years = toNumber(input && input.years);
    var errors = {};

    if (!isFinite(principal) || principal <= 0) {
      errors.principal = "Enter a loan amount greater than zero.";
    } else if (principal > 1000000000) {
      errors.principal = "Loan amount must be ₹100 crore or less.";
    }

    if (!isFinite(annualRate) || annualRate < 0) {
      errors.annualRate = "Enter an interest rate of 0% or more.";
    } else if (annualRate > MAX_RATE) {
      errors.annualRate = "Interest rate must be " + MAX_RATE + "% or less.";
    }

    if (!isFinite(years) || years <= 0) {
      errors.years = "Enter a tenure greater than zero.";
    }

    var months = Math.round(years * 12);
    if (!errors.years && (months < MIN_MONTHS || months > MAX_MONTHS)) {
      errors.years = "Tenure must be between 1 month and 50 years.";
    }

    if (Object.keys(errors).length) return { ok: false, errors: errors };
    return { ok: true, principal: principal, annualRate: annualRate, years: years, months: months };
  }

  /**
   * Compute a reducing-balance loan.
   * EMI = P × r × (1 + r)^n / ((1 + r)^n − 1), with r = annual rate / 1200.
   * A zero-interest loan uses P / n instead of dividing by zero.
   * All displayed money values are rounded to the nearest rupee so that
   * principal + interest always equals the displayed total.
   */
  function computeLoan(input) {
    var parsed = validateInputs(input);
    if (!parsed.ok) {
      var error = new RangeError("Invalid loan inputs.");
      error.fieldErrors = parsed.errors;
      throw error;
    }

    var P = parsed.principal;
    var annual = parsed.annualRate;
    var n = parsed.months;
    var r = annual / 1200;
    var emi;

    if (r === 0) {
      emi = P / n;
    } else {
      var growth = Math.pow(1 + r, n);
      emi = (P * r * growth) / (growth - 1);
    }

    if (!isFinite(emi) || emi <= 0) {
      throw new RangeError("The loan inputs produced an invalid EMI.");
    }

    var emiRounded = Math.round(emi);
    var total = Math.round(emi * n);
    var interest = total - Math.round(P);

    return {
      principal: Math.round(P),
      annualRate: annual,
      years: parsed.years,
      months: n,
      monthlyRate: r,
      emi: emi,
      emiRounded: emiRounded,
      interest: interest,
      total: total
    };
  }

  /**
   * Year-wise amortisation schedule using the unrounded EMI so the closing
   * balance reaches zero instead of drifting because of display rounding.
   */
  function amortisation(input) {
    var loan = computeLoan(input);
    var balance = loan.principal;
    var r = loan.monthlyRate;
    var rows = [];
    var yearCount = Math.min(Math.ceil(loan.months / 12), 50);

    for (var y = 1; y <= yearCount && balance > 0.5; y++) {
      var yearInterest = 0;
      var yearPrincipal = 0;
      for (var m = 0; m < 12 && balance > 0.5; m++) {
        var intPart = r === 0 ? 0 : balance * r;
        var prinPart = loan.emi - intPart;
        if (prinPart > balance) prinPart = balance;
        yearInterest += intPart;
        yearPrincipal += prinPart;
        balance -= prinPart;
      }
      rows.push({
        year: y,
        principal: Math.round(yearPrincipal),
        interest: Math.round(yearInterest),
        balance: Math.max(0, Math.round(balance))
      });
    }
    return { loan: loan, rows: rows };
  }

  return {
    validateInputs: validateInputs,
    computeLoan: computeLoan,
    amortisation: amortisation
  };
});
