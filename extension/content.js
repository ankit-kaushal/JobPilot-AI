(function () {
  if (window.location.origin === "http://localhost:3000") return;

  const { normalizeProfile } = window.JobPilotDefaults;
  let lastTrackedApplicationId = null;
  let submitHooked = false;

  function normalizeText(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[*:\n\r\t]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanText(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function titleCaseSlug(slug) {
    return cleanText(String(slug || "").replace(/[-_]+/g, " "))
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function extractJobDetails(packet) {
    const href = window.location.href;
    const host = window.location.hostname.toLowerCase();
    const pathParts = window.location.pathname.split("/").filter(Boolean);

    let sourceLabel = `Extension (${host.replace(/^www\./, "")})`;
    let company = "";
    let title = "";
    let location = "";

    if (host.includes("greenhouse.io")) {
      sourceLabel = "Extension (Greenhouse)";
      company = cleanText(document.querySelector(".company-name")?.textContent) || titleCaseSlug(pathParts[0]);
      title = cleanText(document.querySelector(".app-title, h1.heading, h1")?.textContent);
      location = cleanText(document.querySelector(".location")?.textContent);
    } else if (host.includes("lever.co")) {
      sourceLabel = "Extension (Lever)";
      company = titleCaseSlug(pathParts[0]);
      title = cleanText(document.querySelector(".posting-headline h2, h2, h1")?.textContent);
      location = cleanText(document.querySelector(".posting-categories .location")?.textContent);
    } else if (host.includes("ashbyhq.com")) {
      sourceLabel = "Extension (Ashby)";
      company = titleCaseSlug(pathParts[0]);
      title = cleanText(document.querySelector("h1")?.textContent);
    } else if (host.includes("myworkdayjobs.com")) {
      sourceLabel = "Extension (Workday)";
      company = titleCaseSlug(host.split(".")[0]);
      title = cleanText(document.querySelector('[data-automation-id="jobPostingHeader"] h2, h1')?.textContent);
    } else if (host.includes("linkedin.com")) {
      sourceLabel = "Extension (LinkedIn)";
      title = cleanText(document.querySelector(".jobs-unified-top-card__job-title, .job-details-jobs-unified-top-card__job-title, h1")?.textContent);
      company = cleanText(document.querySelector(".jobs-unified-top-card__company-name a, .job-details-jobs-unified-top-card__company-name a, .jobs-unified-top-card__company-name")?.textContent);
      location = cleanText(document.querySelector(".jobs-unified-top-card__bullet")?.textContent);
    }

    if (!title) {
      title =
        cleanText(document.querySelector('h1, [data-qa="job-title"], [class*="job-title" i]')?.textContent) ||
        cleanText(document.querySelector('meta[property="og:title"]')?.getAttribute("content")) ||
        cleanText(document.title.split(/\s+[|\-–—]\s+/)[0]);
    }

    if (!company) {
      const ogSite = cleanText(document.querySelector('meta[property="og:site_name"]')?.getAttribute("content"));
      const domCompany = cleanText(document.querySelector('[data-qa="company-name"], .company-name')?.textContent);
      const titleParts = document.title.split(/\s+(?:at|@|\||\-|–|—)\s+/i).map(cleanText).filter(Boolean);
      const domainGuess = titleCaseSlug(host.replace(/^www\./, "").split(".")[0]);
      company = domCompany || (ogSite && !/greenhouse|lever|ashby|workday/i.test(ogSite) ? ogSite : "") || titleParts[1] || domainGuess;
    }

    if (!location) {
      const locText = cleanText(document.querySelector('[data-qa="location"], .location')?.textContent);
      if (locText && locText.length < 100) location = locText;
    }

    if (packet) {
      if (packet.position) title = packet.position;
      if (packet.company) company = packet.company;
    }

    const descriptionEl = document.querySelector('#content, .posting-description, [data-qa="job-description"], main');
    const description = cleanText(descriptionEl?.textContent || document.body?.innerText || "").slice(0, 8000);

    return {
      applicationId: lastTrackedApplicationId || (packet && packet.id) || undefined,
      jobUrl: href,
      title: title || "Role",
      company: company || "Company",
      location: location || undefined,
      description,
      sourceLabel
    };
  }

  function trackInBackground(payload, onDone) {
    chrome.runtime.sendMessage({ action: "TRACK_APPLICATION", payload }, (response) => {
      if (chrome.runtime.lastError || !response || !response.ok) {
        if (onDone) onDone(null);
        return;
      }
      if (response.data && response.data.id) {
        lastTrackedApplicationId = response.data.id;
      }
      if (onDone) onDone(response.data);
    });
  }

  function attachSubmitTracker(packet) {
    if (submitHooked) return;
    submitHooked = true;

    const recordSubmit = () => {
      const details = extractJobDetails(packet);
      trackInBackground({
        ...details,
        status: "applied",
        submitted: true,
        note: `Submitted via ${details.sourceLabel}`
      });
    };

    document.addEventListener("submit", () => {
      recordSubmit();
    }, true);

    document.addEventListener("click", (event) => {
      const btn = event.target && event.target.closest
        ? event.target.closest('button[type="submit"], input[type="submit"], button[id*="submit" i], button[class*="submit" i]')
        : null;
      if (btn) {
        recordSubmit();
      }
    }, true);
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  }

  function getFieldLabel(el) {
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel) return ariaLabel;

    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.innerText || "")
        .join(" ")
        .trim();
      if (text) return text;
    }

    if (el.id) {
      const explicitLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (explicitLabel && explicitLabel.innerText) return explicitLabel.innerText;
    }

    const parentLabel = el.closest("label");
    if (parentLabel && parentLabel.innerText) return parentLabel.innerText;

    const fieldContainer = el.closest(".field, .form-field, .application-question, [data-qa], fieldset, .form-group");
    if (fieldContainer) {
      const labelEl = fieldContainer.querySelector("label, legend, .label, .field-label");
      if (labelEl && labelEl.innerText) return labelEl.innerText;
    }

    if (el.placeholder) return el.placeholder;
    const prev = el.previousElementSibling;
    if (prev && prev.innerText) return prev.innerText;
    return el.name || el.id || "";
  }

  function setNativeValue(el, value) {
    const proto = el.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : el.tagName === "SELECT"
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function setSelectValue(select, targetValue) {
    const wanted = normalizeText(targetValue);
    if (!wanted) return false;
    const options = Array.from(select.options || []);
    const match =
      options.find((opt) => normalizeText(opt.value) === wanted || normalizeText(opt.textContent) === wanted) ||
      options.find((opt) => normalizeText(opt.textContent).includes(wanted) || (wanted.length > 2 && wanted.includes(normalizeText(opt.textContent))));
    if (!match || !match.value) return false;
    setNativeValue(select, match.value);
    return true;
  }

  function dataUrlToFile(resume) {
    if (!resume || !resume.dataUrl || !resume.name) return null;
    const parts = resume.dataUrl.split(",");
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/data:([^;]+)/);
    const mime = resume.type || (mimeMatch ? mimeMatch[1] : "application/pdf");
    const binary = atob(parts[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], resume.name, { type: mime });
  }

  function attachResume(fileInputs, resume) {
    const file = dataUrlToFile(resume);
    if (!file) return 0;
    let attached = 0;
    fileInputs.forEach((input) => {
      if (input.files && input.files.length > 0) return;
      const label = normalizeText(`${getFieldLabel(input)} ${input.name} ${input.id}`);
      if (label.includes("cover")) return;
      try {
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        attached += 1;
      } catch {
        // Site blocks programmatic file assignment.
      }
    });
    return attached;
  }

  function fillRadioGroups(profile, packet) {
    const radios = Array.from(document.querySelectorAll('input[type="radio"]')).filter(isVisible);
    if (radios.length === 0) return 0;
    const groups = new Map();
    radios.forEach((radio) => {
      const key = radio.name || getFieldLabel(radio.closest("fieldset") || radio);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(radio);
    });

    let filled = 0;
    groups.forEach((items) => {
      if (items.some((r) => r.checked)) return;
      const container = items[0].closest("fieldset, .field, .form-field, .application-question, .form-group");
      const question = normalizeText(container ? (container.querySelector("legend, label, .label")?.innerText || container.innerText) : getFieldLabel(items[0]));
      let desired = "";

      const custom = (profile.customAnswers || []).find((c) => {
        const q = normalizeText(c.question);
        return q && c.answer && (question.includes(q) || q.includes(question.slice(0, 40)));
      });
      if (custom) {
        desired = custom.answer;
      } else if (question.includes("authorized") || question.includes("work authorization") || question.includes("legally")) {
        desired = profile.workAuthorization;
      } else if (question.includes("sponsor") || question.includes("visa")) {
        desired = profile.needsSponsorship;
      } else if (question.includes("relocat")) {
        desired = profile.willingToRelocate;
      } else if (packet && Array.isArray(packet.screeningAnswers)) {
        const screen = packet.screeningAnswers.find((s) => question.includes(normalizeText(s.question)));
        if (screen) desired = screen.answer;
      }

      if (!desired) return;
      const wanted = normalizeText(desired);
      const match = items.find((r) => {
        const lbl = normalizeText(getFieldLabel(r));
        return normalizeText(r.value) === wanted || lbl === wanted || lbl.includes(wanted);
      });
      if (match) {
        match.click();
        filled += 1;
      }
    });
    return filled;
  }

  function matchCustomAnswer(haystack, profile, packet) {
    if (!haystack) return null;
    const customList = Array.isArray(profile.customAnswers) ? profile.customAnswers : [];
    const customHit = customList.find((item) => {
      const q = normalizeText(item.question);
      return q && item.answer && (haystack.includes(q) || q.includes(haystack.slice(0, 40)));
    });
    if (customHit) return customHit.answer;

    const screeningList = packet && Array.isArray(packet.screeningAnswers) ? packet.screeningAnswers : [];
    const screenHit = screeningList.find((item) => {
      const q = normalizeText(item.question);
      return q && item.answer && (haystack.includes(q) || q.includes(haystack.slice(0, 40)));
    });
    if (screenHit) return screenHit.answer;

    return null;
  }

  function resolveFieldValue(el, profile, packet, counters) {
    const label = normalizeText(getFieldLabel(el));
    const name = normalizeText(el.name || el.id || el.getAttribute("autocomplete"));
    const haystack = `${label} ${name}`.trim();
    if (!haystack) return null;

    const custom = matchCustomAnswer(haystack, profile, packet);
    if (custom) return custom;

    const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
    const fixed = Number(profile.currentFixedInr) || 0;
    const variable = Number(profile.currentVariableInr) || 0;
    const totalInr = fixed + variable;
    const totalLpa = totalInr > 0 ? String(Math.round((totalInr / 100000) * 100) / 100) : "";

    if ((haystack.includes("company") || haystack.includes("employer")) && !haystack.includes("website")) {
      const role = profile.work[counters.workCompany] || profile.work[0];
      if (role && role.company) {
        counters.workCompany += 1;
        return role.company;
      }
    }
    if ((haystack.includes("job title") || haystack === "title" || haystack.includes("role") || haystack.includes("position")) && !haystack.includes("headline") && profile.work.length > 0) {
      const role = profile.work[counters.workTitle] || profile.work[0];
      if (role && role.title) {
        counters.workTitle += 1;
        return role.title;
      }
    }
    if ((haystack.includes("school") || haystack.includes("university") || haystack.includes("college") || haystack.includes("institution")) && profile.education.length > 0) {
      const edu = profile.education[counters.eduSchool] || profile.education[0];
      if (edu && edu.institution) {
        counters.eduSchool += 1;
        return edu.institution;
      }
    }
    if (haystack.includes("degree") && profile.education.length > 0) {
      const edu = profile.education[counters.eduDegree] || profile.education[0];
      if (edu && edu.degree) {
        counters.eduDegree += 1;
        return edu.degree;
      }
    }
    if ((haystack.includes("field of study") || haystack.includes("major") || haystack.includes("discipline")) && profile.education.length > 0) {
      const edu = profile.education[counters.eduField] || profile.education[0];
      if (edu && edu.field) {
        counters.eduField += 1;
        return edu.field;
      }
    }

    if (haystack.includes("father")) return profile.fatherName || null;
    if (haystack.includes("mother")) return profile.motherName || null;
    if (haystack.includes("middle name") || name === "middle_name") return profile.middleName || null;
    if (haystack.includes("preferred name") || haystack.includes("nickname")) return profile.preferredName || null;
    if (haystack.includes("first name") || haystack.includes("given name") || name === "first_name" || name === "fname" || name === "given-name") {
      return profile.firstName || null;
    }
    if (haystack.includes("last name") || haystack.includes("family name") || haystack.includes("surname") || name === "last_name" || name === "lname" || name === "family-name") {
      return profile.lastName || null;
    }
    if (haystack.includes("full name") || haystack.includes("your name") || haystack.includes("candidate name") || name === "name") {
      return fullName || null;
    }
    if (haystack.includes("email") || haystack.includes("e-mail") || el.type === "email") return profile.email || null;
    if (haystack.includes("phone") || haystack.includes("mobile") || haystack.includes("contact number") || el.type === "tel") return profile.phone || null;
    if (haystack.includes("date of birth") || haystack.includes("birth date") || haystack.includes("birthday") || haystack === "dob") return profile.dateOfBirth || null;
    if (haystack.includes("pronoun")) return profile.pronouns || null;
    if (haystack.includes("gender")) return profile.gender || null;
    if (haystack.includes("headline")) return profile.headline || null;

    if (haystack.includes("linkedin")) return profile.linkedin || null;
    if (haystack.includes("github")) return profile.github || null;
    if (haystack.includes("portfolio")) return profile.portfolio || null;
    if (haystack.includes("website") || haystack.includes("personal site") || haystack.includes("url")) {
      return profile.website || profile.portfolio || null;
    }

    if (haystack.includes("street") || haystack.includes("address line 1") || haystack.includes("address1")) return profile.addressLine1 || null;
    if (haystack.includes("apartment") || haystack.includes("suite") || haystack.includes("address line 2") || haystack.includes("address2")) return profile.addressLine2 || null;
    if (haystack.includes("postal") || haystack.includes("zip") || haystack.includes("pincode") || haystack.includes("pin code")) return profile.postalCode || null;
    if (haystack.includes("state") || haystack.includes("province")) return profile.state || null;
    if (haystack.includes("country")) return profile.country || null;
    if (haystack.includes("preferred location")) return profile.preferredLocation || null;
    if (haystack.includes("city")) return profile.city || profile.currentLocation || null;
    if (haystack.includes("location") || haystack.includes("current place") || haystack.includes("address")) {
      return profile.currentLocation || profile.city || profile.addressLine1 || null;
    }

    if (haystack.includes("authorized to work") || haystack.includes("work authorization") || haystack.includes("legally authorized")) {
      return profile.workAuthorization || null;
    }
    if (haystack.includes("sponsor") || haystack.includes("visa")) return profile.needsSponsorship || null;
    if (haystack.includes("relocat")) return profile.willingToRelocate || null;
    if (haystack.includes("years of experience") || haystack.includes("total experience")) return profile.yearsExperience || null;
    if (haystack.includes("current fixed")) return haystack.includes("inr") ? profile.currentFixedInr || null : profile.currentFixedLpa || null;
    if (haystack.includes("current variable")) return haystack.includes("inr") ? profile.currentVariableInr || null : profile.currentVariableLpa || null;
    if (haystack.includes("expected salary") || haystack.includes("expected ctc") || haystack.includes("expected compensation") || haystack.includes("expected lpa")) {
      return profile.expectedLpa || null;
    }
    if (haystack.includes("current ctc") || haystack.includes("current salary") || haystack.includes("current compensation")) {
      return haystack.includes("inr") ? (totalInr > 0 ? String(totalInr) : null) : (totalLpa || null);
    }
    if (haystack.includes("notice period")) return profile.noticePeriod || null;
    if (haystack.includes("available to start") || haystack.includes("start date") || haystack.includes("earliest start")) {
      return profile.availableStart || null;
    }

    if (el.tagName === "TEXTAREA" && (haystack.includes("cover") || haystack.includes("note") || haystack.includes("message") || haystack.includes("why"))) {
      return (packet && packet.letter) || profile.coverLetter || null;
    }
    if (el.tagName === "TEXTAREA" && (haystack.includes("summary") || haystack.includes("about") || haystack.includes("bio"))) {
      return profile.summary || null;
    }

    return null;
  }

  function fillForm(rawProfile, packet, resume, userNote) {
    const profile = normalizeProfile(rawProfile);
    const allFields = Array.from(document.querySelectorAll("input, textarea, select")).filter(isVisible);
    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const counters = { workCompany: 0, workTitle: 0, eduSchool: 0, eduDegree: 0, eduField: 0 };

    let filledCount = 0;

    allFields.forEach((el) => {
      if (el.type === "hidden" || el.type === "password" || el.type === "file" || el.type === "radio" || el.type === "checkbox" || el.type === "submit" || el.type === "button") {
        return;
      }
      if (el.tagName !== "SELECT" && el.value && el.value.trim()) return;

      const value = resolveFieldValue(el, profile, packet, counters);
      if (!value) return;

      if (el.tagName === "SELECT") {
        if (setSelectValue(el, value)) filledCount += 1;
      } else {
        setNativeValue(el, value);
        filledCount += 1;
      }
    });

    filledCount += fillRadioGroups(profile, packet);
    const filesAttached = attachResume(fileInputs, resume);
    const jobDetails = extractJobDetails(packet);
    const customNote = cleanText(userNote);

    attachSubmitTracker(packet);

    if (filledCount > 0 || filesAttached > 0 || customNote) {
      trackInBackground({
        ...jobDetails,
        status: "saved",
        submitted: false,
        note: customNote || `Autofilled ${filledCount} fields via ${jobDetails.sourceLabel}`
      });
    }

    return {
      status: `Filled ${filledCount} field${filledCount === 1 ? "" : "s"}${filesAttached ? " + attached resume" : ""}!`,
      filledCount,
      trackedStatus: (filledCount > 0 || filesAttached > 0 || customNote) ? "saved" : null,
      jobDetails
    };
  }

  function looksLikeApplicationPage() {
    const inputs = Array.from(document.querySelectorAll("input, textarea, select")).filter(isVisible);
    const markers = ["email", "resume", "first name", "last name", "linkedin", "phone", "cover"];
    let hits = 0;
    for (const el of inputs) {
      const label = normalizeText(`${getFieldLabel(el)} ${el.name} ${el.type}`);
      if (markers.some((m) => label.includes(m))) hits += 1;
      if (hits >= 2) return true;
    }
    return false;
  }

  chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request && request.action === "AUTOFILL") {
      const result = fillForm(request.profile, request.packet, request.resume, request.note);
      sendResponse(result);
      return true;
    }
    if (request && request.action === "EXTRACT_JOB") {
      sendResponse({ jobDetails: extractJobDetails(request.packet) });
      return true;
    }
    return false;
  });

  if (looksLikeApplicationPage()) {
    chrome.runtime.sendMessage({ action: "GET_AUTOFILL_DATA", url: window.location.href }, (bundle) => {
      if (chrome.runtime.lastError || !bundle || !bundle.profile) return;
      if (bundle.profile.autoFill) {
        fillForm(bundle.profile, bundle.packet, bundle.resume);
      }
    });
  }
})();
