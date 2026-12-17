class DistressAlertButton extends HTMLElement {
  static get observedAttributes() {
    return ["agent-name", "agent-id", "team-name", "team-id", "selected-task-id"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.webhookUrl = "https://hooks.us.webexconnect.io/events/XEQVP51ODN";
    this.isSending = false;
    this._taskMap = null;
  }

  // Receive live reactive $STORE.agentContact.taskMap from Desktop Layout
  set taskMap(val) {
    this._taskMap = val;
    this.updateButtonState();
  }

  get taskMap() {
    return this._taskMap;
  }

  connectedCallback() {
    this.render();
    this.btn = this.shadowRoot.querySelector("#alertBtn");
    this.statusEl = this.shadowRoot.querySelector("#statusText");
    this.btn.addEventListener("click", () => this.triggerDistressAlert());
    this.updateButtonState();
  }

  attributeChangedCallback() {
    if (this.btn) {
      this.updateButtonState();
    }
  }

  getActiveCallTask() {
    const selectedId = this.getAttribute("selected-task-id") || "";
    const map = this._taskMap;
    if (!map) return null;

    // Handle both Map and plain Object structures from $STORE.agentContact.taskMap
    if (typeof map.get === "function" && selectedId && map.has(selectedId)) {
      return map.get(selectedId);
    }
    if (typeof map.forEach === "function") {
      let activeVoice = null;
      map.forEach((task) => {
        const media = task?.interaction?.mediaType || task?.mediaType;
        if (media === "telephony") activeVoice = task;
      });
      if (activeVoice) return activeVoice;
    }
    if (typeof map === "object") {
      if (selectedId && map[selectedId]) return map[selectedId];
      const tasks = Object.values(map);
      return tasks.find((t) => (t?.interaction?.mediaType || t?.mediaType) === "telephony") || null;
    }
    return null;
  }

  updateButtonState() {
    if (!this.btn || this.isSending) return;
    const activeTask = this.getActiveCallTask();
    const hasActiveCall = Boolean(activeTask);
    this.btn.disabled = !hasActiveCall;
    this.btn.title = hasActiveCall
      ? "Immediately notify an available team supervisor"
      : "Available only during an active call";
  }

  getActiveCallContext() {
    const agentName = this.getAttribute("agent-name") || "";
    const agentId = this.getAttribute("agent-id") || "";
    const teamName = this.getAttribute("team-name") || "";
    const teamId = this.getAttribute("team-id") || "";
    const activeTask = this.getActiveCallTask();

    const interactionId =
      activeTask?.interactionId ||
      activeTask?.interaction?.interactionId ||
      this.getAttribute("selected-task-id") ||
      "";

    const callerAni =
      activeTask?.interaction?.callAssociatedDetails?.ani ||
      activeTask?.interaction?.participants?.customer?.id ||
      activeTask?.ani ||
      "";

    return {
      team_name: teamName,
      team_id: teamId,
      agent_name: agentName,
      agent_id: agentId,
      caller_ani: callerAni,
      interaction_id: interactionId,
      distress_reason: "Agent triggered 1-Click Distress Alert on Desktop"
    };
  }

  async triggerDistressAlert() {
    if (this.isSending || this.btn.disabled) return;
    this.isSending = true;
    this.btn.disabled = true;
    this.statusEl.textContent = "Alerting...";

    const payload = this.getActiveCallContext();

    try {
      const response = await fetch(this.webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        this.statusEl.textContent = "Supervisor Alerted!";
        this.btn.style.backgroundColor = "#1b7e48";
      } else {
        this.statusEl.textContent = "Alert Failed - Consult Manually";
      }
    } catch (error) {
      console.error("Distress webhook error:", error);
      this.statusEl.textContent = "Alert Failed - Consult Manually";
    }

    setTimeout(() => {
      this.isSending = false;
      this.btn.style.backgroundColor = "#d93829";
      this.statusEl.textContent = "";
      this.updateButtonState();
    }, 5000);
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        .wrapper {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-family: "CiscoSans", Arial, sans-serif;
        }
        button {
          background-color: #d93829;
          color: #ffffff;
          border: none;
          border-radius: 16px;
          padding: 6px 14px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: background-color 0.2s ease, opacity 0.2s ease;
        }
        button:hover:not(:disabled) {
          background-color: #b52b1e;
        }
        button:disabled {
          background-color: #8c8c8c;
          opacity: 0.55;
          cursor: not-allowed;
        }
        .status {
          font-size: 11px;
          font-weight: 600;
          color: #d93829;
        }
      </style>
      <div class="wrapper">
        <button id="alertBtn" disabled>
          &#9888; Alert Supervisor
        </button>
        <span id="statusText" class="status"></span>
      </div>
    `;
  }
}

if (!customElements.get("distress-alert-button")) {
  customElements.define("distress-alert-button", DistressAlertButton);
}
