/* Sobhakrita portal authentication
   Handles the customer/employee tabs, sign-up switch and the /api/auth calls.
   The card markup lives in src/pages/login.html (built to /login.html). */
(function () {
  "use strict";

  var loginPanel = document.getElementById("loginPanel");
  var signupPanel = document.getElementById("signupPanel");
  var loginForm = document.getElementById("loginForm");
  var signupForm = document.getElementById("signupForm");
  if (!loginPanel || !loginForm) return;

  var REMEMBER_KEY = "sfs.auth.remember";
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-auth-tab]"));
  var accountTypeInput = loginForm.querySelector('input[name="accountType"]');
  var authTitle = document.getElementById("authTitle");
  var authSubtitle = document.getElementById("authSubtitle");
  var loginModeHint = document.getElementById("loginModeHint");
  var staffNote = document.getElementById("staffNote");
  var signupDivider = document.getElementById("signupDivider");
  var signupSwitch = document.getElementById("signupSwitch");
  var loginError = document.getElementById("loginError");
  var signupError = document.getElementById("signupError");
  var submitLabel = loginForm.querySelector("[data-submit-label]");
  var loginSubmit = document.getElementById("loginSubmit");
  var signupSubmit = document.getElementById("signupSubmit");
  var forgotPanel = document.getElementById("forgotPanel");
  var helpToggle = document.querySelector("[data-toggle-help]");
  var recoveryReturnFocus = null;
  // Keep the modal directly under <body>; otherwise a transformed/stacked auth card
  // can place the backdrop above the dialog and make the dialog appear blurred too.
  if (forgotPanel && document.body && forgotPanel.parentElement !== document.body) {
    document.body.appendChild(forgotPanel);
  }
  var currentType = "customer";
  var authCopyEyebrow = document.getElementById("authCopyEyebrow");
  var authCopyHeading = document.getElementById("authCopyHeading");
  var authCopyLead = document.getElementById("authCopyLead");
  var authCopyTrust = document.getElementById("authCopyTrust");
  var authPointTitles = [1, 2, 3].map(function (n) { return document.getElementById("authPointTitle" + n); });
  var authPointTexts = [1, 2, 3].map(function (n) { return document.getElementById("authPointText" + n); });

  var copy = {
    customer: {
      title: "Welcome Back",
      subtitle: "Sign in to manage your applications and support requests.",
      hint: "Customer account",
      submit: "Secure Sign In",
      eyebrow: "Secure account access",
      heading: "Your loan journey, <em>safely</em> in one place.",
      lead: "Sign in to follow every application, share documents securely and speak to your Sobhakrita advisor — from first enquiry to final disbursal.",
      points: [
        ["Live application status", "See exactly where each loan or insurance request stands."],
        ["Documents in one vault", "Upload and track requested documents without email chains."],
        ["Private advisor support", "Ask questions and keep the full conversation in your account."]
      ],
      trust: "Bank-grade encryption. Your documents and conversations stay private to your account."
    },
    employee: {
      title: "Employee Sign In",
      subtitle: "Access the staff workspace for applications, documents and customer queries.",
      hint: "",
      submit: "Sign in to workspace",
      eyebrow: "To our Sobhakrita team",
      heading: "Together, we make every <em>promise</em> matter.",
      lead: "Every customer brings a goal, a hope and a story. Thank you for being part of the team that listens with care, works with integrity and helps make their next step possible.",
      points: [
        ["Lead with care", "Treat every customer with patience, respect and a personal touch."],
        ["Make every step count", "Keep applications, documents and follow-ups accurate and moving."],
        ["Protect the trust placed in us", "Use customer information responsibly and follow secure work practices."]
      ],
      trust: "Our promise: act with integrity, protect customer privacy and help every customer move forward."
    }
  };

  function setError(node, message) {
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("is-visible", Boolean(message));
  }

  function setBusy(button, busy, busyText) {
    if (!button) return;
    var label = button.querySelector("[data-submit-label]");
    button.disabled = busy;
    button.setAttribute("aria-busy", busy ? "true" : "false");
    if (label) {
      if (busy) {
        label.dataset.idleText = label.dataset.idleText || label.textContent;
        label.textContent = busyText;
      } else if (label.dataset.idleText) {
        label.textContent = label.dataset.idleText;
      }
    }
  }

  function setType(type, focusTab) {
    currentType = type === "employee" ? "employee" : "customer";
    var details = copy[currentType];
    if (accountTypeInput) accountTypeInput.value = currentType;
    tabs.forEach(function (tab) {
      var selected = tab.getAttribute("data-auth-tab") === currentType;
      tab.setAttribute("aria-pressed", selected ? "true" : "false");
      if (selected && focusTab) tab.focus();
    });
    if (authTitle) authTitle.textContent = details.title;
    if (authSubtitle) authSubtitle.textContent = details.subtitle;
    if (authCopyEyebrow) authCopyEyebrow.textContent = details.eyebrow;
    if (authCopyHeading) authCopyHeading.innerHTML = details.heading;
    if (authCopyLead) authCopyLead.textContent = details.lead;
    if (authCopyTrust) authCopyTrust.textContent = details.trust;
    details.points.forEach(function (point, index) {
      if (authPointTitles[index]) authPointTitles[index].textContent = point[0];
      if (authPointTexts[index]) authPointTexts[index].textContent = point[1];
    });
    if (loginModeHint) {
      loginModeHint.textContent = details.hint || "";
      loginModeHint.hidden = !details.hint;
    }
    if (submitLabel) submitLabel.textContent = details.submit;
    if (staffNote) staffNote.hidden = currentType !== "employee";
    if (signupDivider) signupDivider.hidden = currentType === "employee";
    if (signupSwitch) signupSwitch.hidden = currentType === "employee";
    if (currentType === "employee") setError(loginError, "");
    setGoogleVisibility();
  }

  function showPanel(panel) {
    var showLogin = panel === "login";
    loginPanel.hidden = !showLogin;
    signupPanel.hidden = showLogin;
    setGoogleVisibility();
    setError(showLogin ? signupError : loginError, "");
    var heading = showLogin ? authTitle : signupPanel.querySelector("h2");
    if (heading) heading.focus({ preventScroll: true });
    var target = showLogin ? loginForm.querySelector("input:not([type=hidden])") : signupForm.querySelector("input:not([type=hidden])");
    if (target) target.focus({ preventScroll: true });
    var params = new URLSearchParams(window.location.search);
    if (showLogin) params.delete("mode");
    else params.set("mode", "signup");
    var next = window.location.pathname + (params.toString() ? "?" + params.toString() : "");
    try { window.history.replaceState(null, "", next); } catch (e) { /* file:// */ }
  }

  /* ---------- Tabs ---------- */
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      showPanel("login");
      setType(tab.getAttribute("data-auth-tab"), false);
    });
  });

  /* ---------- Sign in / sign up switch ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-auth-mode]"), function (button) {
    button.addEventListener("click", function () {
      var mode = button.getAttribute("data-auth-mode");
      if (mode === "signup") {
        setType("customer", false);
        showPanel("signup");
      } else {
        showPanel("login");
      }
    });
  });

  /* ---------- Password visibility ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-toggle-password]"), function (button) {
    button.addEventListener("click", function () {
      var input = button.closest(".auth-input").querySelector("input");
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      button.setAttribute("aria-pressed", show ? "true" : "false");
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      var open = button.querySelector(".eye-open");
      var off = button.querySelector(".eye-off");
      if (open) open.hidden = show;
      if (off) off.hidden = !show;
    });
  });

  /* ---------- Secure forgot-password recovery ---------- */
  var recoveryStartForm = document.getElementById("recoveryStartForm");
  var recoveryVerifyStep = document.getElementById("recoveryVerifyStep");
  var recoveryResetStep = document.getElementById("recoveryResetStep");
  var recoveryError = document.getElementById("recoveryError");
  var recoveryState = { challengeId: "", resetToken: "", timer: null, seconds: 300 };
  var recoveryPasswordInput = document.getElementById("recoveryNewPassword");
  var recoveryOtpInput = document.getElementById("recoveryOtp");
  var recoveryOtpBoxes = document.getElementById("recoveryOtpBoxes");
  var recoveryOtpFill = document.getElementById("recoveryOtpFill");
  var recoveryOtpDigits = recoveryOtpBoxes ? Array.from(recoveryOtpBoxes.querySelectorAll("[data-otp-digit]")) : [];
  function syncRecoveryOtp(value) {
    var clean = String(value || "").replace(/\D/g, "").slice(0, 6);
    if (recoveryOtpInput) recoveryOtpInput.value = clean;
    recoveryOtpDigits.forEach(function (input, index) { input.value = clean[index] || ""; });
    if (recoveryOtpFill) recoveryOtpFill.style.width = (clean.length / 6 * 100) + "%";
    if (recoveryOtpBoxes) recoveryOtpBoxes.classList.remove("is-error", "is-ok");
    return clean;
  }
  recoveryOtpDigits.forEach(function (input, index) {
    input.addEventListener("input", function () {
      var raw = String(this.value || "");
      var digitsOnly = raw.replace(/\D/g, "");
      if (digitsOnly.length > 1) {
        var pasted = syncRecoveryOtp(digitsOnly);
        recoveryOtpDigits[Math.min(pasted.length, 5)].focus();
        return;
      }
      var digit = digitsOnly.slice(-1);
      this.value = digit;
      var combined = recoveryOtpDigits.map(function (el) { return el.value.replace(/\D/g, "").slice(-1); }).join("");
      syncRecoveryOtp(combined);
      if (digit && index < recoveryOtpDigits.length - 1) recoveryOtpDigits[index + 1].focus();
    });
    input.addEventListener("keydown", function (event) {
      if (event.key === "Backspace" && !this.value && index > 0) recoveryOtpDigits[index - 1].focus();
      if (event.key === "ArrowLeft" && index > 0) { event.preventDefault(); recoveryOtpDigits[index - 1].focus(); }
      if (event.key === "ArrowRight" && index < 5) { event.preventDefault(); recoveryOtpDigits[index + 1].focus(); }
    });
    input.addEventListener("paste", function (event) {
      var pasted = (event.clipboardData || window.clipboardData).getData("text");
      if (!pasted) return;
      event.preventDefault();
      var clean = syncRecoveryOtp(pasted);
      recoveryOtpDigits[Math.min(clean.length, 5)].focus();
    });
  });
  if (recoveryOtpInput) recoveryOtpInput.addEventListener("input", function () { syncRecoveryOtp(this.value); });
  var recoveryTogglePassword = document.getElementById("recoveryTogglePassword");
  if (recoveryTogglePassword && recoveryPasswordInput) recoveryTogglePassword.addEventListener("click", function () {
    var showing = recoveryPasswordInput.type === "password";
    recoveryPasswordInput.type = showing ? "text" : "password";
    this.textContent = showing ? "◎" : "◉";
    this.setAttribute("aria-label", showing ? "Hide password" : "Show password");
    this.setAttribute("aria-pressed", String(showing));
  });
  var recoveryStrengthFill = document.getElementById("recoveryStrengthFill");
  var recoveryStrengthText = document.getElementById("recoveryStrengthText");
  if (recoveryPasswordInput) recoveryPasswordInput.addEventListener("input", function () {
    var value = this.value;
    var checks = {
      length: value.length >= 12,
      upper: /[A-Z]/.test(value),
      lower: /[a-z]/.test(value),
      number: /[0-9]/.test(value),
      special: /[^A-Za-z0-9]/.test(value)
    };
    Object.keys(checks).forEach(function (key) {
      var rule = document.querySelector('#forgotPanel [data-rule="' + key + '"]');
      if (rule) rule.classList.toggle("valid", checks[key]);
    });
    var score = Object.keys(checks).filter(function (key) { return checks[key]; }).length;
    if (recoveryStrengthFill) {
      recoveryStrengthFill.style.width = (score * 20) + "%";
      recoveryStrengthFill.style.background = score <= 2 ? "#d94c4c" : score <= 3 ? "#d99a24" : "#188456";
    }
    if (recoveryStrengthText) recoveryStrengthText.textContent = !value ? "Enter a password" : score <= 2 ? "Weak" : score === 3 ? "Fair" : score === 4 ? "Strong" : "Very strong";
  });
  function recoveryMessage(message) { if (recoveryError) recoveryError.textContent = message || ""; }
  function recoveryCountdown() {
    var target = document.getElementById("recoveryCountdown");
    var resend = document.getElementById("recoveryResend");
    if (target) target.textContent = String(Math.floor(recoveryState.seconds / 60)).padStart(2,"0") + ":" + String(recoveryState.seconds % 60).padStart(2,"0");
    if (resend) resend.disabled = recoveryState.seconds > 240;
    if (recoveryState.seconds <= 0) { clearInterval(recoveryState.timer); recoveryState.timer = null; if (resend) { resend.disabled = false; resend.textContent = "Resend code"; } }
  }
  function startRecoveryTimer() { clearInterval(recoveryState.timer); recoveryState.seconds = 300; recoveryCountdown(); recoveryState.timer = setInterval(function(){ recoveryState.seconds = Math.max(0,recoveryState.seconds-1); recoveryCountdown(); },1000); }
  
  if (helpToggle && forgotPanel) helpToggle.addEventListener("click",function(){
    if (!forgotPanel.hidden) { closeRecovery(); return; }
    recoveryReturnFocus = helpToggle;
    forgotPanel.hidden=false;
    document.body.classList.add("auth-recovery-open");
    loginPanel.setAttribute("aria-hidden", "true");
    loginPanel.inert = true;
    helpToggle.setAttribute("aria-expanded","true"); helpToggle.textContent="Hide recovery";
    var identity=loginForm.querySelector('input[name="identity"]');var recoveryIdentity=document.getElementById("recoveryIdentity");if(recoveryIdentity&&identity&&identity.value)recoveryIdentity.value=identity.value;
    if(recoveryStartForm){recoveryStartForm.hidden=false;recoveryVerifyStep.hidden=true;recoveryResetStep.hidden=true;} recoveryMessage("");
    window.requestAnimationFrame(function(){ if (recoveryIdentity) recoveryIdentity.focus({preventScroll:true}); });
  });
  if (recoveryStartForm) recoveryStartForm.addEventListener("submit",async function(event){
    event.preventDefault(); recoveryMessage("");var identity=document.getElementById("recoveryIdentity").value.trim();if(!identity){recoveryMessage("Enter your registered email address.");return;}
    var button=document.getElementById("recoverySend"),sendingStatus=document.getElementById("recoverySendingStatus");setBusy(button,true,"Sending OTP…");if(sendingStatus){sendingStatus.textContent="Sending verification code to your registered email address…";sendingStatus.hidden=false;}
    try { var data=await authRequest({action:"forgot-password-start",accountType:currentType,identity:identity});recoveryState.challengeId=data.challengeId||"";syncRecoveryOtp("");recoveryStartForm.hidden=true;recoveryVerifyStep.hidden=false;recoveryResetStep.hidden=true;document.getElementById("recoverySentMessage").textContent=data.message||"If your account matches, a code has been sent.";startRecoveryTimer(); }
    catch(error){recoveryMessage(error.message);} finally{setBusy(button,false);if(sendingStatus)sendingStatus.hidden=true;}
  });
  var recoveryVerifyButton=document.getElementById("recoveryVerify");
  if(recoveryVerifyButton)recoveryVerifyButton.addEventListener("click",async function(){recoveryMessage("");var otp=document.getElementById("recoveryOtp").value.replace(/\D/g,"");if(otp.length!==6){recoveryMessage("Enter the six-digit code.");return;}setBusy(recoveryVerifyButton,true,"Verifying…");try{var data=await authRequest({action:"forgot-password-verify",challengeId:recoveryState.challengeId,otp:otp});recoveryState.resetToken=data.resetToken;clearInterval(recoveryState.timer);recoveryVerifyStep.hidden=true;recoveryResetStep.hidden=false;document.getElementById("recoveryNewPassword").focus();}catch(error){if(recoveryOtpBoxes){recoveryOtpBoxes.classList.remove("is-error");void recoveryOtpBoxes.offsetWidth;recoveryOtpBoxes.classList.add("is-error");}recoveryMessage(error.message);}finally{setBusy(recoveryVerifyButton,false);}});
  var recoveryResendButton=document.getElementById("recoveryResend");
  if(recoveryResendButton)recoveryResendButton.addEventListener("click",async function(){recoveryMessage("");setBusy(recoveryResendButton,true,"Sending…");try{var data=await authRequest({action:"forgot-password-resend",challengeId:recoveryState.challengeId});syncRecoveryOtp("");document.getElementById("recoverySentMessage").textContent=data.message||"A new code has been requested.";startRecoveryTimer();}catch(error){recoveryMessage(error.message);}finally{setBusy(recoveryResendButton,false);}});
  if(recoveryResetStep)recoveryResetStep.addEventListener("submit",async function(event){event.preventDefault();recoveryMessage("");var next=document.getElementById("recoveryNewPassword").value,confirm=document.getElementById("recoveryConfirmPassword").value;if(next.length<12){recoveryMessage("Use a password with at least 12 characters.");return;}if(next!==confirm){recoveryMessage("The passwords do not match.");return;}var button=document.getElementById("recoveryReset");setBusy(button,true,"Updating password…");try{await authRequest({action:"forgot-password-reset",resetToken:recoveryState.resetToken,newPassword:next});recoveryMessage("");if(loginError){loginError.textContent="Your password has been reset. Please sign in with your new password.";loginError.hidden=false;loginError.classList.remove("is-error");loginError.classList.add("is-success");}clearInterval(recoveryState.timer);closeRecovery();recoveryStartForm.reset();recoveryStartForm.hidden=false;recoveryVerifyStep.hidden=true;recoveryResetStep.hidden=true;loginForm.querySelector('input[name="password"]').value="";}catch(error){recoveryMessage(error.message);}finally{setBusy(button,false);}});
  function closeRecovery(){
    if(!forgotPanel||forgotPanel.hidden)return;
    clearInterval(recoveryState.timer);recoveryState.timer=null;syncRecoveryOtp("");forgotPanel.hidden=true;
    document.body.classList.remove("auth-recovery-open");
    loginPanel.removeAttribute("aria-hidden");loginPanel.inert=false;
    if(helpToggle){helpToggle.setAttribute("aria-expanded","false");helpToggle.textContent="Forgot password?";}
    recoveryMessage("");
    if(recoveryReturnFocus && typeof recoveryReturnFocus.focus === "function") recoveryReturnFocus.focus({preventScroll:true});
  }
  var recoveryBack=document.getElementById("recoveryBack");if(recoveryBack)recoveryBack.addEventListener("click",closeRecovery);
  var recoveryClose=document.getElementById("recoveryClose");if(recoveryClose)recoveryClose.addEventListener("click",closeRecovery);
  document.addEventListener("keydown",function(event){
    if(!forgotPanel||forgotPanel.hidden)return;
    if(event.key==="Escape"){event.preventDefault();closeRecovery();return;}
    if(event.key!=="Tab")return;
    var focusable=Array.prototype.slice.call(forgotPanel.querySelectorAll('button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')).filter(function(node){return !node.hidden && node.getClientRects().length;});
    if(!focusable.length){event.preventDefault();forgotPanel.focus();return;}
    var first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey && (document.activeElement===first || !forgotPanel.contains(document.activeElement))){event.preventDefault();last.focus();}
    else if(!event.shiftKey && (document.activeElement===last || !forgotPanel.contains(document.activeElement))){event.preventDefault();first.focus();}
  }, true);

  /* ---------- Remembered identity (never the password) ---------- */
  function readRemembered() {
    try {
      var raw = window.localStorage.getItem(REMEMBER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveRemembered(identity, type) {
    try {
      window.localStorage.setItem(REMEMBER_KEY, JSON.stringify({ identity: identity, accountType: type }));
    } catch (e) { /* storage disabled */ }
  }

  function clearRemembered() {
    try { window.localStorage.removeItem(REMEMBER_KEY); } catch (e) { /* storage disabled */ }
  }

  var remembered = readRemembered();
  if (remembered && remembered.identity) {
    var identityField = loginForm.querySelector('input[name="identity"]');
    var rememberBox = loginForm.querySelector('input[name="remember"]');
    if (identityField) identityField.value = remembered.identity;
    if (rememberBox) rememberBox.checked = true;
    if (remembered.accountType === "employee") setType("employee", false);
  }

  /* ---------- API ---------- */
  async function authRequest(payload) {
    var response;
    try {
      response = await fetch("/api/auth", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (networkError) {
      throw new Error("We could not reach the secure server. Check your connection and try again.");
    }
    var data = {};
    try { data = await response.json(); } catch (e) { /* non-JSON response */ }
    if (!response.ok || data.ok === false) {
      throw new Error(data.error || "The request could not be completed. Please try again.");
    }
    return data;
  }

  function friendly(value) {
    return String(value || "").trim();
  }

  /* ---------- Google customer sign-in and Google-assisted sign-up ---------- */
  var googleWrap = document.getElementById("googleCustomerSignIn");
  var googleButton = document.getElementById("googleSignInButton");
  var googleSignupWrap = document.getElementById("googleCustomerSignup");
  var googleSignupButton = document.getElementById("googleSignupButton");
  var googleReady = false;
  var googleSignInRendered = false;
  var googleSignupRendered = false;
  function renderVisibleGoogleButtons() {
    if (!googleReady || !window.google || !window.google.accounts || !window.google.accounts.id) return;
    if (googleButton && googleWrap && !googleWrap.hidden && !googleSignInRendered) {
      window.google.accounts.id.renderButton(googleButton, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "left", width: 280 });
      googleSignInRendered = true;
    }
    if (googleSignupButton && googleSignupWrap && !googleSignupWrap.hidden && !googleSignupRendered) {
      window.google.accounts.id.renderButton(googleSignupButton, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "left", width: 280 });
      googleSignupRendered = true;
    }
  }
  function setGoogleVisibility() {
    if (googleWrap) googleWrap.hidden = currentType !== "customer" || !loginPanel || loginPanel.hidden;
    if (googleSignupWrap) googleSignupWrap.hidden = currentType !== "customer" || !signupPanel || signupPanel.hidden;
    renderVisibleGoogleButtons();
  }
  setGoogleVisibility();
  async function initialiseGoogleSignIn() {
    if ((!googleButton || !googleWrap) && (!googleSignupButton || !googleSignupWrap)) return;
    try {
      var cfg = await fetch("/api/auth", { method: "GET", credentials: "same-origin", cache: "no-store" }).then(function(r){ return r.json(); });
      if (!cfg.googleClientId) { if(googleWrap)googleWrap.hidden=true;if(googleSignupWrap)googleSignupWrap.hidden=true;return; }
      var render = function(){
        if (!window.google || !window.google.accounts || !window.google.accounts.id) return false;
        window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: async function(response){
          var onSignup = !!(signupPanel && !signupPanel.hidden);
          if(onSignup){
            setError(signupError, "");
            try {
              var result = await authRequest({ action: "google-signup", credential: response.credential, termsAccepted: true, privacyAccepted: true });
              window.location.href = result.redirect || "/portal/customer.html";
            } catch(error){setError(signupError,error.message);}
          } else {
            setError(loginError, "");
            try { var result = await authRequest({ action: "google-signin", credential: response.credential }); window.location.href = result.redirect || "/portal/customer.html"; }
            catch (error) { setError(loginError, error.message); }
          }
        }});
        googleReady = true;
        renderVisibleGoogleButtons();
        return true;
      };
      if (render()) return;
      var script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";script.async=true;script.defer=true;script.onload=render;script.onerror=function(){if(googleWrap)googleWrap.hidden=true;if(googleSignupWrap)googleSignupWrap.hidden=true;};document.head.appendChild(script);
    } catch (error) { if(googleWrap)googleWrap.hidden=true;if(googleSignupWrap)googleSignupWrap.hidden=true; }
  }
  initialiseGoogleSignIn();

  /* ---------- Sign in ---------- */
  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    setError(loginError, "");
    if (!loginForm.reportValidity()) return;

    var identity = friendly(loginForm.querySelector('input[name="identity"]').value);
    var password = loginForm.querySelector('input[name="password"]').value;
    var remember = loginForm.querySelector('input[name="remember"]').checked;

    setBusy(loginSubmit, true, "Signing in…");
    try {
      var data = await authRequest({
        action: "login",
        accountType: currentType,
        identity: identity,
        password: password
      });
      if (remember) saveRemembered(identity, currentType);
      else clearRemembered();
      window.location.href = data.redirect || "/portal/customer.html";
    } catch (error) {
      setError(loginError, error.message);
      setBusy(loginSubmit, false);
      loginSubmit.focus();
    }
  });

  /* ---------- Sign up ---------- */
  if (signupForm) {
    signupForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      setError(signupError, "");
      if (!signupForm.reportValidity()) return;

      var password = signupForm.querySelector('input[name="password"]').value;
      if (password.length < 10) {
        setError(signupError, "Use a password with at least 10 characters.");
        return;
      }

      setBusy(signupSubmit, true, "Creating account…");
      try {
        var data = await authRequest({
          action: "register",
          name: friendly(signupForm.querySelector('input[name="name"]').value),
          phone: friendly(signupForm.querySelector('input[name="phone"]').value).replace(/\D/g, ""),
          email: friendly(signupForm.querySelector('input[name="email"]').value),
          password: password
        });
        window.location.href = data.redirect || "/portal/customer.html";
      } catch (error) {
        setError(signupError, error.message);
        setBusy(signupSubmit, false);
        signupSubmit.focus();
      }
    });
  }

  /* ---------- Deep links: ?mode=signup, ?type=employee ---------- */
  var params = new URLSearchParams(window.location.search);
  if (params.get("type") === "employee" || window.location.hash === "#employee") {
    setType("employee", false);
  }
  var adminResetToken = params.get("adminResetToken");
  if (adminResetToken && /^[a-f0-9]{64}$/i.test(adminResetToken)) { recoveryState.resetToken = adminResetToken; if (forgotPanel) forgotPanel.hidden = false; if (recoveryStartForm) recoveryStartForm.hidden = true; if (recoveryVerifyStep) recoveryVerifyStep.hidden = true; if (recoveryResetStep) recoveryResetStep.hidden = false; if (helpToggle) { helpToggle.setAttribute("aria-expanded", "true"); helpToggle.textContent = "Password reset"; } }
  if (params.get("mode") === "signup" || window.location.hash === "#signup") {
    setType("customer", false);
    showPanel("signup");
  } else {
    setType(currentType, false);
  }
})();
