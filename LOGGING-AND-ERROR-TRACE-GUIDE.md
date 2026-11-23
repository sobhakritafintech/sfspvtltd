# Logging and Error Tracing Guide

This update adds structured JSON logs to the Node.js application and browser diagnostics to the shared customer/employee/admin portal script.

## Where to look

- **Local Node.js terminal:** start with `npm start` and watch the terminal output.
- **GoDaddy hosting:** open the Node.js application logs in the hosting control panel. The exact menu label varies by hosting plan.
- **Browser errors:** open Chrome DevTools (`F12`) → **Console**. Look for `[SOBHAKRITA][browser.error]`, `[SOBHAKRITA][browser.unhandledrejection]`, or `[SOBHAKRITA][api.request.failed]`.
- **Network request:** DevTools → **Network** → select the failed `/api/...` request. Copy the response header `X-Request-ID` and search for the same ID in server logs.

## What a server log entry tells you

Each JSON line contains a timestamp, severity, event, and—when relevant—`requestId`, HTTP method, route, status code, duration, error code, message, and stack trace. Typical event names include:

- `http.request.started` / `http.request.completed`: route, status and request duration.
- `node_api.handler.started` / `node_api.handler.failed`: secure portal/API handler and error details.
- `http.route.failed`: an unexpected rejection in a website API route.
- `banners.manifest.failed`, `forms.persistence.failed`, `applications.status_lookup.failed`: named subsystem errors.

## Recommended troubleshooting steps

1. Reproduce the issue once.
2. Copy the browser Console error and note the failed Network request's `X-Request-ID`.
3. Search the server logs for that request ID.
4. Share the timestamp, event name, route, status, error code and stack trace. Redact passwords, session cookies, access tokens, applicant identifiers and other customer data first.

The logger deliberately does not record request bodies, passwords, session cookies or full customer/application payloads. Do not add sensitive data to logger fields.

## Download/merge note

The diagnostic package omits local `.env` and `api/private-config.php` files so private credentials are not redistributed. Keep your existing local copies; they are not meant to be replaced by the package. `.env.example` and `api/private-config.example.php` remain available as templates.
