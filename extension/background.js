importScripts("shared/defaults.js");

const API_BASE = "http://localhost:3000";

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchResumeAsDataUrl(resumeId) {
  const res = await fetch(`${API_BASE}/api/resumes/${resumeId}/file`);
  if (!res.ok) return null;
  const contentType = res.headers.get("content-type") || "application/pdf";
  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="([^"]+)"/);
  const name = match ? match[1] : "resume.pdf";
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return {
    name,
    type: contentType,
    size: bytes.length,
    dataUrl: `data:${contentType};base64,${btoa(binary)}`
  };
}

async function resolveAutofillBundle(tabUrl, preferredResumeId) {
  const stored = await chrome.storage.local.get(["jobpilotProfile", "jobpilotResume"]);
  const { normalizeProfile } = self.JobPilotDefaults;

  let profile = stored.jobpilotProfile ? normalizeProfile(stored.jobpilotProfile) : null;
  let resume = stored.jobpilotResume || null;
  let online = false;

  try {
    const [profileRes, appRes] = await Promise.all([
      fetchJson("/api/profile").catch(() => null),
      fetchJson("/api/applications").catch(() => null)
    ]);

    if (profileRes && profileRes.profile) {
      online = true;
      profile = normalizeProfile(profileRes.profile, profileRes.preference);
      await chrome.storage.local.set({ jobpilotProfile: profile });
    }

    const apps = Array.isArray(appRes) ? appRes : [];
    if (Array.isArray(appRes)) online = true;

    const matchedApp = apps.find(
      (item) => item.jobUrl && tabUrl && tabUrl.includes(item.jobUrl.slice(0, 30))
    ) || null;

    const packet = matchedApp
      ? {
          id: matchedApp.id,
          position: matchedApp.position,
          company: matchedApp.company,
          jobUrl: matchedApp.jobUrl,
          status: matchedApp.status,
          resumeId: matchedApp.resume ? String(matchedApp.resume) : undefined,
          screeningAnswers: matchedApp.screeningAnswers
        }
      : null;

    const resumeIdToFetch = preferredResumeId || (packet && packet.resumeId);
    if (!resume && online) {
      if (resumeIdToFetch) {
        resume = await fetchResumeAsDataUrl(resumeIdToFetch).catch(() => null);
      } else {
        const list = await fetchJson("/api/resumes").catch(() => []);
        const master = Array.isArray(list) ? (list.find((r) => r.isMaster) || list[0]) : null;
        if (master && master.id) {
          resume = await fetchResumeAsDataUrl(master.id).catch(() => null);
        }
      }
    }

    return { online, profile, packet, resume };
  } catch {
    return { online: false, profile, packet: null, resume };
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request && request.action === "GET_AUTOFILL_DATA") {
    const tabUrl = (sender.tab && sender.tab.url) || request.url || "";
    resolveAutofillBundle(tabUrl, request.resumeId)
      .then((bundle) => sendResponse(bundle))
      .catch(() => sendResponse({ online: false, profile: null, packet: null, resume: null }));
    return true;
  }

  if (request && request.action === "TRACK_APPLICATION") {
    fetch(`${API_BASE}/api/extension/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request.payload || {})
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        sendResponse({ ok: res.ok, data });
      })
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  return false;
});
