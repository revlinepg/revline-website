(function () {
  "use strict";

  // Use the existing Vercel Web Analytics script and its documented queue.
  const production = ["www.revlinepg.com", "revlinepg.com", "revline-website.vercel.app"].includes(location.hostname);
  const pages = new Set(["/", "/index.html", "/contact.html", "/services.html", "/about.html", "/shop.html", "/tint.html", "/vinyl.html", "/privacy.html", "/terms.html"]);
  function safePage(path) {
    return pages.has(path) ? (path === "/index.html" ? "/" : path) : "other";
  }
  const page = safePage(location.pathname);
  let landing = page;
  try {
    const past = sessionStorage.getItem("revline-landing-page");
    landing = past === "other" ? past : (past && pages.has(past) ? safePage(past) : page);
    sessionStorage.setItem("revline-landing-page", landing);
  } catch {
    // The current page remains available when storage is blocked.
  }

  if (production) {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va("beforeSend", function (event) {
      // The existing pageview script also sees URLs. Never forward query strings
      // or fragments (which could contain customer-provided information).
      const url = new URL(event.url, location.origin);
      url.pathname = page === "other" ? "/other" : page;
      url.search = "";
      url.hash = "";
      return { ...event, url: url.href };
    });
    if (!document.querySelector('script[src="/_vercel/insights/script.js"]')) {
      const analytics = document.createElement("script");
      analytics.src = "/_vercel/insights/script.js";
      analytics.defer = true;
      document.head.appendChild(analytics);
    }
  }

  function track(name) {
    if (!production) return;
    try {
      window.va("event", { name, data: { page, landing } });
    } catch {
      // Analytics must never prevent a visitor from contacting the shop.
    }
  }

  document.addEventListener("click", function (event) {
    const link = event.target.closest?.("a[href]");
    if (!link) return;
    const href = link.getAttribute("href");
    if (/^tel:/i.test(href)) track("Call Click");
    else if (/^sms:/i.test(href)) track("Text Click");
    else if (/^(?:\/)?contact\.html(?:[?#]|$)|^#contact-form$/i.test(href) &&
      (link.matches(".header-book, .mobile-contact-book") ||
        /(?:request|book|schedule)\s+(?:an?\s+)?(?:appointment|service)/i.test(link.textContent))) {
      track("Booking Click");
    }
  }, true);

  const form = document.querySelector("#contact-form");
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector("#contact-status");
  let pending = false;

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (pending) return;
    pending = true;
    const data = new FormData(form);
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    status.className = "tint-form-status contact-status";
    status.textContent = "Sending your request…";
    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" }
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error("Request not confirmed");
      form.reset();
      status.className = "tint-form-status contact-status is-success";
      status.textContent = "Your request was received. We will follow up to confirm availability; your appointment is not yet booked.";
      track("Appointment Request Submitted");
    } catch {
      status.className = "tint-form-status contact-status is-error";
      status.textContent = "We could not confirm receipt of your request. Your details are still here. Please try again or call 720-800-1542.";
    } finally {
      pending = false;
      button.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });
})();

(function () {
  "use strict";

  // Legal pages use the shared conversion tracker without loading the chat UI.
  if (document.currentScript?.hasAttribute("data-no-chat")) return;

  const STORAGE_KEY = "revline-ask-rpg-v1";
  const SESSION_KEY = "revline-ask-rpg-session";
  const MAX_HISTORY = 10;
  const welcomeMessage =
    "Hey—I'm Ask RPG. I can help with services, vehicle concerns, pre-cut tint, Revline apparel, or getting an appointment request started. What can I help with?";

  const launcher = document.createElement("button");
  launcher.className = "rpg-chat-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open Ask RPG assistant");
  launcher.setAttribute("aria-expanded", "false");
  launcher.innerHTML =
    '<img src="rpg-icon.png" alt="" aria-hidden="true"><span>Ask RPG</span><i class="fas fa-comment-dots" aria-hidden="true"></i>';

  const panel = document.createElement("section");
  panel.className = "rpg-chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-labelledby", "rpg-chat-title");
  panel.hidden = true;
  panel.innerHTML = `
    <header class="rpg-chat-header">
      <div class="rpg-chat-identity">
        <img src="rpg-icon.png" alt="RPG">
        <div>
          <strong id="rpg-chat-title">Ask RPG</strong>
          <span><i aria-hidden="true"></i> Revline service &amp; shop assistant</span>
        </div>
      </div>
      <button class="rpg-chat-close" type="button" aria-label="Close Ask RPG">
        <i class="fas fa-times" aria-hidden="true"></i>
      </button>
    </header>
    <div class="rpg-chat-messages" aria-live="polite" aria-label="Conversation"></div>
    <div class="rpg-chat-suggestions" aria-label="Suggested questions">
      <button type="button" data-question="What services do you offer?">Services</button>
      <button type="button" data-question="Help me understand the pre-cut tint options.">Tint options</button>
      <button type="button" data-question="What Revline apparel can I buy?">Apparel</button>
      <a href="contact.html#contact-form">Request appointment</a>
    </div>
    <form class="rpg-chat-form">
      <label class="sr-only" for="rpg-chat-input">Message Ask RPG</label>
      <textarea id="rpg-chat-input" maxlength="1600" rows="1" placeholder="Ask about your vehicle or Revline…"></textarea>
      <button type="submit" aria-label="Send message">
        <i class="fas fa-arrow-up" aria-hidden="true"></i>
      </button>
    </form>
    <p class="rpg-chat-note">Chats are retained in Revline's OpenAI project logs. AI guidance only—not a diagnosis or confirmed appointment. Don’t share payment or password information.</p>
  `;

  document.body.appendChild(panel);
  document.body.appendChild(launcher);

  const closeButton = panel.querySelector(".rpg-chat-close");
  const messagesElement = panel.querySelector(".rpg-chat-messages");
  const suggestions = panel.querySelector(".rpg-chat-suggestions");
  const form = panel.querySelector(".rpg-chat-form");
  const input = panel.querySelector("#rpg-chat-input");
  const sendButton = form.querySelector('button[type="submit"]');
  let history = [];
  let busy = false;
  let sessionId = "";

  try {
    sessionId = sessionStorage.getItem(SESSION_KEY) || "";
    if (!sessionId) {
      sessionId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `rpg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(SESSION_KEY, sessionId);
    }

    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) {
      history = saved
        .filter((item) => item && ["user", "assistant"].includes(item.role) && item.content)
        .slice(-MAX_HISTORY);
    }
  } catch {
    history = [];
    sessionId = `rpg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
    } catch {
      // The assistant still works when session storage is unavailable.
    }
  }

  function addMessage(role, content, persist) {
    const message = document.createElement("div");
    message.className = `rpg-chat-message rpg-chat-message-${role}`;

    const label = document.createElement("span");
    label.className = "rpg-chat-message-label";
    label.textContent = role === "assistant" ? "Ask RPG" : "You";

    const text = document.createElement("p");
    text.textContent = content;

    message.append(label, text);
    messagesElement.appendChild(message);
    messagesElement.scrollTop = messagesElement.scrollHeight;

    if (persist) {
      history.push({ role, content });
      history = history.slice(-MAX_HISTORY);
      saveHistory();
    }
  }

  function renderHistory() {
    messagesElement.textContent = "";
    if (!history.length) {
      addMessage("assistant", welcomeMessage, false);
      return;
    }
    history.forEach((item) => addMessage(item.role, item.content, false));
  }

  function setOpen(open) {
    panel.hidden = !open;
    launcher.setAttribute("aria-expanded", String(open));
    launcher.classList.toggle("is-open", open);
    if (open) {
      input.focus();
      messagesElement.scrollTop = messagesElement.scrollHeight;
    } else {
      launcher.focus();
    }
  }

  function setBusy(nextBusy) {
    busy = nextBusy;
    input.disabled = nextBusy;
    sendButton.disabled = nextBusy;
    sendButton.classList.toggle("is-loading", nextBusy);
    sendButton.innerHTML = nextBusy
      ? '<i class="fas fa-circle-notch fa-spin" aria-hidden="true"></i>'
      : '<i class="fas fa-arrow-up" aria-hidden="true"></i>';
  }

  async function sendMessage(rawMessage) {
    const message = String(rawMessage || "").trim();
    if (!message || busy) return;

    const previous = history.slice(-8);
    addMessage("user", message, true);
    input.value = "";
    setBusy(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, messages: previous, sessionId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Ask RPG is unavailable.");
      addMessage("assistant", data.reply, true);
    } catch (error) {
      addMessage(
        "assistant",
        error && error.message
          ? error.message
          : "I’m temporarily unavailable. Please call Revline at 720-800-1542.",
        false
      );
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  launcher.addEventListener("click", function () {
    setOpen(panel.hidden);
  });

  closeButton.addEventListener("click", function () {
    setOpen(false);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  suggestions.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-question]");
    if (button) sendMessage(button.dataset.question);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  const params = new URLSearchParams(window.location.search);
  const requestedTopic = params.get("topic");
  if (requestedTopic && document.querySelector("#contact-message")) {
    const contactMessage = document.querySelector("#contact-message");
    if (!contactMessage.value) {
      contactMessage.value = `I would like help with ${requestedTopic}. `;
    }
  }

  renderHistory();
})();
