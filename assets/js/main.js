/* ==========================================================================
   Sobhakrita Fintech Solutions — site interactions
   Vanilla JS, no dependencies.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
  var INR2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function formatINR(n) { return "₹" + INR.format(Math.round(n)); }

  /* ---------------- 1. Sticky header ---------------- */
  var header = $(".site-header");
  var toTop = $(".fab-top");
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    if (header) header.classList.toggle("is-stuck", y > 8);
    if (toTop) toTop.classList.toggle("is-visible", y > 700);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------------- 2. Mobile drawer ---------------- */
  var navToggle = $(".nav-toggle");
  var drawer = $(".drawer");
  var lastFocus = null;

  function openNav() {
    document.body.classList.add("nav-open");
    if (navToggle) navToggle.setAttribute("aria-expanded", "true");
    lastFocus = document.activeElement;
    var first = drawer ? drawer.querySelector("a, button") : null;
    if (first) setTimeout(function () { first.focus(); }, 250);
  }
  function closeNav() {
    document.body.classList.remove("nav-open");
    if (navToggle) navToggle.setAttribute("aria-expanded", "false");
    if (lastFocus) lastFocus.focus();
  }
  if (navToggle) {
    navToggle.addEventListener("click", function () {
      document.body.classList.contains("nav-open") ? closeNav() : openNav();
    });
  }
  $$("[data-close-nav]").forEach(function (el) {
    el.addEventListener("click", closeNav);
  });
  if (drawer) {
    drawer.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeNav();
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeNav();
      $$(".has-menu.is-open").forEach(function (m) {
        m.classList.remove("is-open");
        var b = m.querySelector(".nav-link, [data-apply-menu]");
        if (b) b.setAttribute("aria-expanded", "false");
      });
    }
  });

  // Drawer sub-menu
  $$("[data-drawer-sub]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var sub = document.getElementById(btn.getAttribute("aria-controls"));
      var open = sub.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var chev = btn.querySelector(".chev");
      if (chev) chev.style.transform = open ? "rotate(180deg)" : "";
    });
  });

  /* ---------------- 3. Desktop dropdown (click + keyboard) ---------------- */
  $$(".has-menu > .nav-link").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      if (window.innerWidth <= 980) return;
      e.preventDefault();
      var parent = btn.parentElement;
      var isOpen = parent.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
      $$(".has-menu.is-open").forEach(function (m) {
        if (m !== parent) m.classList.remove("is-open");
      });
    });
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".has-menu")) {
      $$(".has-menu.is-open").forEach(function (m) { m.classList.remove("is-open"); });
    }
  });

  /* Enquiry dropdowns: support every trigger (header, hero and CTA), hover, touch and keyboard. */
  $$('.apply-menu').forEach(function (menu) {
    var button = menu.querySelector('[data-apply-menu]');
    if (!button) return;
    button.addEventListener('click', function (event) {
      event.preventDefault();
      var open = menu.classList.toggle('is-open');
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    button.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        menu.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        var first = menu.querySelector('[role="menuitem"]');
        if (first) first.focus();
      }
    });
  });
  document.addEventListener('click', function (event) {
    $$('.apply-menu.is-open').forEach(function (menu) {
      if (!menu.contains(event.target)) {
        menu.classList.remove('is-open');
        var button = menu.querySelector('[data-apply-menu]');
        if (button) button.setAttribute('aria-expanded', 'false');
      }
    });
  });

  /* ---------------- 4. Active nav item ---------------- */
  var path = window.location.pathname.split("/").pop() || "index.html";
  if (path === "") path = "index.html";
  var navKey = "";
  if (path === "index.html") navKey = "home";
  else if (/^(personal|business|home|mortgage|car|education|industrial)-loan\.html$/.test(path) || path === "loans.html") navKey = "loans";
  else if (path === "about.html") navKey = "about";
  else if (path === "insurance-services.html" || path === "insurance-enquiry.html") navKey = "insurance";
  else if (path === "emi-calculator.html") navKey = "emi";
  else if (path === "contact.html" || path === "book-a-call.html" || path === "enquiry.html") navKey = "contact";
  else if (path === "careers.html") navKey = "careers";
  $$("[data-nav]").forEach(function (el) {
    if (el.getAttribute("data-nav") === navKey) {
      el.classList.add("is-active");
      el.setAttribute("aria-current", "page");
    }
  });

  /* ---------------- 5. Scroll reveal ---------------- */
  var revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------------- 6. Animated counters ---------------- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var decimals = (el.getAttribute("data-count").split(".")[1] || "").length;
    var suffixEl = el.querySelector(".suffix");
    var textNode = el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null;
    var start = null;
    var dur = 1500;
    function frame(ts) {
      if (!start) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = target * eased;
      var str = decimals ? val.toFixed(decimals) : INR.format(Math.round(val));
      if (textNode) textNode.nodeValue = str;
      else el.textContent = str;
      if (suffixEl) el.appendChild(suffixEl);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  var counters = $$("[data-count]");
  if (counters.length) {
    if ("IntersectionObserver" in window && !reduceMotion) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            cio.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      counters.forEach(function (c) { cio.observe(c); });
    } else {
      counters.forEach(function (c) {
        var suffix = c.querySelector(".suffix");
        c.textContent = c.getAttribute("data-count").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        if (suffix) c.appendChild(suffix);
      });
    }
  }

  /* ---------------- 7. Testimonial slider ---------------- */
  $$("[data-testi]").forEach(function (root) {
    var track = $(".testi-track", root);
    var slides = $$(".testi-slide", root);
    var dotsWrap = $(".testi-dots", root);
    var prev = $("[data-testi-prev]", root);
    var next = $("[data-testi-next]", root);
    if (!track || slides.length < 2) return;

    var index = 0;
    var timer = null;

    function visibleCount() {
      var w = window.innerWidth;
      return w <= 720 ? 1 : w <= 980 ? 2 : 3;
    }
    function maxIndex() { return Math.max(0, slides.length - visibleCount()); }

    function buildDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = "";
      for (var i = 0; i <= maxIndex(); i++) {
        var b = document.createElement("button");
        b.className = "testi-dot" + (i === index ? " is-active" : "");
        b.type = "button";
        b.setAttribute("aria-label", "Go to testimonial group " + (i + 1));
        b.addEventListener("click", function (i) {
          return function () { go(i); resetTimer(); };
        }(i));
        dotsWrap.appendChild(b);
      }
    }

    function go(i) {
      index = Math.max(0, Math.min(i, maxIndex()));
      var gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 20;
      var step = slides[0].getBoundingClientRect().width + gap;
      track.style.transform = "translateX(" + (-index * step) + "px)";
      if (dotsWrap) {
        $$(".testi-dot", dotsWrap).forEach(function (d, di) {
          d.classList.toggle("is-active", di === index);
        });
      }
    }

    function startTimer() {
      if (reduceMotion) return;
      timer = setInterval(function () {
        go(index >= maxIndex() ? 0 : index + 1);
      }, 6500);
    }
    function resetTimer() { clearInterval(timer); startTimer(); }

    if (prev) prev.addEventListener("click", function () { go(index - 1 < 0 ? maxIndex() : index - 1); resetTimer(); });
    if (next) next.addEventListener("click", function () { go(index + 1 > maxIndex() ? 0 : index + 1); resetTimer(); });

    root.addEventListener("mouseenter", function () { clearInterval(timer); });
    root.addEventListener("mouseleave", startTimer);
    root.addEventListener("focusin", function () { clearInterval(timer); });
    root.addEventListener("focusout", startTimer);

    var rt;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () { buildDots(); go(Math.min(index, maxIndex())); }, 150);
    });

    buildDots();
    go(0);
    startTimer();

    // Basic swipe support
    var sx = 0, dx = 0;
    root.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; dx = 0; }, { passive: true });
    root.addEventListener("touchmove", function (e) { dx = e.touches[0].clientX - sx; }, { passive: true });
    root.addEventListener("touchend", function () {
      if (Math.abs(dx) > 45) { go(index + (dx < 0 ? 1 : -1)); resetTimer(); }
    });
  });

  /* ---------------- 8. EMI calculator ---------------- */
  function setupCalculator(root) {
    var amountNum = $("[data-emi-amount]", root);
    var amountRange = $("[data-range-amount]", root);
    var rateNum = $("[data-emi-rate]", root);
    var rateRange = $("[data-range-rate]", root);
    var tenureNum = $("[data-emi-tenure]", root);
    var tenureRange = $("[data-range-tenure]", root);
    if (!amountNum || !rateNum || !tenureNum) return;

    var outEmi = $("[data-out-emi]", root);
    var outInterest = $("[data-out-interest]", root);
    var outTotal = $("[data-out-total]", root);
    var outPrincipal = $("[data-out-principal]", root);
    var donutP = $("[data-donut-principal]", root);
    var donutI = $("[data-donut-interest]", root);
    var amortBody = $("[data-amort-body]", root.closest(".section") || document);
    var summary = $("[data-emi-summary]", root);

    var math = window.SobhakritaEMI || null;
    var summaryDefault = summary ? summary.textContent : "";
    if (summary) summary.setAttribute("aria-live", "polite");

    function fieldWrap(input) {
      return input ? input.closest(".calc-field") : null;
    }

    function clearFieldErrors() {
      [amountNum, rateNum, tenureNum].forEach(function (input) {
        if (!input) return;
        input.setAttribute("aria-invalid", "false");
        var wrap = fieldWrap(input);
        if (wrap) wrap.classList.remove("has-error");
      });
    }

    function showFieldErrors(errors) {
      clearFieldErrors();
      var firstMessage = "";
      var map = { principal: amountNum, annualRate: rateNum, years: tenureNum };
      Object.keys(errors).forEach(function (key) {
        var input = map[key];
        if (!input) return;
        input.setAttribute("aria-invalid", "true");
        var wrap = fieldWrap(input);
        if (wrap) wrap.classList.add("has-error");
        if (!firstMessage) firstMessage = errors[key];
      });
      return firstMessage;
    }

    function formatMoney(value) {
      if (!isFinite(value)) return "—";
      return formatINR(value);
    }

    function clearOutputs(message) {
      if (outEmi) outEmi.innerHTML = "— <small>/ month</small>";
      if (outPrincipal) outPrincipal.textContent = "—";
      if (outInterest) outInterest.textContent = "—";
      if (outTotal) outTotal.textContent = "—";
      if (summary) summary.textContent = message || "Enter a valid loan amount, rate and tenure to see your EMI.";
      if (amortBody) amortBody.innerHTML = '<tr><td colspan="4">Enter valid values to generate the schedule.</td></tr>';
      if (donutP && donutI) {
        donutP.setAttribute("stroke-dasharray", "0 264");
        donutI.setAttribute("stroke-dasharray", "264 264");
        donutI.setAttribute("stroke-dashoffset", "0");
      }
    }

    // Sync a number input with a range input
    function pair(num, range, onChange) {
      if (!range) return;
      function clampToRange(value) {
        var min = parseFloat(range.min);
        var max = parseFloat(range.max);
        if (!isFinite(min)) min = -Infinity;
        if (!isFinite(max)) max = Infinity;
        return Math.min(Math.max(value, min), max);
      }
      range.addEventListener("input", function () {
        num.value = range.value;
        num.setAttribute("aria-invalid", "false");
        var wrap = fieldWrap(num);
        if (wrap) wrap.classList.remove("has-error");
        paint(range);
        onChange();
      });
      num.addEventListener("input", function () {
        var v = parseFloat(num.value);
        if (!isNaN(v)) {
          range.value = clampToRange(v);
          paint(range);
        }
        onChange();
      });
      num.addEventListener("blur", function () {
        var min = parseFloat(num.min), max = parseFloat(num.max);
        var v = parseFloat(num.value);
        if (isNaN(v)) v = parseFloat(range.value);
        if (!isFinite(v)) v = min;
        v = Math.min(Math.max(v, min), max);
        num.value = v;
        range.value = v;
        paint(range);
        onChange();
      });
    }

    function paint(range) {
      var min = parseFloat(range.min);
      var max = parseFloat(range.max);
      var value = parseFloat(range.value);
      if (!isFinite(min) || !isFinite(max) || max === min) return;
      var pct = ((value - min) / (max - min)) * 100;
      range.style.setProperty("--fill", Math.max(0, Math.min(100, pct)) + "%");
    }

    function render(loan) {
      if (outEmi) outEmi.innerHTML = formatMoney(loan.emiRounded) + " <small>/ month</small>";
      if (outInterest) outInterest.textContent = formatMoney(loan.interest);
      if (outTotal) outTotal.textContent = formatMoney(loan.total);
      if (outPrincipal) outPrincipal.textContent = formatMoney(loan.principal);
      if (summary) {
        summary.textContent = "For a loan of " + formatMoney(loan.principal) + " at " + loan.annualRate + "% p.a. for " +
          loan.years + " year" + (loan.years === 1 ? "" : "s") + ", your EMI is " + formatMoney(loan.emiRounded) +
          ". Amounts are rounded to the nearest rupee.";
      }

      if (donutP && donutI) {
        var C = 2 * Math.PI * 42;
        var pPct = loan.total > 0 ? loan.principal / loan.total : 1;
        donutP.setAttribute("stroke-dasharray", (pPct * C) + " " + C);
        donutI.setAttribute("stroke-dasharray", ((1 - pPct) * C) + " " + C);
        donutI.setAttribute("stroke-dashoffset", (-pPct * C).toFixed(2));
      }
    }

    function renderAmortisation(loan) {
      if (!amortBody) return;
      amortBody.innerHTML = "";
      var balance = loan.principal;
      var r = loan.monthlyRate;
      var rows = Math.min(Math.ceil(loan.months / 12), 50);
      for (var y = 1; y <= rows && balance > 0.5; y++) {
        var yearInterest = 0, yearPrincipal = 0;
        for (var m = 0; m < 12 && balance > 0.5; m++) {
          var intPart = r === 0 ? 0 : balance * r;
          var prinPart = loan.emi - intPart;
          if (prinPart > balance) prinPart = balance;
          yearInterest += intPart;
          yearPrincipal += prinPart;
          balance -= prinPart;
        }
        var tr = document.createElement("tr");
        tr.innerHTML = "<td><b>Year " + y + "</b></td><td>" + formatMoney(yearPrincipal) +
          "</td><td>" + formatMoney(yearInterest) + "</td><td>" + formatMoney(Math.max(balance, 0)) + "</td>";
        amortBody.appendChild(tr);
      }
      if (!amortBody.children.length) {
        amortBody.innerHTML = '<tr><td colspan="4">No schedule is available for these values.</td></tr>';
      }
    }

    function compute() {
      if (!math) {
        clearOutputs("The calculator could not load. Please refresh the page.");
        return;
      }
      var parsed = math.validateInputs({
        principal: amountNum.value,
        annualRate: rateNum.value,
        years: tenureNum.value
      });
      if (!parsed.ok) {
        var message = showFieldErrors(parsed.errors);
        clearOutputs(message);
        return;
      }
      clearFieldErrors();
      var loan;
      try {
        loan = math.computeLoan({
          principal: parsed.principal,
          annualRate: parsed.annualRate,
          years: parsed.years
        });
      } catch (error) {
        clearOutputs(error.message || "The loan inputs produced an invalid EMI.");
        return;
      }
      render(loan);
      renderAmortisation(loan);
    }

    pair(amountNum, amountRange, compute);
    pair(rateNum, rateRange, compute);
    pair(tenureNum, tenureRange, compute);
    if (amountRange) paint(amountRange);
    if (rateRange) paint(rateRange);
    if (tenureRange) paint(tenureRange);
    compute();

    // Loan-type presets on the full calculator page
    $$("[data-loan-tab]", root.closest(".section") || document).forEach(function (tab) {
      tab.addEventListener("click", function () {
        $$("[data-loan-tab]", tab.closest(".loan-tabs")).forEach(function (t) {
          t.classList.remove("is-active");
          t.setAttribute("aria-pressed", "false");
        });
        tab.classList.add("is-active");
        tab.setAttribute("aria-pressed", "true");

        var amount = parseFloat(tab.getAttribute("data-amount"));
        var rate = parseFloat(tab.getAttribute("data-rate"));
        var tenure = parseFloat(tab.getAttribute("data-tenure"));
        var maxAmount = parseFloat(tab.getAttribute("data-max-amount") || amount);
        var maxTenure = parseFloat(tab.getAttribute("data-max-tenure") || tenure);

        [amountNum, amountRange].forEach(function (el) {
          if (!el) return;
          el.max = maxAmount;
          el.value = amount;
        });
        [tenureNum, tenureRange].forEach(function (el) {
          if (!el) return;
          el.max = maxTenure;
          el.value = tenure;
        });
        [rateNum, rateRange].forEach(function (el) {
          if (!el) return;
          el.value = rate;
        });
        if (amountRange) paint(amountRange);
        if (rateRange) paint(rateRange);
        if (tenureRange) paint(tenureRange);
        compute();
      });
    });
  }

  $$("[data-calc]").forEach(setupCalculator);

  /* ---------------- 9. Forms ---------------- */
  function validateField(field) {
    var input = field.querySelector("input, select, textarea");
    if (!input) return true;
    var wrap = input.closest(".field") || field;
    var value = (input.value || "").trim();
    var ok = true;
    var msg = "";

    if (input.required && !value) {
      ok = false;
      msg = "This field is required.";
    } else if (value) {
      if (input.type === "email" && !/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(value)) {
        ok = false; msg = "Enter a valid email address.";
      }
      if (input.type === "url" && !/^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(value)) {
        ok = false; msg = "Enter a full URL starting with http:// or https://.";
      }
      if (input.type === "date" && input.min && value < input.min) {
        ok = false; msg = "Choose today or a future date.";
      }
      if (input.type === "tel") {
        var digits = value.replace(/\D/g, "").replace(/^91/, "").replace(/^0/, "");
        if (!/^[6-9]\d{9}$/.test(digits)) { ok = false; msg = "Enter a valid 10-digit Indian mobile number."; }
      }
      if (input.type === "number") {
        var num = parseFloat(value);
        if (input.min !== "" && num < parseFloat(input.min)) { ok = false; msg = "Minimum is " + input.min + "."; }
        if (input.max !== "" && num > parseFloat(input.max)) { ok = false; msg = "Maximum is " + input.max + "."; }
      }
    }
    if (input.type === "checkbox" && input.required && !input.checked) {
      ok = false; msg = "Please tick this box to continue.";
    }

    wrap.classList.toggle("has-error", !ok);
    var err = wrap.querySelector(".field-error");
    if (err) err.textContent = msg || "Please check this field.";
    input.setAttribute("aria-invalid", ok ? "false" : "true");
    return ok;
  }

  function resumeFilePayload(file) {
    return file.arrayBuffer().then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      var binary = "";
      for (var offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 0x8000));
      }
      return { filename: file.name, size: file.size, content: btoa(binary) };
    });
  }

  function initializeResumeDrop(zone) {
    var input = zone.querySelector("[data-resume-file]");
    var field = zone.closest(".field");
    var error = field && field.querySelector(".field-error");
    var filename = zone.querySelector("[data-resume-file-name]");
    if (!input) return;

    function validateFile(file) {
      var extension = file && /\.([^.]+)$/.exec(file.name);
      var allowed = extension && /^(pdf|doc|docx)$/i.test(extension[1]);
      if (!file || !allowed || file.size > 5 * 1024 * 1024) {
        if (input) input.value = "";
        if (field) field.classList.add("has-error");
        if (error) error.textContent = !allowed ? "Choose a PDF, DOC, or DOCX file." : "The CV must be 5 MB or smaller.";
        if (filename) filename.textContent = "";
        return false;
      }
      if (field) field.classList.remove("has-error");
      if (error) error.textContent = "";
      if (filename) filename.textContent = file.name + " (" + (file.size / (1024 * 1024)).toFixed(2) + " MB)";
      return true;
    }

    input.addEventListener("change", function () {
      if (input.files && input.files[0]) validateFile(input.files[0]);
    });
    ["dragenter", "dragover"].forEach(function (eventName) {
      zone.addEventListener(eventName, function (event) {
        event.preventDefault();
        zone.classList.add("is-dragover");
      });
    });
    ["dragleave", "dragend"].forEach(function (eventName) {
      zone.addEventListener(eventName, function () { zone.classList.remove("is-dragover"); });
    });
    zone.addEventListener("drop", function (event) {
      event.preventDefault();
      zone.classList.remove("is-dragover");
      var files = event.dataTransfer && event.dataTransfer.files;
      if (!files || files.length !== 1 || !validateFile(files[0])) {
        if (files && files.length > 1 && error) error.textContent = "Attach one CV file at a time.";
        return;
      }
      var transfer = new DataTransfer();
      transfer.items.add(files[0]);
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  $$ ("[data-resume-drop]").forEach(initializeResumeDrop);

  // The public Careers page uses the same vacancy register that HR manages in the ATS.
  var careerJobSelect = document.querySelector("[data-career-job-select]");
  if (careerJobSelect) {
    fetch("/api/careers?action=jobs", { credentials: "same-origin" })
      .then(function (response) { return response.json().then(function (body) { if (!response.ok || !body.ok) throw new Error(body.error || "Could not load vacancies."); return body; }); })
      .then(function (body) {
        var current = new URLSearchParams(window.location.search).get("jobId") || "";
        careerJobSelect.innerHTML = '<option value="">Select a published job</option>' + (body.jobs || []).map(function (job) {
          var option = document.createElement('option'); option.value = String(Number(job.id)); option.textContent = job.title + ' — ' + (job.location || 'Location to be discussed'); return option.outerHTML;
        }).join("");
        if (current && Array.from(careerJobSelect.options).some(function (option) { return option.value === current; })) careerJobSelect.value = current;
        if (!(body.jobs || []).length) careerJobSelect.innerHTML = '<option value="">No published vacancies currently</option>';
      })
      .catch(function () { careerJobSelect.innerHTML = '<option value="">Vacancies temporarily unavailable — refresh to retry</option>'; });
  }

  $$("[data-lead-form]").forEach(function (form) {
    var fields = $$(".field, .check-field", form);
    fields.forEach(function (field) {
      var input = field.querySelector("input, select, textarea");
      if (input) {
        input.addEventListener("blur", function () { validateField(field); });
        input.addEventListener("input", function () {
          if (field.classList.contains("has-error")) validateField(field);
        });
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = true;
      var firstBad = null;
      fields.forEach(function (field) {
        var valid = validateField(field);
        if (!valid && !firstBad) firstBad = field;
        ok = ok && valid;
      });

      if (!ok) {
        if (firstBad) {
          firstBad.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
          var i = firstBad.querySelector("input, select, textarea");
          if (i) i.focus({ preventScroll: true });
        }
        return;
      }

      // Honeypot check
      var hp = form.querySelector("[name='company_website']");
      if (hp && hp.value) return;

      // Career applications use the ATS endpoint and send the resume as a real multipart file.
      if (form.dataset.leadForm === "careers") {
        var careerButton = form.querySelector("[type='submit']");
        var careerError = form.querySelector("[data-submit-error]");
        if (!careerError) { careerError = document.createElement("p"); careerError.className = "form-note form-submit-error"; careerError.setAttribute("data-submit-error", ""); careerError.setAttribute("role", "alert"); form.insertBefore(careerError, careerButton); }
        careerError.textContent = "";
        if (careerButton) { careerButton.disabled = true; careerButton.dataset.label = careerButton.innerHTML; careerButton.innerHTML = "Submitting application…"; }
        var careerData = new FormData(form);
        careerData.set("action", "apply");
        var careerFirstName = String(careerData.get("firstName") || "").trim();
        var careerLastName = String(careerData.get("lastName") || "").trim();
        careerData.set("firstName", careerFirstName);
        careerData.set("lastName", careerLastName);
        careerData.set("fullName", [careerFirstName, careerLastName].filter(Boolean).join(" "));
        careerData.set("mobile", careerData.get("phone") || "");
        careerData.set("resumeLink", careerData.get("resume_link") || "");
        careerData.set("coverNote", careerData.get("cover_note") || "");
        fetch("/api/careers", { method: "POST", body: careerData, credentials: "same-origin" })
          .then(function (response) { return response.json().catch(function () { return {}; }).then(function (body) { if (!response.ok || !body.ok) { var message = body.error || "We could not submit your application. Please try again."; if (body.code === "OPEN_APPLICATION") message += " Application number: " + (body.applicationNumber || "") + "; job: " + (body.jobProfile || "") + "; stage: " + (body.stage || "") + "."; throw new Error(message); } return body; }); })
          .then(function (body) {
            var card = form.closest(".form-card") || form.parentElement;
            var success = card.querySelector(".form-success");
            var reference = success && success.querySelector("[data-application-reference]");
            if (reference) { reference.textContent = "Application number: " + body.applicationNumber + " · Job profile: " + body.jobProfile + ". Keep this reference for future enquiries."; reference.hidden = false; }
            form.style.display = "none";
            if (success) { success.classList.add("is-visible"); success.setAttribute("tabindex", "-1"); success.focus({ preventScroll: true }); success.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }); }
            form.reset();
            if (careerJobSelect) careerJobSelect.value = "";
            var fileLabel = form.querySelector("[data-resume-file-name]"); if (fileLabel) fileLabel.textContent = "";
          })
          .catch(function (error) { careerError.textContent = error.message || "We could not submit your application. Please try again."; })
          .finally(function () { if (careerButton) { careerButton.disabled = false; careerButton.innerHTML = careerButton.dataset.label; } });
        return;
      }

      var btn = form.querySelector("[type='submit']");
      if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.innerHTML = "Sending…"; }
      var submitError = form.querySelector("[data-submit-error]");
      if (!submitError) {
        submitError = document.createElement("p");
        submitError.className = "form-note form-submit-error";
        submitError.setAttribute("data-submit-error", "");
        submitError.setAttribute("role", "alert");
        if (btn) form.insertBefore(submitError, btn);
        else form.appendChild(submitError);
      }
      submitError.textContent = "";

      var requestId = form.dataset.requestId || ((window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2)));
      form.dataset.requestId = requestId;
      var formFields = {};
      new FormData(form).forEach(function (value, name) {
        if (typeof value === "string") formFields[name] = value;
      });
      // Preserve campaign attribution from the landing URL for source analytics.
      // Only attribution parameters/referrer are added; no customer form values are changed.
      var attributionParams = new URLSearchParams(window.location.search || "");
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"].forEach(function (key) {
        var value = attributionParams.get(key);
        if (value) formFields[key] = value.slice(0, 160);
      });
      if (!formFields.referrer && document.referrer) formFields.referrer = document.referrer.slice(0, 500);
      var fileInput = form.querySelector("[data-resume-file]");
      var selectedFile = fileInput && fileInput.files && fileInput.files[0];
      var attachmentPromise = selectedFile ? resumeFilePayload(selectedFile) : Promise.resolve(null);

      attachmentPromise.then(function (attachment) {
        return fetch("/api/forms/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            formType: form.dataset.leadForm,
            type: form.dataset.applicationType || (form.dataset.leadForm === "application" || form.dataset.leadForm === "callback" ? "loan" : form.dataset.leadForm === "insuranceApplication" ? "insurance" : "other"),
            requestId: requestId,
            page: window.location.pathname,
            fields: formFields,
            attachment: attachment
          })
        });
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) {
          if (!response.ok || !body.ok || (!body.persisted && !body.emailSent)) {
            throw new Error(body.error || "We could not submit your request. Please try again or contact us by phone or email.");
          }

          var card = form.closest(".form-card") || form.parentElement;
          var success = card.querySelector(".form-success");
          form.style.display = "none";
          if (success) {
            var reference = success.querySelector("[data-application-reference]");
            if (reference) {
              if (body.applicationNumber) {
                var currentStatus = body.status || "Received";
                reference.textContent = "Application submitted successfully. Application number: " + body.applicationNumber + ". Current status: " + currentStatus + ". " + (body.smsSent ? "We have sent your application number and status to your registered mobile number." : "Please keep this application number for status enquiries. Mobile SMS confirmation is not available until the SMS gateway is configured.");
                reference.hidden = false;
              } else {
                reference.hidden = true;
              }
            }
            success.classList.add("is-visible");
            success.setAttribute("tabindex", "-1");
            success.focus({ preventScroll: true });
            success.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
          }
          form.reset();
          delete form.dataset.requestId;
        });
      }).catch(function (error) {
        submitError.textContent = error.message || "We could not submit your request. Please try again or contact us by phone or email.";
      }).finally(function () {
        if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
      });
    });
  });

  /* ---------------- 10. Current year ---------------- */
  $$("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------------- 11. Copy / print helpers ---------------- */
  $$("[data-print]").forEach(function (btn) {
    btn.addEventListener("click", function () { window.print(); });
  });

  /* ---------------- 12. Prefill loan type on apply page ---------------- */
  var params = new URLSearchParams(window.location.search);
  var loanParam = params.get("loan");
  if (loanParam) {
    var sel = document.getElementById("loanType");
    if (sel) {
      var opt = Array.prototype.find.call(sel.options, function (o) {
        return o.value.toLowerCase() === loanParam.toLowerCase();
      });
      if (opt) sel.value = opt.value;
    }
  }

  /* ---------------- 13. Careers: prefill role from listing link ---------------- */
  $$("[data-role]").forEach(function (link) {
    link.addEventListener("click", function () {
      var roleSelect = document.getElementById("crRole");
      if (!roleSelect) return;
      var wanted = link.getAttribute("data-role").toLowerCase();
      var match = Array.prototype.find.call(roleSelect.options, function (o) {
        return o.value.toLowerCase() === wanted || o.text.toLowerCase() === wanted;
      });
      if (match) {
        roleSelect.value = match.value;
        roleSelect.classList.remove("is-invalid");
        var field = roleSelect.closest(".field");
        if (field) field.classList.remove("has-error");
      }
    });
  });

  /* ---------------- 14. Date inputs cannot be in the past ---------------- */
  $$('input[type="date"]').forEach(function (input) {
    if (input.min) return;
    var now = new Date();
    var iso = now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-" +
      String(now.getDate()).padStart(2, "0");
    input.min = iso;
  });

  /* ---------------- 15. Partner logo marquee pause toggle ---------------- */
  $$('[data-marquee]').forEach(function (marquee) {
    var toggle = marquee.parentElement && marquee.parentElement.querySelector('[data-marquee-toggle]');
    if (!toggle) return;
    var track = marquee.querySelector('.logo-track');
    if (!track) return;
    var label = toggle.querySelector('span');
    var icon = toggle.querySelector('use');
    var paused = false;

    function setPaused(next) {
      paused = next;
      track.classList.toggle('is-paused', paused);
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.setAttribute('aria-label', paused ? 'Resume partner logo scroll' : 'Pause partner logo scroll');
      if (label) label.textContent = paused ? 'Play' : 'Pause';
      if (icon) icon.setAttribute('href', paused ? '#i-play' : '#i-pause');
    }

    toggle.addEventListener('click', function () { setPaused(!paused); });

    // Respect the visitor's reduced-motion preference.
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPaused(true);
    }
  });

  /* ---------------- 16. Accessible image-card journey carousel ---------------- */
  document.querySelectorAll('[data-journey-slider]').forEach(function (slider) {
    var viewport = slider.querySelector('[data-journey-viewport]');
    var track = slider.querySelector('[data-journey-track]');
    var cards = track ? Array.prototype.slice.call(track.querySelectorAll('.journey-visual-card')) : [];
    var prev = slider.querySelector('[data-journey-prev]');
    var next = slider.querySelector('[data-journey-next]');
    var current = slider.querySelector('[data-journey-current]');
    var total = slider.querySelector('[data-journey-total]');
    var dotsHost = slider.querySelector('[data-journey-dots]');
    if (!viewport || !track || !cards.length || !prev || !next || !dotsHost) return;
    var activePage = 0;
    var pageOffsets = [];
    var dots = [];
    function visibleCount() {
      if (window.matchMedia && window.matchMedia('(max-width: 600px)').matches) return 1;
      if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) return 2;
      return 3;
    }
    function rebuildPages(keepPosition) {
      var oldPage = activePage;
      var count = visibleCount();
      var pages = Math.ceil(cards.length / count);
      pageOffsets = [];
      for (var p = 0; p < pages; p++) {
        var firstIndex = p * count;
        if (p === pages - 1) firstIndex = Math.max(0, cards.length - count);
        pageOffsets.push(Math.max(0, cards[firstIndex].offsetLeft));
      }
      dotsHost.textContent = '';
      dots = pageOffsets.map(function (_, index) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'journey-slider-dot';
        dot.setAttribute('aria-label', 'Show journey group ' + String(index + 1).padStart(2, '0'));
        dot.addEventListener('click', function () { goTo(index); });
        dotsHost.appendChild(dot);
        return dot;
      });
      if (total) total.textContent = String(pages).padStart(2, '0');
      goTo(keepPosition ? Math.min(oldPage, pages - 1) : 0, true);
    }
    function renderState() {
      if (current) current.textContent = String(activePage + 1).padStart(2, '0');
      prev.disabled = activePage === 0;
      next.disabled = activePage >= pageOffsets.length - 1;
      dots.forEach(function (dot, index) {
        if (index === activePage) dot.setAttribute('aria-current', 'step');
        else dot.removeAttribute('aria-current');
      });
    }
    function goTo(page, immediate) {
      if (!pageOffsets.length) return;
      activePage = Math.max(0, Math.min(pageOffsets.length - 1, page));
      viewport.scrollTo({ left: pageOffsets[activePage], behavior: immediate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth' });
      renderState();
    }
    function updateState() {
      if (!pageOffsets.length) return;
      var best = 0, distance = Infinity;
      pageOffsets.forEach(function (offset, index) {
        var nextDistance = Math.abs(viewport.scrollLeft - offset);
        if (nextDistance < distance) { distance = nextDistance; best = index; }
      });
      activePage = best;
      renderState();
    }
    prev.addEventListener('click', function () { goTo(activePage - 1); });
    next.addEventListener('click', function () { goTo(activePage + 1); });
    viewport.addEventListener('scroll', updateState, { passive: true });
    viewport.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') { event.preventDefault(); goTo(activePage + 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); goTo(activePage - 1); }
    });
    var resizeFrame;
    window.addEventListener('resize', function () {
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(function () { rebuildPages(true); });
    });
    rebuildPages(false);
  });

  })();
