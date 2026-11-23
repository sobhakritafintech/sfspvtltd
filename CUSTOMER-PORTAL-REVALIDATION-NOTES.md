# Customer portal revalidation and release notes

## Defects rechecked

- The supplied screenshot still shows the older four-card dashboard and the old recent-application row with its View button displaced below the row. The current source renders five metric cards and uses a dedicated action column. The portal asset query versions have therefore been advanced to `20261120d` so browsers and intermediate caches request the current JS/CSS instead of retaining the prior release.
- The document-library delete control is now based on whether a file belongs to a document request. Personal-library files can be deleted even if a status field is populated. Requested documents can be deleted before acceptance; accepted application documents are explicitly labelled `Accepted · protected` because they form part of the application record. The API continues to enforce ownership and accepted-document protection.
- The recent-application grid now has an explicit desktop action column and responsive layouts for smaller screens.
- The public home page prefetches `/login.html` to reduce the wait on the login navigation. This improves perceived launch speed but cannot guarantee a smooth transition on slow networks or third-party font delays.

## Important deployment check

The screenshot supplied by the customer does not match the current portal source: it shows four metrics, while the current customer Home source renders five (Total, Active, Closed, Open requests, Documents to upload). After deployment, verify that `/portal/customer.html` is served from this release and that its HTML references `portal.js?v=20261120d` and `portal.css?v=20261120d`. If the browser still shows four cards, the deployment is serving an older project directory or a reverse-proxy/CDN cache; hard-refresh once and inspect the Network tab for the `20261120d` assets.

## Data protection

Deleting a personal-library document removes the associated database record and stored file. Deleting a requested document before acceptance resets its request to `Requested`. Accepted requested documents remain protected and cannot be deleted by customers.

## Tests

Run `npm test` (or the individual scripts listed in `package.json`) after installing project dependencies. Live GoDaddy database and browser interaction testing are not represented by local static tests.
- Same-origin navigation now uses a short native View Transition where supported (with reduced-motion respected). Browsers without this feature continue with normal navigation. The login page is prefetched from the public Home page to reduce cold-navigation delay.
