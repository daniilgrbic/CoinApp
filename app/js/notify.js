// Floating notifications in the bottom-right corner, for status and debug messages.
// Every notification is also written to the browser console.

const MAX_VISIBLE = 5;
const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Shows a notification.
 *
 * @param {string} message Text to show. Set with textContent, so it is never parsed as HTML.
 * @param {'info' | 'debug' | 'error'} [level='info']
 *   Errors stay on screen until dismissed. Other levels disappear after `timeoutMs`.
 * @param {{timeoutMs?: number}} [options]
 * @returns {void}
 */
export function notify(message, level = 'info', { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const logger = level === 'error' ? console.error : console.log;
  logger(`[${level}] ${message}`);

  const host = document.getElementById('toasts');
  if (!host) return;

  const toast = document.createElement('div');
  toast.className = `toast ${level}`;
  toast.setAttribute('role', level === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.textContent = message;

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss notification');
  close.addEventListener('click', () => toast.remove());

  toast.append(text, close);
  host.appendChild(toast);

  while (host.children.length > MAX_VISIBLE) {
    host.firstElementChild.remove();
  }

  if (level !== 'error' && timeoutMs > 0) {
    setTimeout(() => toast.remove(), timeoutMs);
  }
}
