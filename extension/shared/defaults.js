(function (globalScope) {
  const INR_PER_LPA = 100000;

  const DEFAULT_PROFILE = {
    autoFill: false,
    firstName: "",
    middleName: "",
    lastName: "",
    preferredName: "",
    fatherName: "",
    motherName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    pronouns: "",
    gender: "",
    headline: "",
    linkedin: "",
    github: "",
    portfolio: "",
    website: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    currentLocation: "",
    preferredLocation: "",
    work: [],
    education: [],
    workAuthorization: "",
    needsSponsorship: "",
    willingToRelocate: "",
    yearsExperience: "",
    currentFixedInr: "",
    currentFixedLpa: "",
    currentVariableInr: "",
    currentVariableLpa: "",
    expectedLpa: "",
    noticePeriod: "",
    availableStart: "",
    summary: "",
    coverLetter: "",
    customAnswers: []
  };

  function str(value) {
    return value == null ? "" : String(value).trim();
  }

  function inrToLpa(raw) {
    const num = Number(raw);
    if (!str(raw) || !Number.isFinite(num) || num < 0) return "";
    return String(Math.round((num / INR_PER_LPA) * 100) / 100);
  }

  function lpaToInr(raw) {
    const num = Number(raw);
    if (!str(raw) || !Number.isFinite(num) || num < 0) return "";
    return String(Math.round(num * INR_PER_LPA));
  }

  function normalizeProfile(raw, preference) {
    const data = raw && typeof raw === "object" ? raw : {};
    const fullName = str(data.name);
    const parts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];
    const firstName = str(data.firstName) || parts[0] || "";
    const lastName = str(data.lastName) || parts.slice(1).join(" ") || "";

    const fixedInr = str(data.currentFixedInr) || lpaToInr(str(data.currentFixedLpa));
    const fixedLpa = str(data.currentFixedLpa) || inrToLpa(fixedInr);
    const varInr = str(data.currentVariableInr) || lpaToInr(str(data.currentVariableLpa));
    const varLpa = str(data.currentVariableLpa) || inrToLpa(varInr);

    const workRaw = Array.isArray(data.work)
      ? data.work
      : Array.isArray(data.workExperience)
        ? data.workExperience
        : [];

    const eduRaw = Array.isArray(data.education) ? data.education : [];
    const customRaw = Array.isArray(data.customAnswers) ? data.customAnswers : [];

    const preferredLoc = Array.isArray(data.preferredLocations)
      ? data.preferredLocations.map(str).filter(Boolean).join(", ")
      : str(data.preferredLocation ?? data.preferredLocations);

    const autoFillPref =
      typeof data.autoFill === "boolean"
        ? data.autoFill
        : Boolean(preference && preference.browserAutomation && preference.browserAutomation.autoFill);

    return {
      ...DEFAULT_PROFILE,
      autoFill: autoFillPref,
      firstName,
      middleName: str(data.middleName),
      lastName,
      preferredName: str(data.preferredName),
      fatherName: str(data.fatherName),
      motherName: str(data.motherName),
      email: str(data.email),
      phone: str(data.phone),
      dateOfBirth: str(data.dateOfBirth),
      pronouns: str(data.pronouns),
      gender: str(data.gender),
      headline: str(data.headline),
      linkedin: str(data.linkedin ?? data.linkedinUrl),
      github: str(data.github ?? data.githubUrl),
      portfolio: str(data.portfolio ?? data.portfolioUrl),
      website: str(data.website ?? data.websiteUrl),
      addressLine1: str(data.addressLine1),
      addressLine2: str(data.addressLine2),
      city: str(data.city),
      state: str(data.state),
      postalCode: str(data.postalCode),
      country: str(data.country),
      currentLocation: str(data.currentLocation),
      preferredLocation: preferredLoc,
      work: workRaw.map((item) => ({
        company: str(item && item.company),
        title: str(item && item.title),
        startDate: str(item && item.startDate).slice(0, 10),
        endDate: str(item && item.endDate).slice(0, 10),
        current: Boolean(item && item.current),
        summary: str(item && item.summary)
      })),
      education: eduRaw.map((item) => ({
        institution: str(item && (item.institution ?? item.school)),
        degree: str(item && item.degree),
        field: str(item && (item.field ?? item.major)),
        startYear: str(item && item.startYear),
        endYear: str(item && item.endYear)
      })),
      workAuthorization: str(data.workAuthorization),
      needsSponsorship: str(data.needsSponsorship),
      willingToRelocate: str(data.willingToRelocate),
      yearsExperience: str(data.yearsExperience ?? data.yearsOfExperience),
      currentFixedInr: fixedInr,
      currentFixedLpa: fixedLpa,
      currentVariableInr: varInr,
      currentVariableLpa: varLpa,
      expectedLpa: str(data.expectedLpa),
      noticePeriod: str(data.noticePeriod),
      availableStart: str(data.availableStart),
      summary: str(data.summary),
      coverLetter: str(data.coverLetter ?? data.defaultCoverLetter),
      customAnswers: customRaw.map((item) => ({
        question: str(item && item.question),
        answer: str(item && item.answer)
      }))
    };
  }

  function toJobPilotPayload(profile) {
    const fullName = [str(profile.firstName), str(profile.lastName)].filter(Boolean).join(" ").trim();
    return {
      name: fullName || "Candidate",
      firstName: str(profile.firstName),
      middleName: str(profile.middleName),
      lastName: str(profile.lastName),
      preferredName: str(profile.preferredName),
      fatherName: str(profile.fatherName),
      motherName: str(profile.motherName),
      email: str(profile.email),
      phone: str(profile.phone),
      dateOfBirth: str(profile.dateOfBirth),
      pronouns: str(profile.pronouns),
      gender: str(profile.gender),
      headline: str(profile.headline),
      linkedinUrl: str(profile.linkedin),
      githubUrl: str(profile.github),
      portfolioUrl: str(profile.portfolio),
      websiteUrl: str(profile.website),
      addressLine1: str(profile.addressLine1),
      addressLine2: str(profile.addressLine2),
      city: str(profile.city),
      state: str(profile.state),
      postalCode: str(profile.postalCode),
      country: str(profile.country),
      currentLocation: str(profile.currentLocation),
      preferredLocations: str(profile.preferredLocation),
      workAuthorization: str(profile.workAuthorization),
      needsSponsorship: str(profile.needsSponsorship),
      willingToRelocate: str(profile.willingToRelocate),
      yearsOfExperience: str(profile.yearsExperience),
      currentFixedInr: str(profile.currentFixedInr),
      currentFixedLpa: str(profile.currentFixedLpa),
      currentVariableInr: str(profile.currentVariableInr),
      currentVariableLpa: str(profile.currentVariableLpa),
      expectedLpa: str(profile.expectedLpa),
      noticePeriod: str(profile.noticePeriod),
      availableStart: str(profile.availableStart),
      summary: str(profile.summary),
      defaultCoverLetter: str(profile.coverLetter),
      workExperience: Array.isArray(profile.work) ? profile.work : [],
      education: Array.isArray(profile.education) ? profile.education : [],
      customAnswers: Array.isArray(profile.customAnswers) ? profile.customAnswers : []
    };
  }

  globalScope.JobPilotDefaults = {
    INR_PER_LPA,
    DEFAULT_PROFILE,
    inrToLpa,
    lpaToInr,
    normalizeProfile,
    toJobPilotPayload
  };
})(typeof globalThis !== "undefined" ? globalThis : self);
