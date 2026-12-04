(function () {
  "use strict";

  const DRAFT_KEY = "motijheelCvBuilderDraftV1";
  const templateNames = {
    "modern-blue": "Modern Blue", "corporate-navy": "Corporate Navy", "elegant-grey": "Elegant Grey",
    "minimal-white": "Minimal White", "professional-sidebar": "Professional Sidebar", "modern-executive": "Modern Executive",
    "europass-classic": "Europass Classic", "europass-modern": "Europass Modern", "europass-blue": "Europass Blue"
  };
  const professionalTemplates = ["modern-blue", "corporate-navy", "elegant-grey", "minimal-white", "professional-sidebar", "modern-executive"];
  const europassTemplates = ["europass-classic", "europass-modern", "europass-blue"];
  const stepLabels = ["Format & style", "Personal details", "Experience", "Education & skills", "Download"];
  const skillCategories = ["Professional Skills", "Technical Skills", "Soft Skills", "Language Skills"];
  const cefrLevels = ["Native", "C2", "C1", "B2", "B1", "A2", "A1"];
  const languageCompetencies = ["Listening", "Reading", "Spoken interaction", "Spoken production", "Writing"];
  const optionalNames = ["Professional Certifications", "Training", "Projects", "Awards and Achievements", "Volunteer Experience", "Publications", "Hobbies and Interests", "References", "Career Objective"];
  const optionalFields = {
    "Professional Certifications": "certifications", "Training": "training", "Projects": "projects",
    "Awards and Achievements": "awards", "Volunteer Experience": "volunteer", "Publications": "publications",
    "Hobbies and Interests": "hobbies", "References": "references", "Career Objective": "objective"
  };

  const state = {
    step: 0, format: "professional", template: "modern-blue", color: "#1557a6", photo: "",
    profile: {},     experiences: [{}], education: [{}], languages: [], skills: {}, optional: {}, optionalData: {}
  };
  let toastTimer;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const escapeHtml = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const safeUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch (_) { return ""; }
  };

  function showToast(message, isError) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.toggle("error", Boolean(isError));
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function setFormat(format, skipCapture) {
    state.format = format === "europass" ? "europass" : "professional";
    document.body.classList.toggle("europass-mode", state.format === "europass");
    $$('input[name="cvFormat"]').forEach((input) => { input.checked = input.value === state.format; });
    $$(".format-option").forEach((option) => option.classList.toggle("selected", $("input", option).checked));
    const templates = state.format === "europass" ? europassTemplates : professionalTemplates;
    if (!templates.includes(state.template)) state.template = templates[0];
    renderTemplateChoices();
    if (!skipCapture) captureState();
  }

  function renderTemplateChoices() {
    const templates = state.format === "europass" ? europassTemplates : professionalTemplates;
    const select = $("#templateSelect");
    select.innerHTML = templates.map((id) => `<option value="${id}">${templateNames[id]}</option>`).join("");
    select.value = state.template;
    $("#templateChips").innerHTML = templates.map((id) =>
      `<button type="button" class="template-chip${state.template === id ? " active" : ""}" data-template="${id}">${templateNames[id]}</button>`
    ).join("");
  }

  function updateColor(color, updatePicker) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;
    state.color = color;
    document.documentElement.style.setProperty("--accent", color);
    $$(".swatch").forEach((button) => button.classList.toggle("active", button.dataset.color.toLowerCase() === color.toLowerCase()));
    if (updatePicker) $("#customColor").value = color;
    renderPreview();
  }

  function setStep(index) {
    state.step = Math.max(0, Math.min(4, index));
    $$(".step-pane").forEach((pane, i) => pane.classList.toggle("active", i === state.step));
    $("#stepCounter").textContent = `STEP ${state.step + 1} OF 5`;
    $("#stepName").textContent = stepLabels[state.step];
    $("#progressValue").style.width = `${(state.step + 1) * 20}%`;
    $("#previousStep").disabled = state.step === 0;
    $("#previousStep").style.visibility = state.step === 0 ? "hidden" : "visible";
    $("#nextStep").innerHTML = state.step === 4 ? "<span>Finish</span> <b>✓</b>" : "<span>Next step</span> <b>→</b>";
    $("#stepDots").innerHTML = stepLabels.map((label, i) =>
      `<span class="step-dot${i === state.step ? " active" : ""}${i < state.step ? " complete" : ""}"><b>${i < state.step ? "✓" : i + 1}</b><span>${label}</span></span>`
    ).join("");
    if (state.step === 4) renderFinalSummary();
    document.querySelectorAll(".step-pane.active input, .step-pane.active textarea, .step-pane.active select").forEach((el) => {
      if (el.dataset.field && state.profile[el.dataset.field] !== undefined) el.value = state.profile[el.dataset.field];
    });
    saveDraft(false);
  }

  function newExperience(data) {
    const item = data || {};
    const index = $$("#experienceList .repeat-card").length + 1;
    return `<article class="repeat-card" data-kind="experience">
      <div class="repeat-card-head"><b>Experience ${index}</b><button type="button" class="remove-button" data-remove aria-label="Remove experience">Remove ×</button></div>
      <div class="repeat-grid">
        ${repeatField("Job title", "title", item.title, "e.g. Senior Product Designer")}
        ${repeatField("Company name", "company", item.company, "Company or employer")}
        ${repeatField("Location", "location", item.location, "City, Country")}
        <div class="repeat-field"><label>Employment type</label><select class="control" data-prop="type">${optionMarkup(["", "Full-time", "Part-time", "Contract", "Freelance", "Internship"], item.type, "Select type")}</select></div>
        ${repeatField("Start date", "start", item.start, "e.g. Jan 2021")}
        ${repeatField("End date", "end", item.end, "e.g. Present")}
        <div class="repeat-field wide"><label>Responsibilities</label><textarea class="control" data-prop="responsibilities" rows="3" placeholder="Describe your core responsibilities...">${escapeHtml(item.responsibilities)}</textarea></div>
        <div class="repeat-field wide"><label>Key achievements</label><textarea class="control" data-prop="achievements" rows="2" placeholder="Share measurable results and accomplishments...">${escapeHtml(item.achievements)}</textarea></div>
      </div>
      <label class="checkbox-field"><input type="checkbox" data-prop="current"${item.current ? " checked" : ""}> I currently work here</label>
    </article>`;
  }

  function newEducation(data) {
    const item = data || {};
    const index = $$("#educationList .repeat-card").length + 1;
    return `<article class="repeat-card" data-kind="education">
      <div class="repeat-card-head"><b>Education ${index}</b><button type="button" class="remove-button" data-remove aria-label="Remove education">Remove ×</button></div>
      <div class="repeat-grid">
        ${repeatField("Degree / qualification", "degree", item.degree, "e.g. BSc in Computer Science")}
        ${repeatField("Institution name", "institution", item.institution, "University or institution")}
        ${repeatField("Location", "location", item.location, "City, Country")}
        ${repeatField("Study field", "field", item.field, "e.g. Information Systems")}
        ${repeatField("Start year", "start", item.start, "e.g. 2018")}
        ${repeatField("End year", "end", item.end, "e.g. 2022")}
        ${repeatField("Grade / CGPA", "grade", item.grade, "Optional")}
        <div class="repeat-field wide"><label>Additional information</label><textarea class="control" data-prop="details" rows="2" placeholder="Honours, coursework or other details...">${escapeHtml(item.details)}</textarea></div>
      </div>
    </article>`;
  }

  function newLanguage(data) {
    const item = data || {};
    const index = $$("#languageList .repeat-card").length + 1;
    return `<article class="repeat-card language-card" data-kind="language">
      <div class="repeat-card-head"><b>Language ${index}</b><button type="button" class="remove-button" data-remove aria-label="Remove language">Remove ×</button></div>
      <div class="repeat-grid"><div class="repeat-field"><label>Language</label><input class="control" data-prop="name" value="${escapeHtml(item.name)}" placeholder="e.g. English"></div>
      <div class="language-level-grid">${languageCompetencies.map((label) => `<div class="repeat-field"><label>${label}</label><select class="control" data-prop="${label.toLowerCase().replaceAll(" ", "-")}">${optionMarkup(["", ...cefrLevels], item[label.toLowerCase().replaceAll(" ", "-")], "Level")}</select></div>`).join("")}</div></div>
    </article>`;
  }

  function repeatField(label, prop, value, placeholder) {
    return `<div class="repeat-field"><label>${label}</label><input class="control" data-prop="${prop}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder || "")}"></div>`;
  }

  function optionMarkup(options, selected, emptyLabel) {
    return options.map((option) => `<option value="${escapeHtml(option)}"${option === (selected || "") ? " selected" : ""}>${escapeHtml(option || emptyLabel || "Select")}</option>`).join("");
  }

  function addRepeat(type, data) {
    const target = type === "experience" ? "#experienceList" : type === "education" ? "#educationList" : "#languageList";
    const html = type === "experience" ? newExperience(data) : type === "education" ? newEducation(data) : newLanguage(data);
    $(target).insertAdjacentHTML("beforeend", html);
    captureState();
  }

  function readRepeater(selector) {
    return $$(selector + " .repeat-card").map((card) => {
      const item = {};
      $$("[data-prop]", card).forEach((field) => {
        item[field.dataset.prop] = field.type === "checkbox" ? field.checked : field.value.trim();
      });
      return item;
    });
  }

  function renderSkillGroups() {
    $("#skillGroups").innerHTML = skillCategories.map((category) => {
      const key = category.toLowerCase().replaceAll(" ", "-");
      const values = state.skills[key] || [];
      return `<div class="skill-group" data-skill-group="${key}"><div class="skill-group-title">${category}</div>
        <div class="skill-input-row"><input class="control skill-entry" placeholder="Add a skill and press Enter" aria-label="Add ${category}"><button class="skill-add" type="button" aria-label="Add ${category}">＋</button></div>
        <div class="skill-tags">${values.map((skill, i) => `<span class="skill-tag">${escapeHtml(skill)}<button type="button" data-remove-skill="${i}" aria-label="Remove ${escapeHtml(skill)}">×</button></span>`).join("")}</div></div>`;
    }).join("");
  }

  function renderOptionalPicker() {
    $("#optionalPicker").innerHTML = optionalNames.map((name) => {
      const key = optionalFields[name];
      return `<label class="optional-choice"><input type="checkbox" data-optional="${key}"${state.optional[key] ? " checked" : ""}> ${name}</label>`;
    }).join("");
    renderOptionalSections();
  }

  function renderOptionalSections() {
    $("#optionalSections").innerHTML = optionalNames.filter((name) => state.optional[optionalFields[name]]).map((name) => {
      const key = optionalFields[name];
      const values = state.optionalData[key] || {};
      if (key === "references") {
        return `<div class="optional-section-card" data-optional-card="${key}"><div class="optional-title-row"><h5>${name}</h5><button type="button" class="remove-button" data-remove-optional="${key}">Remove ×</button></div>
          <div class="fields-grid">${[
            ["Reference name", "name", "e.g. Sam Taylor"], ["Designation", "designation", "e.g. Department Head"],
            ["Organization", "organization", "Company or institution"], ["Email", "email", "name@example.com"],
            ["Phone number", "phone", "+880 1XXX XXXXXX"]
          ].map(([label, prop, placeholder]) => `<div class="field"><label>${label}</label><input class="control" data-opt-prop="${prop}" value="${escapeHtml(values[prop] || "")}" placeholder="${placeholder}"></div>`).join("")}</div></div>`;
      }
      return `<div class="optional-section-card" data-optional-card="${key}"><div class="optional-title-row"><h5>${name}</h5><button type="button" class="remove-button" data-remove-optional="${key}">Remove ×</button></div>
        <textarea class="control" data-opt-prop="text" rows="3" placeholder="Add relevant details...">${escapeHtml(values.text || "")}</textarea></div>`;
    }).join("");
  }

  function captureState() {
    $$("[data-field]").forEach((field) => { state.profile[field.dataset.field] = field.value.trim(); });
    state.experiences = readRepeater("#experienceList");
    state.education = readRepeater("#educationList");
    state.languages = readRepeater("#languageList");
    $$("[data-skill-group]").forEach((group) => {
      state.skills[group.dataset.skillGroup] = $$(".skill-tag", group).map((tag) => tag.firstChild.textContent.trim());
    });
    $$("[data-optional-card]").forEach((card) => {
      const item = {};
      $$("[data-opt-prop]", card).forEach((field) => { item[field.dataset.optProp] = field.value.trim(); });
      state.optionalData[card.dataset.optionalCard] = item;
    });
    state.template = $("#templateSelect").value || state.template;
    renderPreview();
  }

  function contentItems() {
    const p = state.profile;
    const location = [p.city, p.country].filter(Boolean).join(", ");
    const contacts = [
      p.email && `<a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a>`,
      p.phone && escapeHtml(p.phone),
      p.whatsapp && `WhatsApp ${escapeHtml(p.whatsapp)}`,
      location && escapeHtml(location),
      p.linkedin && `<a href="${escapeHtml(safeUrl(p.linkedin) || "#")}">LinkedIn</a>`,
      p.website && `<a href="${escapeHtml(safeUrl(p.website) || "#")}">Website</a>`
    ].filter(Boolean);
    const sections = [];
    if (p.summary || p.aboutMe) sections.push(sectionHtml("Profile", `<p>${escapeHtml(p.summary || p.aboutMe)}</p>`));
    const experienceItems = state.experiences.filter((e) => [e.title, e.company, e.responsibilities, e.achievements].some(Boolean)).map((e) =>
      itemHtml(e.title, [e.company, e.location, e.type].filter(Boolean).join(" · "), [e.start, e.current ? "Present" : e.end].filter(Boolean).join(" – "), [e.responsibilities, e.achievements].filter(Boolean).join("\n"))
    ).join("");
    if (experienceItems) sections.push(sectionHtml(state.format === "europass" ? "Work Experience" : "Experience", experienceItems, true));
    const educationItems = state.education.filter((e) => [e.degree, e.institution, e.details].some(Boolean)).map((e) =>
      itemHtml(e.degree, [e.institution, e.location, e.field].filter(Boolean).join(" · "), [e.start, e.end].filter(Boolean).join(" – "), [e.grade && `Grade: ${e.grade}`, e.details].filter(Boolean).join("\n"))
    ).join("");
    if (educationItems) sections.push(sectionHtml(state.format === "europass" ? "Education and Training" : "Education", educationItems, true));
    const skillList = Object.entries(state.skills).map(([category, values]) => {
      if (!values || !values.length) return "";
      return `<p><b>${escapeHtml(category.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()))}</b>: ${values.map(escapeHtml).join(" · ")}</p>`;
    }).join("");
    if (skillList) sections.push(sectionHtml(state.format === "europass" ? "Personal Skills" : "Skills", skillList));
    if (state.format === "europass") {
      const languageItems = state.languages.filter((lang) => lang.name).map((lang) => {
        const levels = languageCompetencies.map((label) => {
          const key = label.toLowerCase().replaceAll(" ", "-");
          return lang[key] ? `${label}: ${lang[key]}` : "";
        }).filter(Boolean).join(" · ");
        return itemHtml(lang.name, levels, "", "");
      }).join("");
      const tongue = p.motherTongue ? `<p><b>Mother tongue:</b> ${escapeHtml(p.motherTongue)}</p>` : "";
      if (languageItems || tongue) sections.push(sectionHtml("Language Skills", tongue + languageItems, true));
      [["Communication Skills", p.communicationSkills], ["Organisational Skills", p.organisationalSkills], ["Job-related Skills", p.jobRelatedSkills], ["Digital Skills", p.digitalSkills]].forEach(([title, value]) => {
        if (value) sections.push(sectionHtml(title, `<p>${escapeHtml(value)}</p>`));
      });
    } else if (p.drivingLicence) sections.push(sectionHtml("Additional Information", `<p><b>Driving licence:</b> ${escapeHtml(p.drivingLicence)}</p>`));
    if (p.nationality || p.birthDate || p.gender || p.address || p.drivingLicence && state.format === "europass") {
      const personal = [
        p.address && `Address: ${p.address}`, p.nationality && `Nationality: ${p.nationality}`,
        p.birthDate && `Date of birth: ${p.birthDate}`, p.gender && `Gender: ${p.gender}`,
        p.drivingLicence && state.format === "europass" && `Driving licence: ${p.drivingLicence}`
      ].filter(Boolean).map((line) => `<p>${escapeHtml(line)}</p>`).join("");
      sections.push(sectionHtml("Personal Information", personal));
    }
    if (state.optional.objective && state.optionalData.objective && state.optionalData.objective.text) sections.unshift(sectionHtml("Career Objective", `<p>${escapeHtml(state.optionalData.objective.text)}</p>`));
    optionalNames.filter((name) => state.optional[optionalFields[name]] && optionalFields[name] !== "objective").forEach((name) => {
      const key = optionalFields[name], values = state.optionalData[key] || {};
      if (key === "references") {
        const hasReference = Object.values(values).some(Boolean);
        if (hasReference) sections.push(sectionHtml(name, itemHtml(values.name, [values.designation, values.organization].filter(Boolean).join(" · "), "", [values.email, values.phone].filter(Boolean).join(" · ")), true));
      } else if (values.text) sections.push(sectionHtml(name, `<p>${escapeHtml(values.text)}</p>`));
    });
    if (p.aboutMe && p.summary && state.format === "europass") sections.unshift(sectionHtml("About Me", `<p>${escapeHtml(p.aboutMe)}</p>`));
    return { contacts, sections };
  }

  function sectionHtml(title, body, raw) {
    return `<section class="cv-section"><h2>${escapeHtml(title)}</h2>${raw ? body : body}</section>`;
  }

  function itemHtml(title, sub, date, details) {
    return `<div class="cv-item">${title || date ? `<div class="cv-item-top"><b>${escapeHtml(title || "")}</b>${date ? `<span class="cv-item-date">${escapeHtml(date)}</span>` : ""}</div>` : ""}
      ${sub ? `<div class="cv-item-sub">${escapeHtml(sub)}</div>` : ""}${details ? `<div class="cv-item-desc">${escapeHtml(details)}</div>` : ""}</div>`;
  }

  function renderPreview() {
    const preview = $("#cvPreview");
    const name = state.profile.fullName || "";
    const title = state.profile.jobTitle || "";
    const content = contentItems();
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "CV";
    const classNames = {
      "modern-blue": "", "corporate-navy": "", "elegant-grey": "cv-template-elegant", "minimal-white": "cv-template-minimal",
      "professional-sidebar": "cv-template-sidebar", "modern-executive": "cv-template-executive",
      "europass-classic": "cv-template-europass-classic", "europass-modern": "cv-template-europass-modern", "europass-blue": "cv-template-europass-blue"
    };
    preview.className = `cv-document template-${state.template}${classNames[state.template] ? " " + classNames[state.template] : ""}`;
    preview.style.setProperty("--cv-accent", state.color);
    preview.style.setProperty("--cv-tint", hexTint(state.color));
    const bodySections = state.template === "professional-sidebar" ? (() => {
      const sidebarPattern = /<h2>(?:Profile|Personal Information|Skills|Personal Skills|Language Skills|Additional Information)<\/h2>/i;
      const sidebar = content.sections.filter((section) => sidebarPattern.test(section)).join("");
      const main = content.sections.filter((section) => !sidebarPattern.test(section)).join("");
      return `<div class="cv-side-col">${sidebar}</div><div class="cv-main-col">${main}</div>`;
    })() : content.sections.join("");
    preview.innerHTML = `<header class="cv-header">${state.photo ? `<img class="cv-photo" src="${state.photo}" alt="Profile photo">` : `<div class="cv-monogram">${escapeHtml(initials)}</div>`}
      <div class="cv-head-copy"><h1>${escapeHtml(name || "Your Name")}</h1>${title ? `<p>${escapeHtml(title)}</p>` : ""}
      ${content.contacts.length ? `<div class="cv-contact-line">${content.contacts.join(" &nbsp;·&nbsp; ")}</div>` : ""}</div></header>
      <div class="cv-body">${content.sections.length ? bodySections : `<div class="cv-placeholder"><strong>Your CV is taking shape</strong><span>Enter your details to see them here.</span></div>`}</div>`;
  }

  function hexTint(hex) {
    const number = parseInt(hex.slice(1), 16);
    const r = (number >> 16) & 255, g = (number >> 8) & 255, b = number & 255;
    const mix = (channel) => Math.round(channel + (255 - channel) * .91);
    return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
  }

  function renderFinalSummary() {
    const counts = [
      [state.experiences.filter((item) => item.title || item.company).length, "Experiences"],
      [state.education.filter((item) => item.degree || item.institution).length, "Qualifications"],
      [Object.values(state.skills).flat().length, "Skills"]
    ];
    $("#finalSummary").innerHTML = counts.map(([count, label]) => `<div class="summary-pill"><b>${count}</b><small>${label} added</small></div>`).join("");
  }

  function validatePersonal() {
    const fullName = $("#fullName"), email = $("#email");
    const nameError = !fullName.value.trim() ? "Please enter your full name." : "";
    const emailValue = email.value.trim();
    const emailError = !emailValue ? "Please enter your email address." : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue) ? "Enter a valid email address." : "";
    fullName.classList.toggle("invalid", Boolean(nameError));
    email.classList.toggle("invalid", Boolean(emailError));
    $('[data-error="fullName"]').textContent = nameError;
    $('[data-error="email"]').textContent = emailError;
    if (nameError || emailError) {
      (nameError ? fullName : email).focus();
      showToast("Please check the highlighted required details.", true);
      return false;
    }
    return true;
  }

  function serializeState() {
    captureState();
    return JSON.stringify({
      format: state.format, template: state.template, color: state.color, photo: state.photo, profile: state.profile,
      experiences: state.experiences, education: state.education, languages: state.languages, skills: state.skills,
      optional: state.optional, optionalData: state.optionalData, step: state.step
    });
  }

  function saveDraft(showMessage) {
    try {
      localStorage.setItem(DRAFT_KEY, serializeWithoutCapture());
      if (showMessage) showToast("Progress saved in this browser.");
    } catch (error) {
      if (showMessage) showToast("Could not save your draft. Your browser storage may be full.", true);
    }
  }

  function serializeWithoutCapture() {
    return JSON.stringify({
      format: state.format, template: state.template, color: state.color, photo: state.photo, profile: state.profile,
      experiences: state.experiences, education: state.education, languages: state.languages, skills: state.skills,
      optional: state.optional, optionalData: state.optionalData, step: state.step
    });
  }

  function restoreDraft() {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (!saved) return false;
      const draft = JSON.parse(saved);
      if (!draft || typeof draft !== "object") return false;
      state.format = draft.format === "europass" ? "europass" : "professional";
      state.template = templateNames[draft.template] ? draft.template : (state.format === "europass" ? "europass-classic" : "modern-blue");
      state.color = /^#[0-9a-f]{6}$/i.test(draft.color) ? draft.color : "#1557a6";
      state.photo = typeof draft.photo === "string" && draft.photo.startsWith("data:image/") ? draft.photo : "";
      state.profile = draft.profile && typeof draft.profile === "object" ? draft.profile : {};
      state.experiences = Array.isArray(draft.experiences) ? draft.experiences : [];
      state.education = Array.isArray(draft.education) ? draft.education : [];
      state.languages = Array.isArray(draft.languages) ? draft.languages : [];
      state.skills = draft.skills && typeof draft.skills === "object" ? draft.skills : {};
      state.optional = draft.optional && typeof draft.optional === "object" ? draft.optional : {};
      state.optionalData = draft.optionalData && typeof draft.optionalData === "object" ? draft.optionalData : {};
      state.step = Number.isInteger(draft.step) ? Math.min(4, Math.max(0, draft.step)) : 0;
      return true;
    } catch (_) { return false; }
  }

  function applyState() {
    setFormat(state.format, true);
    renderTemplateChoices();
    $("#templateSelect").value = state.template;
    updateColor(state.color, true);
    $$("[data-field]").forEach((field) => { field.value = state.profile[field.dataset.field] || ""; });
    $("#experienceList").innerHTML = "";
    state.experiences.forEach((item) => $("#experienceList").insertAdjacentHTML("beforeend", newExperience(item)));
    $("#educationList").innerHTML = "";
    state.education.forEach((item) => $("#educationList").insertAdjacentHTML("beforeend", newEducation(item)));
    $("#languageList").innerHTML = "";
    state.languages.forEach((item) => $("#languageList").insertAdjacentHTML("beforeend", newLanguage(item)));
    renderSkillGroups();
    renderOptionalPicker();
    updatePhotoPreview();
    setStep(state.step);
    captureState();
  }

  function updatePhotoPreview() {
    $("#photoPreview").innerHTML = state.photo ? `<img src="${state.photo}" alt="Uploaded profile photo">` : "<span>👤</span>";
  }

  function togglePreview(open) {
    const preview = $("#previewColumn");
    const overlay = $("#mobilePreviewOverlay");
    const button = $("#mobilePreviewButton");
    const isMobile = window.matchMedia("(max-width: 760px)").matches;
    if (!isMobile) return;
    preview.classList.toggle("mobile-open", open);
    overlay.classList.toggle("visible", open);
    overlay.setAttribute("aria-hidden", String(!open));
    button.classList.toggle("hidden", open);
    document.body.style.overflow = open ? "hidden" : "";
  }

  function collectPlainText() {
    const p = state.profile;
    const lines = [];
    const push = (value) => { if (value) lines.push(value); };
    const title = (value) => lines.push({ heading: value });
    push(p.fullName || "Your Name");
    push(p.jobTitle);
    push([p.email, p.phone, p.whatsapp, [p.city, p.country].filter(Boolean).join(", ")].filter(Boolean).join(" | "));
    push([p.linkedin, p.website].filter(Boolean).join(" | "));
    const content = contentItems();
    content.sections.forEach((section) => {
      const wrapper = document.createElement("div");
      wrapper.innerHTML = section;
      const heading = $("h2", wrapper);
      if (heading) title(heading.textContent);
      $$(".cv-section p, .cv-item", wrapper).forEach((item) => {
        if (item.classList.contains("cv-item")) {
          const top = $(".cv-item-top", item), sub = $(".cv-item-sub", item), desc = $(".cv-item-desc", item);
          if (top) push([$("b", top) && $("b", top).textContent, $(".cv-item-date", top) && $(".cv-item-date", top).textContent].filter(Boolean).join(" | "));
          if (sub) push(sub.textContent);
          if (desc) push(desc.textContent);
        } else push(item.textContent);
      });
    });
    return lines;
  }

  async function downloadPdf() {
    if (!validatePersonal()) { setStep(1); return; }
    if (!window.html2canvas || !window.jspdf || !window.jspdf.jsPDF) {
      showToast("PDF tools did not load. Check your internet connection and try again.", true);
      return;
    }
    const button = $("#downloadPdf");
    button.disabled = true;
    button.querySelector("b").textContent = "Preparing PDF…";
    let staging;
    try {
      captureState();
      staging = document.createElement("div");
      staging.style.cssText = "position:fixed;left:-12000px;top:0;width:794px;background:#fff;z-index:-1;";
      const clone = $("#cvPreview").cloneNode(true);
      clone.style.width = "794px";
      clone.style.maxWidth = "none";
      clone.style.minHeight = "1123px";
      clone.style.height = "auto";
      clone.style.overflow = "visible";
      clone.style.boxShadow = "none";
      clone.querySelectorAll("a").forEach((link) => { link.style.color = "inherit"; link.style.textDecoration = "none"; });
      staging.appendChild(clone);
      document.body.appendChild(staging);
      if (state.photo) {
        const photo = $("img", clone);
        if (photo && !photo.complete) await new Promise((resolve) => { photo.onload = resolve; photo.onerror = resolve; });
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const canvas = await window.html2canvas(clone, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false, windowWidth: 1000 });
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      const margin = 10, pageWidth = 210, pageHeight = 297;
      const printableWidth = pageWidth - margin * 2, printableHeight = pageHeight - margin * 2;
      const pxPerMm = canvas.width / printableWidth;
      const maxSlice = Math.floor(printableHeight * pxPerMm);
      let startY = 0, page = 0;
      const sectionTops = Array.from(clone.querySelectorAll(".cv-section")).map((section) => {
        const rect = section.getBoundingClientRect();
        return Math.max(0, Math.round((rect.top - clone.getBoundingClientRect().top) * 2));
      }).filter((top) => top > 0);
      while (startY < canvas.height) {
        let endY = Math.min(startY + maxSlice, canvas.height);
        if (endY < canvas.height) {
          const possible = sectionTops.filter((top) => top > startY + maxSlice * .55 && top <= endY).sort((a, b) => b - a);
          if (possible.length) endY = possible[0];
        }
        const sliceHeight = endY - startY;
        if (sliceHeight <= 0) throw new Error("Unable to paginate the CV preview.");
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;
        pageCanvas.getContext("2d").drawImage(canvas, 0, startY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
        const image = pageCanvas.toDataURL("image/jpeg", .95);
        if (page > 0) pdf.addPage("a4", "portrait");
        pdf.addImage(image, "JPEG", margin, margin, printableWidth, sliceHeight / pxPerMm, undefined, "FAST");
        startY = endY;
        page += 1;
      }
      pdf.save(`${fileBaseName(state.profile.fullName || "professional-cv")}.pdf`);
      showToast("Your A4 PDF has been downloaded.");
    } catch (error) {
      console.error("PDF export failed:", error);
      showToast("PDF export failed. Please try again or save the page as PDF from your browser.", true);
    } finally {
      if (staging && staging.parentNode) staging.parentNode.removeChild(staging);
      button.disabled = false;
      button.querySelector("b").textContent = "Download PDF";
    }
  }

  async function downloadWord() {
    if (!validatePersonal()) { setStep(1); return; }
    const docx = window.docx;
    if (!docx || !docx.Document || !docx.Packer) {
      showToast("Word tools did not load. Check your internet connection and try again.", true);
      return;
    }
    const button = $("#downloadWord");
    button.disabled = true;
    button.querySelector("b").textContent = "Preparing Word…";
    try {
      captureState();
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, ImageRun } = docx;
      const children = [];
      const addText = (text, options) => children.push(new Paragraph({ children: [new TextRun({ text, ...options })], spacing: { after: 100 } }));
      const addHeading = (text) => children.push(new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 100 }, keepNext: true }));
      const p = state.profile;
      if (state.photo && ImageRun) {
        const base64 = state.photo.split(",")[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const mime = state.photo.slice(5, state.photo.indexOf(";"));
        try {
          children.push(new Paragraph({ children: [new ImageRun({ data: bytes, transformation: { width: 92, height: 92 }, type: mime === "image/png" ? "png" : "jpg" })], spacing: { after: 120 } }));
        } catch (error) { console.warn("The profile image could not be added to the Word document.", error); }
      }
      children.push(new Paragraph({ text: p.fullName || "Your Name", heading: HeadingLevel.TITLE, alignment: AlignmentType.LEFT, spacing: { after: 70 } }));
      if (p.jobTitle) children.push(new Paragraph({ children: [new TextRun({ text: p.jobTitle, color: state.color.replace("#", ""), bold: true, size: 23 })], spacing: { after: 100 } }));
      const contacts = [p.email, p.phone, p.whatsapp, [p.city, p.country].filter(Boolean).join(", ")].filter(Boolean);
      if (contacts.length) addText(contacts.join("  |  "), { color: "64748B", size: 18 });
      if (p.linkedin || p.website) addText([p.linkedin, p.website].filter(Boolean).join("  |  "), { color: "64748B", size: 18 });
      collectPlainText().slice(4).forEach((line) => {
        if (line && typeof line === "object" && line.heading) addHeading(line.heading);
        else if (line) addText(line, { size: 20 });
      });
      const documentFile = new Document({
        sections: [{
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 850, right: 900, bottom: 850, left: 900 } } },
          children
        }]
      });
      const blob = await Packer.toBlob(documentFile);
      saveBlob(blob, `${fileBaseName(p.fullName || "professional-cv")}.docx`);
      showToast("Your editable Word document has been downloaded.");
    } catch (error) {
      console.error("Word export failed:", error);
      showToast("Word export failed. Please try again.", true);
    } finally {
      button.disabled = false;
      button.querySelector("b").textContent = "Download Word";
    }
  }

  function fileBaseName(name) {
    return String(name).normalize("NFKD").replace(/[^\w -]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "professional-cv";
  }

  function saveBlob(blob, filename) {
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setImportStatus(message, isError, progress) {
    const status = $("#importStatus");
    status.classList.add("visible");
    status.classList.toggle("error", Boolean(isError));
    status.innerHTML = `${escapeHtml(message)}${typeof progress === "number" ? `<progress max="100" value="${Math.max(0, Math.min(100, progress))}"></progress>` : ""}`;
  }

  async function extractFileText(file) {
    const extension = file.name.split(".").pop().toLowerCase();
    const bytes = await file.arrayBuffer();
    if (extension === "pdf") {
      if (!window.pdfjsLib) throw new Error("The PDF reader could not load. Check your internet connection and try again.");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
      const pages = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        let previousY = null;
        const pageText = content.items.map((item) => {
          const value = item.str || "";
          const y = item.transform && item.transform.length > 5 ? item.transform[5] : null;
          const separator = previousY !== null && y !== null && Math.abs(y - previousY) > 2 ? "\n" : " ";
          if (y !== null) previousY = y;
          return `${separator}${value}`;
        }).join("").trim();
        pages.push(pageText);
        setImportStatus(`Reading PDF page ${pageNumber} of ${pdf.numPages}…`, false, Math.round(pageNumber / pdf.numPages * 100));
      }
      return pages.join("\n");
    }
    if (extension === "docx") {
      if (!window.mammoth) throw new Error("The Word reader could not load. Check your internet connection and try again.");
      const result = await window.mammoth.extractRawText({ arrayBuffer: bytes });
      return result.value || "";
    }
    if (["jpg", "jpeg", "png"].includes(extension)) {
      if (!window.Tesseract) throw new Error("The image text reader could not load. Check your internet connection and try again.");
      const result = await window.Tesseract.recognize(file, "eng", {
        logger: (event) => {
          if (event.status === "recognizing text") setImportStatus("Recognizing text in your image…", false, Math.round((event.progress || 0) * 100));
        }
      });
      return result.data && result.data.text ? result.data.text : "";
    }
    throw new Error("Choose a PDF, DOCX, JPG or PNG file.");
  }

  function sectionText(lines, headings) {
    const matcher = new RegExp(`^(?:${headings})\\s*[:\\-–]?\\s*(.*)$`, "i");
    const headingMatcher = /^(?:SUMMARY|PROFILE|ABOUT(?: ME)?|OBJECTIVE|WORK EXPERIENCE|PROFESSIONAL EXPERIENCE|EMPLOYMENT HISTORY|EDUCATION|EDUCATION AND TRAINING|SKILLS|CORE COMPETENCIES|CERTIFICATIONS|LANGUAGES|PROJECTS|REFERENCES|TECHNICAL SKILLS|KEY SKILLS)\s*[:\-–]?\s*$/i;
    const start = lines.findIndex((line) => matcher.test(line.trim()));
    if (start < 0) return "";
    const first = lines[start].trim().match(matcher);
    const result = first && first[1] ? [first[1]] : [];
    for (let i = start + 1; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (headingMatcher.test(line)) break;
      if (line) result.push(line);
    }
    return result.join("\n").trim();
  }

  function importResumeText(text) {
    const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
    const normalized = lines.join("\n");
    const email = normalized.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const phone = normalized.match(/(?:\+\s?\d{1,3}[\s().-]?)?(?:\(?\d{2,5}\)?[\s().-]?)?\d[\d\s().-]{6,}\d/);
    const linkedIn = normalized.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[^\s,;]+/i);
    const website = normalized.match(/https?:\/\/[^\s,;]+/i) || normalized.match(/\bwww\.[^\s,;]+/i);
    const ignored = /^(resume|curriculum vitae|curriculum|cv|profile|personal details|personal information|contact|contact details|contact information|professional summary|professional experience|work experience|employment history|career objective|objective|about me|skills|core competencies|education and training)$/i;
    const candidateName = lines.find((line) => line.length > 2 && line.length < 65 && !ignored.test(line) &&
      !/@|https?:|linkedin|www\.|^\+?[\d(]/i.test(line) && !/^(experience|education|references|projects|certifications|languages|awards|training)$/i.test(line));
    const nextLines = candidateName ? lines.slice(lines.indexOf(candidateName) + 1) : lines;
    const candidateTitle = nextLines.find((line) => line.length > 3 && line.length < 80 &&
      !/@|https?:|linkedin|www\.|^\+?[\d(]/i.test(line) && !/^(experience|education|skills|summary|profile|contact|work history|professional summary|personal details|personal information|professional experience|work experience|career objective|objective)$/i.test(line));
    const summary = sectionText(lines, "professional summary|summary|profile|about me|about|career objective|objective");
    let updated = 0;
    const fillIfEmpty = (key, value) => {
      const field = $(`[data-field="${key}"]`);
      const clean = String(value || "").trim();
      if (field && clean && !field.value.trim()) {
        field.value = clean;
        updated += 1;
      }
    };
    fillIfEmpty("fullName", candidateName);
    fillIfEmpty("jobTitle", candidateTitle);
    fillIfEmpty("email", email && email[0]);
    fillIfEmpty("phone", phone && phone[0].replace(/\s+/g, " ").trim());
    fillIfEmpty("linkedin", linkedIn && (/^https?:/i.test(linkedIn[0]) ? linkedIn[0] : `https://${linkedIn[0]}`));
    fillIfEmpty("website", website && (/^https?:/i.test(website[0]) ? website[0] : `https://${website[0]}`));
    fillIfEmpty("summary", summary);
    const skillText = sectionText(lines, "skills|core competencies|technical skills|key skills");
    if (skillText) {
      const importedSkills = skillText.split(/[,\n;|•·]/).map((skill) => skill.replace(/^[-*]\s*/, "").trim()).filter((skill) => skill.length > 1 && skill.length < 48);
      state.skills["professional-skills"] = Array.from(new Set([...(state.skills["professional-skills"] || []), ...importedSkills])).slice(0, 30);
      renderSkillGroups();
      if (importedSkills.length) updated += importedSkills.length;
    }
    captureState();
    saveDraft(false);
    return { updated, hasText: Boolean(normalized.trim()) };
  }

  async function handleResumeImport(file) {
    if (!file) return;
    const allowed = /\.(pdf|docx|jpe?g|png)$/i.test(file.name);
    if (!allowed) {
      setImportStatus("Unsupported file. Choose a PDF, DOCX, JPG or PNG file.", true);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setImportStatus("This file is larger than 15 MB. Choose a smaller file.", true);
      return;
    }
    setImportStatus(`Reading ${file.name} locally…`, false, 0);
    try {
      const text = await extractFileText(file);
      if (!text.trim()) {
        setImportStatus("No selectable text was found. For scanned PDFs, upload a JPG/PNG image instead, or enter details manually.", true);
        return;
      }
      const result = importResumeText(text);
      setImportStatus(result.updated
        ? `Read complete. ${result.updated} detail${result.updated === 1 ? "" : "s"} added where fields were empty. Review your information in the next steps.`
        : "Read complete. No blank fields matched automatically; your current details were kept unchanged.", false);
      showToast("CV data imported. Review the pre-filled fields.");
    } catch (error) {
      console.error("CV import failed:", error);
      setImportStatus(error.message || "Could not read this file. Try another PDF, DOCX or image.", true);
    } finally {
      $("#cvImportFile").value = "";
    }
  }

  function addSkill(input) {
    const group = input.closest("[data-skill-group]");
    const value = input.value.trim();
    if (!group || !value) return;
    const key = group.dataset.skillGroup;
    state.skills[key] = state.skills[key] || [];
    if (state.skills[key].some((skill) => skill.toLowerCase() === value.toLowerCase())) {
      showToast("That skill is already in your list.");
      return;
    }
    state.skills[key].push(value);
    renderSkillGroups();
    captureState();
    const nextInput = $(`[data-skill-group="${key}"] .skill-entry`);
    nextInput.focus();
  }

  function startBuilder(format) {
    if (format) setFormat(format);
    document.querySelector("#builder").scrollIntoView({ behavior: "smooth" });
    setStep(0);
    if (window.matchMedia("(max-width: 760px)").matches) togglePreview(false);
  }

  function initialize() {
    $("#currentYear").textContent = String(new Date().getFullYear());
    $("#experienceList").innerHTML = newExperience();
    $("#educationList").innerHTML = newEducation();
    renderSkillGroups();
    renderOptionalPicker();
    renderTemplateChoices();
    const hadDraft = restoreDraft();
    applyState();
    if (hadDraft && (state.profile.fullName || state.experiences.length || state.education.length)) {
      showToast("Your saved draft has been restored.");
    }

    document.addEventListener("input", (event) => {
      const target = event.target;
      if (target.matches("[data-field], [data-prop], [data-opt-prop]")) {
        captureState();
        saveDraft(false);
        if (target.id === "fullName" || target.id === "email") {
          target.classList.remove("invalid");
          const error = $(`[data-error="${target.id}"]`);
          if (error) error.textContent = "";
        }
      }
    });
    document.addEventListener("change", (event) => {
      const target = event.target;
      if (target.matches('input[name="cvFormat"]')) setFormat(target.value);
      else if (target.id === "templateSelect") { state.template = target.value; renderTemplateChoices(); captureState(); }
      else if (target.matches("[data-optional]")) {
        state.optional[target.dataset.optional] = target.checked;
        renderOptionalSections();
        captureState();
      } else if (target.id === "photoUpload" && target.files && target.files[0]) {
        const file = target.files[0];
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { showToast("Choose a JPG, PNG or WebP image.", true); target.value = ""; return; }
        if (file.size > 3 * 1024 * 1024) { showToast("Your photo must be smaller than 3 MB.", true); target.value = ""; return; }
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result);
          if (file.type === "image/webp") {
            const image = new Image();
            image.onload = () => {
              const canvas = document.createElement("canvas");
              canvas.width = image.naturalWidth;
              canvas.height = image.naturalHeight;
              canvas.getContext("2d").drawImage(image, 0, 0);
              state.photo = canvas.toDataURL("image/png");
              updatePhotoPreview(); renderPreview(); saveDraft(false);
            };
            image.onerror = () => showToast("We couldn't convert that image. Please try a JPG or PNG.", true);
            image.src = result;
          } else {
            state.photo = result; updatePhotoPreview(); renderPreview(); saveDraft(false);
          }
        };
        reader.onerror = () => showToast("We couldn't read that image. Please try another file.", true);
        reader.readAsDataURL(file);
      } else if (target.id === "cvImportFile" && target.files && target.files[0]) {
        handleResumeImport(target.files[0]);
      } else if (target.id === "customColor") updateColor(target.value, false);
    });
    document.addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target) return;
      if (target.matches("[data-format-choice]")) startBuilder(target.dataset.formatChoice);
      else if (target.matches("[data-template]")) { state.template = target.dataset.template; $("#templateSelect").value = state.template; renderTemplateChoices(); captureState(); }
      else if (target.matches(".swatch")) updateColor(target.dataset.color, true);
      else if (target.matches("[data-add]")) addRepeat(target.dataset.add);
      else if (target.matches("[data-remove]")) {
        const card = target.closest(".repeat-card");
        if (card) { card.remove(); captureState(); }
      } else if (target.matches(".skill-add")) addSkill($(".skill-entry", target.closest(".skill-group")));
      else if (target.matches("[data-remove-skill]")) {
        const group = target.closest("[data-skill-group]");
        state.skills[group.dataset.skillGroup].splice(Number(target.dataset.removeSkill), 1);
        renderSkillGroups(); captureState();
      } else if (target.matches("[data-remove-optional]")) {
        state.optional[target.dataset.removeOptional] = false;
        renderOptionalPicker(); captureState();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target.matches(".skill-entry")) { event.preventDefault(); addSkill(event.target); }
    });
    $("#heroStart").addEventListener("click", () => startBuilder());
    $("#headerStart").addEventListener("click", () => startBuilder());
    $("#closingStart").addEventListener("click", () => startBuilder());
    $("#navCreate").addEventListener("click", () => setStep(0));
    $("#footerCreate").addEventListener("click", () => setStep(0));
    $$("[data-format-link]").forEach((link) => link.addEventListener("click", () => startBuilder(link.dataset.formatLink)));
    $("#nextStep").addEventListener("click", () => {
      captureState();
      if (state.step === 1 && !validatePersonal()) return;
      if (state.step < 4) {
        setStep(state.step + 1);
        if (state.step === 4) $("#finalSummary").scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else {
        downloadPdf();
      }
    });
    $("#previousStep").addEventListener("click", () => setStep(state.step - 1));
    $("#saveProgress").addEventListener("click", () => { captureState(); saveDraft(true); });
    $("#clearData").addEventListener("click", () => {
      if (!window.confirm("Clear all CV data and remove the saved draft from this browser? This cannot be undone.")) return;
      localStorage.removeItem(DRAFT_KEY);
      state.step = 0; state.format = "professional"; state.template = "modern-blue"; state.color = "#1557a6"; state.photo = "";
      state.profile = {}; state.experiences = [{}]; state.education = [{}]; state.languages = []; state.skills = {}; state.optional = {}; state.optionalData = {};
      applyState();
      captureState();
      showToast("Your CV data and saved draft have been cleared.");
    });
    $("#removePhoto").addEventListener("click", () => {
      state.photo = ""; $("#photoUpload").value = ""; updatePhotoPreview(); renderPreview(); saveDraft(false);
    });
    $("#downloadPdf").addEventListener("click", downloadPdf);
    $("#downloadWord").addEventListener("click", downloadWord);
    $("#mobilePreviewButton").addEventListener("click", () => { renderPreview(); togglePreview(true); });
    $("#closePreview").addEventListener("click", () => togglePreview(false));
    $("#mobilePreviewOverlay").addEventListener("click", () => togglePreview(false));
    $("#menuToggle").addEventListener("click", () => {
      const open = $("#mainNav").classList.toggle("open");
      $("#menuToggle").setAttribute("aria-expanded", String(open));
    });
    $$("#mainNav a").forEach((link) => link.addEventListener("click", () => {
      $("#mainNav").classList.remove("open");
      $("#menuToggle").setAttribute("aria-expanded", "false");
    }));
    window.addEventListener("resize", () => { if (!window.matchMedia("(max-width: 760px)").matches) togglePreview(false); });
  }

  initialize();
})();
