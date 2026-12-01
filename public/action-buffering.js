(function installActionBuffering() {
  const activeControls = new Set();
  const indicators = new WeakMap();
  let pendingRequests = 0;
  let quietTimer;
  const originalFetch = window.fetch.bind(window);

  const style = document.createElement('style');
  style.textContent = `
    .jr-action-spinner {
      display: inline-block;
      width: 0.85em;
      height: 0.85em;
      margin: 0 0.45em 0 0;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      vertical-align: -0.1em;
      animation: jr-action-spin 0.7s linear infinite;
    }
    [data-jr-action-busy="true"] { cursor: wait !important; }
    @keyframes jr-action-spin { to { transform: rotate(360deg); } }
  `;
  document.head.append(style);

  function releaseControls() {
    activeControls.forEach(control => {
      control.disabled = false;
      control.removeAttribute('aria-busy');
      control.removeAttribute('data-jr-action-busy');
      const spinner = indicators.get(control);
      if (spinner) spinner.remove();
      indicators.delete(control);
    });
    activeControls.clear();
  }

  function scheduleRelease(delay = 450) {
    clearTimeout(quietTimer);
    quietTimer = setTimeout(() => {
      if (!pendingRequests) releaseControls();
    }, delay);
  }

  function markBusy(control) {
    if (!control) return;
    if (!activeControls.has(control)) {
      activeControls.add(control);
      control.setAttribute('aria-busy', 'true');
      control.setAttribute('data-jr-action-busy', 'true');
      const spinner = document.createElement('span');
      spinner.className = 'jr-action-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      if (control.tagName === 'BUTTON') control.prepend(spinner);
      else control.insertAdjacentElement('afterend', spinner);
      indicators.set(control, spinner);
    }
    control.disabled = true;
    scheduleRelease();
  }

  document.addEventListener('click', event => {
    const control = event.target.closest('button, input[type="submit"], input[type="button"]');
    if (!control) return;
    if (control.dataset.jrActionBusy === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    queueMicrotask(() => markBusy(control));
  }, true);

  document.addEventListener('submit', event => {
    const control = event.submitter || event.target.querySelector('button[type="submit"], input[type="submit"]');
    if (control?.dataset.jrActionBusy === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    markBusy(control);
  }, true);

  document.addEventListener('change', event => {
    const control = event.target;
    if (control.dataset.jrActionBusy === 'true') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const handler = control.getAttribute('onchange') || '';
    if (/^(update|save|delete|submit|create|approve|reject)/i.test(handler.trim())) {
      queueMicrotask(() => markBusy(control));
    }
  }, true);

  window.fetch = function (...args) {
    pendingRequests += 1;
    clearTimeout(quietTimer);
    return originalFetch(...args).finally(() => {
      pendingRequests -= 1;
      if (!pendingRequests) scheduleRelease(300);
    });
  };
})();
