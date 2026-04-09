const ALERT_STYLE_ID = "tm-themed-alert-style";
const ALERT_HOST_ID = "tm-themed-alert-host";

function ensureAlertStyles() {
  if (document.getElementById(ALERT_STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = ALERT_STYLE_ID;
  style.textContent = `
    #${ALERT_HOST_ID} {
      position: fixed;
      inset: 0;
      z-index: 100000;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 1rem;
    }

    #${ALERT_HOST_ID}.show {
      display: flex;
    }

    #${ALERT_HOST_ID} .tm-alert-overlay {
      position: absolute;
      inset: 0;
      background: rgba(var(--bg-main-rgb, 17, 24, 39), 0.68);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }

    #${ALERT_HOST_ID} .tm-alert-card {
      position: relative;
      width: min(92vw, 420px);
      border-radius: 1rem;
      background: rgba(var(--bg-card-rgb, 30, 41, 59), 0.95);
      border: 1px solid rgba(var(--accent-rgb, 99, 102, 241), 0.35);
      box-shadow:
        0 20px 45px rgba(var(--bg-main-rgb, 17, 24, 39), 0.45),
        0 0 28px rgba(var(--accent-rgb, 99, 102, 241), 0.18);
      color: var(--text-main, #f8fafc);
      padding: 1.1rem 1.1rem 1rem;
      transform: translateY(8px) scale(0.98);
      opacity: 0;
      transition: opacity 0.2s ease, transform 0.2s ease;
      font-family: "Poppins", sans-serif;
    }

    #${ALERT_HOST_ID}.show .tm-alert-card {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    #${ALERT_HOST_ID} .tm-alert-head {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      margin-bottom: 0.55rem;
    }

    #${ALERT_HOST_ID} .tm-alert-icon {
      width: 1.9rem;
      height: 1.9rem;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--bg-main, #0f172a);
      background: linear-gradient(135deg, var(--accent, #f59e0b), var(--accent-2, #22d3ee));
      font-weight: 700;
      font-size: 0.95rem;
      box-shadow: 0 0 12px rgba(var(--accent-rgb, 99, 102, 241), 0.4);
      flex-shrink: 0;
    }

    #${ALERT_HOST_ID} .tm-alert-title {
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-main, #f8fafc);
    }

    #${ALERT_HOST_ID} .tm-alert-message {
      font-size: 0.92rem;
      line-height: 1.45;
      color: var(--text-main, #f8fafc);
      opacity: 0.92;
      margin-bottom: 0.95rem;
      white-space: pre-wrap;
      word-break: break-word;
    }

    #${ALERT_HOST_ID} .tm-alert-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
    }

    #${ALERT_HOST_ID} .tm-alert-ok {
      border: 1px solid rgba(var(--accent-rgb, 99, 102, 241), 0.35);
      border-radius: 0.7rem;
      background: linear-gradient(135deg, var(--accent, #f59e0b), var(--accent-2, #22d3ee));
      color: var(--bg-main, #0f172a);
      font-weight: 700;
      cursor: pointer;
      padding: 0.58rem 1rem;
      min-width: 92px;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
      font-family: "Poppins", sans-serif;
    }

    #${ALERT_HOST_ID} .tm-alert-ok:hover {
      transform: translateY(-1px);
      box-shadow: 0 8px 20px rgba(var(--accent-rgb, 99, 102, 241), 0.3);
    }

    #${ALERT_HOST_ID} .tm-alert-cancel {
      border: 1px solid rgba(var(--accent-rgb, 99, 102, 241), 0.25);
      border-radius: 0.7rem;
      background: rgba(var(--bg-main-rgb, 17, 24, 39), 0.2);
      color: var(--text-main, #f8fafc);
      font-weight: 600;
      cursor: pointer;
      padding: 0.58rem 1rem;
      min-width: 92px;
      transition: transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
      font-family: "Poppins", sans-serif;
    }

    #${ALERT_HOST_ID} .tm-alert-cancel:hover {
      transform: translateY(-1px);
      background: rgba(var(--accent-rgb, 99, 102, 241), 0.12);
      box-shadow: 0 6px 16px rgba(var(--accent-rgb, 99, 102, 241), 0.2);
    }
  `;

  document.head.appendChild(style);
}

function ensureAlertHost() {
  let host = document.getElementById(ALERT_HOST_ID);
  if (host) return host;

  host = document.createElement("div");
  host.id = ALERT_HOST_ID;
  host.innerHTML = `
    <div class="tm-alert-overlay"></div>
    <div class="tm-alert-card" role="dialog" aria-modal="true" aria-live="assertive">
      <div class="tm-alert-head">
        <span class="tm-alert-icon">!</span>
        <h3 class="tm-alert-title">Notice</h3>
      </div>
      <p class="tm-alert-message"></p>
      <div class="tm-alert-actions">
        <button type="button" class="tm-alert-ok">OK</button>
      </div>
    </div>
  `;

  document.body.appendChild(host);
  return host;
}

function installThemedAlert() {
  if (window.__tmAlertInstalled) return;
  window.__tmAlertInstalled = true;

  const nativeAlert = window.alert.bind(window);
  const queue = [];
  let isOpen = false;

  const openNext = () => {
    if (isOpen || queue.length === 0) return;

    const next = queue.shift();
    isOpen = true;

    ensureAlertStyles();
    const host = ensureAlertHost();

    const messageEl = host.querySelector(".tm-alert-message");
    const okBtn = host.querySelector(".tm-alert-ok");
    const overlay = host.querySelector(".tm-alert-overlay");
    const card = host.querySelector(".tm-alert-card");

    messageEl.textContent = next.message;

    const close = () => {
      host.classList.remove("show");
      isOpen = false;
      next.resolve();
      setTimeout(openNext, 0);
    };

    okBtn.onclick = close;
    overlay.onclick = close;

    card.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };

    host.classList.add("show");
    okBtn.focus();
  };

  window.alert = (message) => {
    if (!document.body) {
      nativeAlert(message);
      return;
    }

    queue.push({
      message: String(message ?? ""),
      resolve: () => {}
    });

    openNext();
  };

  window.__tmConfirm = (message, options = {}) => {
    if (!document.body) {
      return Promise.resolve(nativeAlert ? !!nativeAlert(message) : true);
    }

    return new Promise(resolve => {
      ensureAlertStyles();
      const host = ensureAlertHost();

      const messageEl = host.querySelector(".tm-alert-message");
      const okBtn = host.querySelector(".tm-alert-ok");
      const overlay = host.querySelector(".tm-alert-overlay");
      const titleEl = host.querySelector(".tm-alert-title");
      const iconEl = host.querySelector(".tm-alert-icon");

      const cancelBtnId = "tm-alert-cancel";
      let cancelBtn = host.querySelector(`#${cancelBtnId}`);
      if (!cancelBtn) {
        cancelBtn = document.createElement("button");
        cancelBtn.id = cancelBtnId;
        cancelBtn.type = "button";
        cancelBtn.className = "tm-alert-cancel";
        cancelBtn.textContent = "Cancel";
        okBtn.parentNode.insertBefore(cancelBtn, okBtn);
      }

      titleEl.textContent = options.title || "Confirm";
      iconEl.textContent = options.icon || "?";
      messageEl.textContent = String(message ?? "");
      okBtn.textContent = options.okText || "OK";
      cancelBtn.textContent = options.cancelText || "Cancel";

      const close = (result) => {
        host.classList.remove("show");
        resolve(result);
      };

      okBtn.onclick = () => close(true);
      cancelBtn.onclick = () => close(false);
      overlay.onclick = () => close(false);

      host.classList.add("show");
      okBtn.focus();
    });
  };
}

installThemedAlert();
