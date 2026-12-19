// The one-line status message under the header. Both the app shell and views write to it.

/**
 * @param {string} message
 * @param {boolean} [isError=false] Shows the message in the error color.
 * @returns {void}
 */
export function setStatus(message, isError = false) {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = message;
  el.className = isError ? 'error' : '';
}
