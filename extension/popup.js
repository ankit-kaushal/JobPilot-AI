let currentPacket = null;
let profileData = null;
let resumeData = null;
let detectedPageJob = null;

function log(msg) {
  const l = document.getElementById("log");
  if (l) {
    l.innerText = msg;
  }
}

function init() {
  const badge = document.getElementById("conn-status");
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    const tabUrl = activeTab && activeTab.url ? activeTab.url : "";

    chrome.runtime.sendMessage({ action: "GET_AUTOFILL_DATA", url: tabUrl }, (bundle) => {
      if (chrome.runtime.lastError || !bundle) {
        badge.textContent = "Local only";
        badge.style.background = "#9e6a03";
        log("Could not read extension background service.");
        return;
      }

      profileData = bundle.profile;
      currentPacket = bundle.packet;
      resumeData = bundle.resume;

      if (bundle.online) {
        badge.textContent = "Online";
        badge.style.background = "#238636";
      } else {
        badge.textContent = profileData ? "Local profile" : "Offline";
        badge.style.background = profileData ? "#9e6a03" : "#da3633";
      }

      if (activeTab && activeTab.id) {
        chrome.tabs.sendMessage(activeTab.id, { action: "EXTRACT_JOB", packet: currentPacket }, (res) => {
          if (!chrome.runtime.lastError && res && res.jobDetails) {
            detectedPageJob = res.jobDetails;
            document.getElementById("app-title").textContent = detectedPageJob.title;
            document.getElementById("app-company").textContent = detectedPageJob.company;
          }
        });
      }

      if (currentPacket) {
        document.getElementById("app-title").textContent = currentPacket.position;
        document.getElementById("app-company").textContent =
          `${currentPacket.company}${currentPacket.matchScore != null ? ` (${currentPacket.matchScore}% match)` : ""}`;
        log("Ready with matched application packet.");
      } else if (profileData) {
        const fullName = [profileData.firstName, profileData.lastName].filter(Boolean).join(" ").trim();
        document.getElementById("app-title").textContent = fullName || "Ready to apply";
        document.getElementById("app-company").textContent =
          resumeData ? `Profile + ${resumeData.name}` : "Will fill using saved Profile data";
        log(bundle.online ? "Ready — fills & tracks job to Kanban." : "JobPilot offline — using saved browser profile.");
      } else {
        document.getElementById("app-title").textContent = "No profile saved yet";
        document.getElementById("app-company").textContent = "Open Edit Profile & Resume to set up";
        log("Add your profile in Edit Profile or JobPilot Settings.");
      }
    });
  });
}

function trackNow(jobDetails, status, extraNote) {
  const commentEl = document.getElementById("track-comment");
  const userComment = commentEl ? commentEl.value.trim() : "";
  const note = userComment || extraNote || "";
  chrome.runtime.sendMessage(
    {
      action: "TRACK_APPLICATION",
      payload: {
        ...jobDetails,
        applicationId: currentPacket && currentPacket.id ? currentPacket.id : jobDetails.applicationId,
        status,
        submitted: status === "applied",
        note
      }
    },
    (res) => {
      if (chrome.runtime.lastError || !res || !res.ok || !res.data) {
        log("Filled page (start localhost:3000 to sync Kanban DB).");
        return;
      }
      log(`Tracked in Kanban: ${res.data.position} @ ${res.data.company} (${res.data.status})`);
      if (commentEl && userComment) commentEl.value = "";
    }
  );
}

function sendAutofill() {
  log("Autofilling page fields...");
  const commentEl = document.getElementById("track-comment");
  const userComment = commentEl ? commentEl.value.trim() : "";

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    if (!activeTab || !activeTab.id) {
      log("No active tab found.");
      return;
    }
    chrome.tabs.sendMessage(
      activeTab.id,
      {
        action: "AUTOFILL",
        profile: profileData,
        packet: currentPacket,
        resume: resumeData,
        note: userComment
      },
      (response) => {
        if (chrome.runtime.lastError) {
          log("Reload the job page and try again (" + chrome.runtime.lastError.message + ")");
        } else if (response && response.status) {
          const trackedSuffix = response.trackedStatus && response.jobDetails
            ? `\nTracked in Kanban (${response.trackedStatus}): ${response.jobDetails.title} @ ${response.jobDetails.company}`
            : "";
          log(response.status + trackedSuffix);
          if (commentEl && userComment) commentEl.value = "";
        }
      }
    );
  });
}

document.getElementById("btn-autofill").addEventListener("click", () => {
  sendAutofill();
});

document.getElementById("btn-track").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const activeTab = tabs[0];
    if (!activeTab || !activeTab.id) return;
    chrome.tabs.sendMessage(activeTab.id, { action: "EXTRACT_JOB", packet: currentPacket }, (res) => {
      const details = (!chrome.runtime.lastError && res && res.jobDetails)
        ? res.jobDetails
        : detectedPageJob || {
            jobUrl: activeTab.url,
            title: activeTab.title || "Role",
            company: "Company"
          };
      trackNow(details, "applied", "Marked applied via Chrome Extension");
    });
  });
});

document.getElementById("btn-board").addEventListener("click", () => {
  chrome.tabs.create({ url: "http://localhost:3000/applications" });
});

document.getElementById("btn-options").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

document.addEventListener("DOMContentLoaded", init);
