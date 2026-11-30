/* Production-only browser context-menu and View Source shortcut restrictions.
 * Local development on localhost / 127.0.0.1 remains unrestricted.
 * This is a deterrent for casual access, not a security boundary.
 */
(function () {
  'use strict';

  var isLocalhost = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
  if (isLocalhost) return;

  document.addEventListener('contextmenu', function (event) {
    event.preventDefault();
  });

  document.addEventListener('keydown', function (event) {
    var key = String(event.key || '').toLowerCase();
    var isViewSourceShortcut = key === 'u' && (
      (event.ctrlKey && !event.altKey && !event.metaKey) ||
      event.metaKey
    );

    if (isViewSourceShortcut) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
})();
