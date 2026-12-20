(function () {
  const API_BASE = "http://localhost:3000";
  const MAX_RESUME_BYTES = 4 * 1024 * 1024;
  const { DEFAULT_PROFILE, INR_PER_LPA, inrToLpa, lpaToInr, normalizeProfile, toJobPilotPayload } = window.JobPilotDefaults;

  const FIELD_IDS = [
    "firstName",
    "middleName",
    "lastName",
    "preferredName",
    "fatherName",
    "motherName",
    "email",
    "phone",
    "dateOfBirth",
    "pronouns",
    "gender",
    "headline",
    "linkedin",
    "github",
    "portfolio",
    "website",
    "addressLine1",
    "addressLine2",
    "city",
    "state",
    "postalCode",
    "country",
    "currentLocation",
    "preferredLocation",
    "workAuthorization",
    "needsSponsorship",
    "willingToRelocate",
    "yearsExperience",
    "currentFixedInr",
    "currentFixedLpa",
    "currentVariableInr",
    "currentVariableLpa",
    "expectedLpa",
    "noticePeriod",
    "availableStart",
    "summary",
    "coverLetter"
  ];

  let state = { ...DEFAULT_PROFILE, work: [], education: [], customAnswers: [] };

  function setStatus(message) {
    const el = document.getElementById("status");
    if (el) el.textContent = message;
  }

  function updateSalaryTotal() {
    const totalEl = document.getElementById("salary-total");
    if (!totalEl) return;
    const fixed = Number(document.getElementById("f-currentFixedInr")?.value) || 0;
    const variable = Number(document.getElementById("f-currentVariableInr")?.value) || 0;
    const total = fixed + variable;
    if (total <= 0) {
      totalEl.textContent = "Current total appears when fixed or variable has an amount.";
      return;
    }
    const lpa = Math.round((total / INR_PER_LPA) * 100) / 100;
    totalEl.textContent = `Current total: ₹ ${total.toLocaleString("en-IN")} / year (${lpa} LPA)`;
  }

  function renderWorkList() {
    const container = document.getElementById("work-list");
    if (!container) return;
    container.innerHTML = "";
    state.work.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "repeat-item";
      card.innerHTML = `
        <div class="grid">
          <label class="field"><span>Company</span><input data-field="company" value="${escapeAttr(item.company)}"></label>
          <label class="field"><span>Title</span><input data-field="title" value="${escapeAttr(item.title)}"></label>
          <label class="field"><span>Start date</span><input type="date" data-field="startDate" value="${escapeAttr(item.startDate)}"></label>
          <label class="field"><span>End date</span><input type="date" data-field="endDate" value="${escapeAttr(item.current ? "" : item.endDate)}" ${item.current ? "disabled" : ""}></label>
          <label class="field wide"><span>Summary</span><textarea rows="3" data-field="summary">${escapeHtml(item.summary)}</textarea></label>
        </div>
        <div class="repeat-actions">
          <label class="check"><input type="checkbox" data-field="current" ${item.current ? "checked" : ""}><span>Currently working here</span></label>
          <button type="button" class="danger remove-btn">Remove</button>
        </div>
      `;
      card.querySelectorAll("[data-field]").forEach((input) => {
        input.addEventListener("input", () => {
          const key = input.getAttribute("data-field");
          if (key === "current") {
            state.work[index].current = input.checked;
            renderWorkList();
          } else {
            state.work[index][key] = input.value;
          }
        });
      });
      card.querySelector(".remove-btn").addEventListener("click", () => {
        state.work.splice(index, 1);
        renderWorkList();
      });
      container.appendChild(card);
    });
  }

  function renderEduList() {
    const container = document.getElementById("edu-list");
    if (!container) return;
    container.innerHTML = "";
    state.education.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "repeat-item";
      card.innerHTML = `
        <div class="grid">
          <label class="field"><span>School / Institution</span><input data-field="institution" value="${escapeAttr(item.institution)}"></label>
          <label class="field"><span>Degree</span><input data-field="degree" value="${escapeAttr(item.degree)}"></label>
          <label class="field wide"><span>Field of study</span><input data-field="field" value="${escapeAttr(item.field)}"></label>
          <label class="field"><span>Start year</span><input inputmode="numeric" data-field="startYear" value="${escapeAttr(item.startYear)}"></label>
          <label class="field"><span>End year</span><input inputmode="numeric" data-field="endYear" value="${escapeAttr(item.endYear)}"></label>
        </div>
        <div class="repeat-actions">
          <span></span>
          <button type="button" class="danger remove-btn">Remove</button>
        </div>
      `;
      card.querySelectorAll("[data-field]").forEach((input) => {
        input.addEventListener("input", () => {
          const key = input.getAttribute("data-field");
          state.education[index][key] = input.value;
        });
      });
      card.querySelector(".remove-btn").addEventListener("click", () => {
        state.education.splice(index, 1);
        renderEduList();
      });
      container.appendChild(card);
    });
  }

  function renderCustomList() {
    const container = document.getElementById("custom-list");
    if (!container) return;
    container.innerHTML = "";
    state.customAnswers.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "repeat-item";
      card.innerHTML = `
        <div class="grid">
          <label class="field wide"><span>Question</span><input data-field="question" placeholder="How did you hear about us?" value="${escapeAttr(item.question)}"></label>
          <label class="field wide"><span>Answer</span><textarea rows="2" data-field="answer">${escapeHtml(item.answer)}</textarea></label>
        </div>
        <div class="repeat-actions">
          <span></span>
          <button type="button" class="danger remove-btn">Remove</button>
        </div>
      `;
      card.querySelectorAll("[data-field]").forEach((input) => {
        input.addEventListener("input", () => {
          const key = input.getAttribute("data-field");
          state.customAnswers[index][key] = input.value;
        });
      });
      card.querySelector(".remove-btn").addEventListener("click", () => {
        state.customAnswers.splice(index, 1);
        renderCustomList();
      });
      container.appendChild(card);
    });
  }

  function escapeAttr(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function populateForm(profile) {
    state = normalizeProfile(profile);
    const autoFillEl = document.getElementById("f-autoFill");
    if (autoFillEl) autoFillEl.checked = Boolean(state.autoFill);

    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(`f-${id}`);
      if (el) el.value = state[id] ?? "";
    });
    updateSalaryTotal();
    renderWorkList();
    renderEduList();
    renderCustomList();
  }

  function readFormState() {
    const next = { ...state };
    next.autoFill = Boolean(document.getElementById("f-autoFill")?.checked);
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(`f-${id}`);
      if (el) next[id] = el.value.trim();
    });
    return next;
  }

  function renderResumeStatus(resume) {
    const statusEl = document.getElementById("resume-status");
    const clearBtn = document.getElementById("resume-clear");
    if (!statusEl || !clearBtn) return;
    if (resume && resume.name && resume.dataUrl) {
      const kb = Math.round((resume.size || 0) / 1024);
      statusEl.textContent = `Saved in browser: ${resume.name} (${kb} KB)`;
      clearBtn.hidden = false;
    } else {
      statusEl.textContent = "PDF, DOC, or DOCX, up to 4 MB. Kept in this browser only.";
      clearBtn.hidden = true;
    }
  }

  async function pullFromJobPilot() {
    try {
      const res = await fetch(`${API_BASE}/api/profile`);
      if (!res.ok) throw new Error("JobPilot server did not respond.");
      const data = await res.json();
      if (!data.profile) {
        setStatus("No profile found in JobPilot AI yet.");
        return false;
      }
      const normalized = normalizeProfile(data.profile, data.preference);
      populateForm(normalized);
      await chrome.storage.local.set({ jobpilotProfile: normalized });
      setStatus("Pulled latest profile from JobPilot AI.");
      return true;
    } catch {
      setStatus("JobPilot AI server offline — using local browser profile.");
      return false;
    }
  }

  async function pushToJobPilot(profile) {
    try {
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toJobPilotPayload(profile))
      });
      await fetch(`${API_BASE}/api/preferences`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoFill: Boolean(profile.autoFill) })
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  function setupSalarySync() {
    document.querySelectorAll("[data-salary]").forEach((input) => {
      input.addEventListener("input", () => {
        const mode = input.getAttribute("data-salary");
        const pair = input.getAttribute("data-pair");
        const fixedInrEl = document.getElementById("f-currentFixedInr");
        const fixedLpaEl = document.getElementById("f-currentFixedLpa");
        const varInrEl = document.getElementById("f-currentVariableInr");
        const varLpaEl = document.getElementById("f-currentVariableLpa");
        if (pair === "fixed" && fixedInrEl && fixedLpaEl) {
          if (mode === "inr") fixedLpaEl.value = inrToLpa(fixedInrEl.value);
          else fixedInrEl.value = lpaToInr(fixedLpaEl.value);
        }
        if (pair === "variable" && varInrEl && varLpaEl) {
          if (mode === "inr") varLpaEl.value = inrToLpa(varInrEl.value);
          else varInrEl.value = lpaToInr(varLpaEl.value);
        }
        updateSalaryTotal();
      });
    });
  }

  async function init() {
    setupSalarySync();

    const stored = await chrome.storage.local.get(["jobpilotProfile", "jobpilotResume"]);
    renderResumeStatus(stored.jobpilotResume);
    if (stored.jobpilotProfile) {
      populateForm(stored.jobpilotProfile);
      setStatus("Loaded saved browser profile.");
    } else {
      await pullFromJobPilot();
    }

    document.getElementById("add-work").addEventListener("click", () => {
      state.work.push({ company: "", title: "", startDate: "", endDate: "", current: false, summary: "" });
      renderWorkList();
    });

    document.getElementById("add-edu").addEventListener("click", () => {
      state.education.push({ institution: "", degree: "", field: "", startYear: "", endYear: "" });
      renderEduList();
    });

    document.getElementById("add-custom").addEventListener("click", () => {
      state.customAnswers.push({ question: "", answer: "" });
      renderCustomList();
    });

    document.getElementById("resume-file").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > MAX_RESUME_BYTES) {
        setStatus("Resume file must be 4 MB or smaller.");
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const resume = {
          name: file.name,
          type: file.type || "application/pdf",
          size: file.size,
          dataUrl: reader.result
        };
        await chrome.storage.local.set({ jobpilotResume: resume });
        renderResumeStatus(resume);
        setStatus("Resume saved in browser storage.");
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("resume-clear").addEventListener("click", async () => {
      await chrome.storage.local.remove("jobpilotResume");
      renderResumeStatus(null);
      setStatus("Resume removed.");
    });

    document.getElementById("sync-jobpilot").addEventListener("click", () => {
      void pullFromJobPilot();
    });

    document.getElementById("export").addEventListener("click", () => {
      const current = readFormState();
      const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "jobpilot-profile.json";
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Exported JSON backup.");
    });

    document.getElementById("import").addEventListener("click", () => {
      document.getElementById("import-file").click();
    });

    document.getElementById("import-file").addEventListener("change", async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const normalized = normalizeProfile(parsed);
        populateForm(normalized);
        await chrome.storage.local.set({ jobpilotProfile: normalized });
        setStatus("Imported JSON into profile. Click Save profile to sync with JobPilot AI.");
      } catch {
        setStatus("Invalid JSON file.");
      }
      event.target.value = "";
    });

    document.getElementById("clear").addEventListener("click", async () => {
      if (!window.confirm("Clear all saved profile fields in this browser?")) return;
      await chrome.storage.local.remove(["jobpilotProfile", "jobpilotResume"]);
      populateForm(DEFAULT_PROFILE);
      renderResumeStatus(null);
      setStatus("Profile cleared.");
    });

    document.getElementById("profile-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const next = readFormState();
      await chrome.storage.local.set({ jobpilotProfile: next });
      const synced = await pushToJobPilot(next);
      setStatus(
        synced
          ? "Saved locally and synced to JobPilot AI."
          : "Saved in browser storage (JobPilot AI offline)."
      );
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    void init();
  });
})();
