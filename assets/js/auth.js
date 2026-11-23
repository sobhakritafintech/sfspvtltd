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
  var currentType = "customer";

  var copy = {
    customer: {
      title: "Welcome Back",
      subtitle: "Sign in to manage your applications and support requests.",
      hint: "Customer account",
      submit: "Secure Sign In"
    },
    employee: {
      title: "Employee Sign In",
      subtitle: "Access the staff workspace for applications, documents and customer queries.",
      hint: "",
      submit: "Sign in to workspace"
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
    if (loginModeHint) {
      loginModeHint.textContent = details.hint || "";
      loginModeHint.hidden = !details.hint;
    }
    if (submitLabel) submitLabel.textContent = details.submit;
    if (staffNote) staffNote.hidden = currentType !== "employee";
    if (signupDivider) signupDivider.hidden = currentType === "employee";
    if (signupSwitch) signupSwitch.hidden = currentType === "employee";
    if (currentType === "employee") setError(loginError, "");
  }

  function showPanel(panel) {
    var showLogin = panel === "login";
    loginPanel.hidden = !showLogin;
    signupPanel.hidden = showLogin;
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

  /* ---------- Forgot password helper ---------- */
  if (helpToggle && forgotPanel) {
    helpToggle.addEventListener("click", function () {
      var open = forgotPanel.hidden;
      forgotPanel.hidden = !open;
      helpToggle.setAttribute("aria-expanded", open ? "true" : "false");
      helpToggle.textContent = open ? "Hide help" : "Forgot password?";
    });
  }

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
  if (params.get("mode") === "signup" || window.location.hash === "#signup") {
    setType("customer", false);
    showPanel("signup");
  } else {
    setType(currentType, false);
  }
})();
