class DistressAlertButton extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.webhookUrl = "https://hooks.us.webexconnect.io/events/XEQVP51ODN";
    this.isSending = false;
  }

  connectedCallback() {
    this.render();
    this.btn = this.shadowRoot.querySelector("#alertBtn");
    this.statusEl = this.shadowRoot.querySelector("#statusText");
    this.btn.addEventListener("click", () => this.triggerDistressAlert());
  }

  getActiveCallContext() {
    // 1. Read Agent & Team attributes passed from Desktop Layout $STORE
    let agentName = this.getAttribute("agent-name") || "";
    let agentId = this.getAttribute("agent-id") || "";
    let teamName = this.getAttribute("team-name") || "";
    let teamId = this.getAttribute("team-id") || "";
    let interactionId = "";
    let callerAni = "";

    try {
      const desktop = window.Desktop;
      const agentData = desktop?.agentStateInfo?.latestData || {};
      agentName = agentName || agentData.agentName || agentData.dn || "";
      agentId = agentId || agentData.agentId || "";
      teamName = teamName || agentData.teamName || "";
      teamId = teamId || agentData.teamId || "";

      // 2. Read Active Voice Interaction ID & Caller ANI from Desktop SDK Task Map
      const taskMap = desktop?.actions?.getTaskMap ? desktop.actions.getTaskMap() : null;
      if (taskMap && typeof taskMap.forEach === "function") {
        taskMap.forEach((task) => {
          const mediaType = task?.interaction?.mediaType || task?.mediaType;
          if (mediaType === "telephony") {
            interactionId = task?.interactionId || task?.interaction?.interactionId || interactionId;
            callerAni =
              task?.interaction?.callAssociatedDetails?.ani ||
              task?.interaction?.participants?.customer?.id ||
              task?.ani ||
              callerAni;
          }
        });
      }
    } catch (err) {
      console.error("Error reading WxCC Desktop context:", err);
    }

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
    if (this.isSending) return;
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
      this.btn.disabled = false;
      this.btn.style.backgroundColor = "#d93829";
      this.statusEl.textContent = "";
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
          transition: background-color 0.2s ease;
        }
        button:hover {
          background-color: #b52b1e;
        }
        button:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        .status {
          font-size: 11px;
          font-weight: 600;
          color: #d93829;
        }
      </style>
      <div class="wrapper">
        <button id="alertBtn" title="Immediately notify an available team supervisor">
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
