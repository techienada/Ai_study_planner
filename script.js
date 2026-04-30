const subjectForm = document.getElementById("subjectForm");
const plannerForm = document.getElementById("plannerForm");
const sampleButton = document.getElementById("sampleButton");
const exportButton = document.getElementById("exportButton");
const clearSubjectsButton = document.getElementById("clearSubjectsButton");
const clearPlanButton = document.getElementById("clearPlanButton");

const subjectList = document.getElementById("subjectList");
const subjectCount = document.getElementById("subjectCount");
const topPriority = document.getElementById("topPriority");
const topPriorityReason = document.getElementById("topPriorityReason");
const totalHours = document.getElementById("totalHours");
const hoursReason = document.getElementById("hoursReason");
const readinessScore = document.getElementById("readinessScore");
const readinessReason = document.getElementById("readinessReason");
const studyMode = document.getElementById("studyMode");
const modeReason = document.getElementById("modeReason");
const planOutput = document.getElementById("planOutput");
const summaryBanner = document.getElementById("summaryBanner");
const heroFocus = document.getElementById("heroFocus");

const subjectTemplate = document.getElementById("subjectTemplate");
const dayPlanTemplate = document.getElementById("dayPlanTemplate");

const STORAGE_KEY = "neuroplan-subjects";
let subjects = loadSubjects();
let latestPlan = [];

setDefaultDates();
renderSubjects();
renderInsights();

subjectForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const subject = {
    id: crypto.randomUUID(),
    name: document.getElementById("subjectName").value.trim(),
    difficulty: Number(document.getElementById("subjectDifficulty").value),
    confidence: Number(document.getElementById("subjectConfidence").value),
    examDate: document.getElementById("subjectExamDate").value,
    progress: Number(document.getElementById("subjectProgress").value),
    goal: document.getElementById("subjectGoal").value,
  };

  if (!subject.name || !subject.examDate) {
    return;
  }

  subjects.push(subject);
  persistSubjects();
  subjectForm.reset();
  document.getElementById("subjectDifficulty").value = "3";
  document.getElementById("subjectConfidence").value = "3";
  document.getElementById("subjectProgress").value = "35";
  document.getElementById("subjectGoal").value = "balanced";
  document.getElementById("subjectExamDate").value = shiftDate(7);
  renderSubjects();
  renderInsights();
});

plannerForm.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!subjects.length) {
    planOutput.className = "plan-grid empty-state";
    planOutput.textContent = "Add subjects first, then generate your smart plan.";
    return;
  }

  const plannerInput = {
    startDate: new Date(document.getElementById("startDate").value),
    planDays: Number(document.getElementById("planDays").value),
    dailyHours: Number(document.getElementById("dailyHours").value),
    sessionLength: Number(document.getElementById("sessionLength").value),
    energyPattern: document.getElementById("energyPattern").value,
    breakLength: Number(document.getElementById("breakLength").value),
  };

  latestPlan = generatePlan(plannerInput, subjects);
  renderPlan(latestPlan, plannerInput);
});

sampleButton.addEventListener("click", () => {
  subjects = [
    { id: crypto.randomUUID(), name: "Operating Systems", difficulty: 5, confidence: 2, examDate: shiftDate(5), progress: 30, goal: "catchup" },
    { id: crypto.randomUUID(), name: "Data Structures", difficulty: 4, confidence: 3, examDate: shiftDate(8), progress: 50, goal: "practice" },
    { id: crypto.randomUUID(), name: "Computer Networks", difficulty: 4, confidence: 2, examDate: shiftDate(11), progress: 40, goal: "revision" },
  ];

  persistSubjects();
  renderSubjects();
  renderInsights();
});

clearSubjectsButton.addEventListener("click", () => {
  subjects = [];
  latestPlan = [];
  persistSubjects();
  renderSubjects();
  renderInsights();
  clearRenderedPlan();
});

clearPlanButton.addEventListener("click", clearRenderedPlan);

exportButton.addEventListener("click", async () => {
  if (!latestPlan.length) {
    summaryBanner.className = "summary-banner empty-state";
    summaryBanner.textContent = "Generate a plan first, then use export to copy it.";
    return;
  }

  try {
    await navigator.clipboard.writeText(buildExportText(latestPlan));
    summaryBanner.className = "summary-banner";
    summaryBanner.textContent = "Study roadmap copied to clipboard. You can paste it into notes, docs, or your project demo.";
  } catch (error) {
    summaryBanner.className = "summary-banner";
    summaryBanner.textContent = "Clipboard access was blocked in this browser. Open developer tools or use Live Server for best results.";
  }
});

function renderSubjects() {
  subjectList.innerHTML = "";

  if (!subjects.length) {
    subjectList.className = "card-stack empty-state";
    subjectList.textContent = "Add a few subjects to unlock planner insights.";
    subjectCount.textContent = "0 subjects";
    heroFocus.textContent = "Waiting for subjects";
    return;
  }

  const ranked = getRankedSubjects(subjects);
  subjectList.className = "card-stack";
  subjectCount.textContent = `${subjects.length} subjects`;
  heroFocus.textContent = `${ranked[0].name} needs the most attention`;

  ranked.forEach((subject) => {
    const fragment = subjectTemplate.content.cloneNode(true);
    fragment.querySelector(".subject-title").textContent = subject.name;
    fragment.querySelector(".priority-chip").textContent = `Score ${subject.priorityScore.toFixed(1)}`;
    fragment.querySelector(".subject-meta").textContent =
      `Exam ${formatDate(subject.examDate)} • Difficulty ${subject.difficulty}/5 • Confidence ${subject.confidence}/5 • Progress ${subject.progress}%`;
    fragment.querySelector(".subject-insight").textContent = getSubjectInsight(subject);

    fragment.querySelector(".delete-button").addEventListener("click", () => {
      subjects = subjects.filter((item) => item.id !== subject.id);
      persistSubjects();
      renderSubjects();
      renderInsights();
    });

    subjectList.appendChild(fragment);
  });
}

function renderInsights() {
  if (!subjects.length) {
    topPriority.textContent = "No subject yet";
    topPriorityReason.textContent = "The planner will explain why a subject needs attention.";
    totalHours.textContent = "0.0 hrs";
    hoursReason.textContent = "Hours are estimated from remaining syllabus and risk level.";
    readinessScore.textContent = "0%";
    readinessReason.textContent = "Higher confidence and progress improve readiness.";
    studyMode.textContent = "Waiting";
    modeReason.textContent = "Best approach appears after subjects are added.";
    return;
  }

  const ranked = getRankedSubjects(subjects);
  const totalEstimatedHours = ranked.reduce((sum, subject) => sum + estimateSubjectHours(subject), 0);
  const readiness = Math.round(
    ranked.reduce((sum, subject) => sum + (subject.progress * 0.6 + subject.confidence * 8), 0) / ranked.length,
  );

  topPriority.textContent = ranked[0].name;
  topPriorityReason.textContent = getSubjectInsight(ranked[0]);
  totalHours.textContent = `${totalEstimatedHours.toFixed(1)} hrs`;
  hoursReason.textContent = "Calculated from syllabus gap, difficulty, and urgency to exam.";
  readinessScore.textContent = `${Math.min(readiness, 100)}%`;
  readinessReason.textContent = readiness >= 65 ? "You are on track, but targeted revision will help." : "Your plan should focus on coverage first, then fast revision.";

  const mode = getRecommendedMode(ranked);
  studyMode.textContent = mode.title;
  modeReason.textContent = mode.reason;
}

function generatePlan(plannerInput, subjectData) {
  const ranked = getRankedSubjects(subjectData);
  const sessionHours = plannerInput.sessionLength / 60;
  const sessionsPerDay = Math.max(1, Math.floor(plannerInput.dailyHours / sessionHours));
  const plan = [];
  let rotation = 0;

  for (let dayIndex = 0; dayIndex < plannerInput.planDays; dayIndex += 1) {
    const date = new Date(plannerInput.startDate);
    date.setDate(plannerInput.startDate.getDate() + dayIndex);

    const sessions = [];
    const focusSubject = ranked[dayIndex % ranked.length].name;

    for (let slot = 0; slot < sessionsPerDay; slot += 1) {
      const subject = ranked[(rotation + slot) % ranked.length];
      const strategy = getSessionStrategy(subject, slot, sessionsPerDay, plannerInput.energyPattern);

      sessions.push({
        title: `${subject.name} • ${strategy.label}`,
        duration: plannerInput.sessionLength,
        note: strategy.note,
      });

      if (slot < sessionsPerDay - 1) {
        sessions.push({
          title: "Break",
          duration: plannerInput.breakLength,
          note: "Short recovery break to improve retention before the next focus block.",
          isBreak: true,
        });
      }
    }

    rotation += 1;

    plan.push({
      date,
      focusSubject,
      sessions,
      totalHours: (sessionsPerDay * plannerInput.sessionLength) / 60,
    });
  }

  return plan;
}

function renderPlan(plan, plannerInput) {
  planOutput.innerHTML = "";
  planOutput.className = "plan-grid";

  const ranked = getRankedSubjects(subjects);
  const totalFocusHours = plan.reduce((sum, day) => sum + day.totalHours, 0);
  summaryBanner.className = "summary-banner";
  summaryBanner.textContent =
    `This ${plannerInput.planDays}-day roadmap schedules ${totalFocusHours.toFixed(1)} focused hours. ${ranked[0].name} is the main risk area, so the planner surfaces it early and repeats revision intelligently.`;

  plan.forEach((day, index) => {
    const fragment = dayPlanTemplate.content.cloneNode(true);
    fragment.querySelector(".day-label").textContent = `Day ${index + 1} • Focus on ${day.focusSubject}`;
    fragment.querySelector(".day-date").textContent = day.date.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "short",
    });
    fragment.querySelector(".day-hours").textContent = `${day.totalHours.toFixed(1)} hrs`;

    const sessionList = fragment.querySelector(".session-list");

    day.sessions.forEach((session) => {
      const node = document.createElement("article");
      node.className = "session-item";
      node.innerHTML = `
        <div>
          <strong>${session.title}</strong>
          <div class="session-note">${session.note}</div>
        </div>
        <div class="session-duration">${session.duration} min</div>
      `;

      if (session.isBreak) {
        node.style.borderColor = "rgba(85, 214, 190, 0.18)";
        node.style.background = "rgba(85, 214, 190, 0.08)";
      }

      sessionList.appendChild(node);
    });

    planOutput.appendChild(fragment);
  });
}

function clearRenderedPlan() {
  latestPlan = [];
  planOutput.className = "plan-grid empty-state";
  planOutput.textContent = "Your day-by-day study roadmap will appear here.";
  summaryBanner.className = "summary-banner empty-state";
  summaryBanner.textContent = "Generate a plan to see your personalized strategy summary.";
}

function getRankedSubjects(subjectData) {
  return subjectData
    .map((subject) => ({ ...subject, priorityScore: calculatePriorityScore(subject) }))
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

function calculatePriorityScore(subject) {
  const today = new Date();
  const examDate = new Date(subject.examDate);
  const msInDay = 1000 * 60 * 60 * 24;
  const daysLeft = Math.max(1, Math.ceil((examDate - today) / msInDay));
  const remainingSyllabus = 100 - subject.progress;

  const urgency = 14 / daysLeft;
  const difficulty = subject.difficulty * 2.2;
  const confidencePenalty = (6 - subject.confidence) * 1.8;
  const remainingWeight = remainingSyllabus / 12;
  const goalWeight = getGoalWeight(subject.goal);

  return urgency + difficulty + confidencePenalty + remainingWeight + goalWeight;
}

function estimateSubjectHours(subject) {
  const remainingSyllabus = 100 - subject.progress;
  const base = remainingSyllabus / 15;
  const complexity = subject.difficulty * 0.8;
  const confidenceGap = (6 - subject.confidence) * 0.7;
  return Math.max(2.5, base + complexity + confidenceGap + getGoalWeight(subject.goal));
}

function getGoalWeight(goal) {
  if (goal === "catchup") return 2.4;
  if (goal === "practice") return 1.6;
  if (goal === "revision") return 1.2;
  return 0.8;
}

function getSubjectInsight(subject) {
  const remainingSyllabus = 100 - subject.progress;
  return `${subject.name} ranks high because the exam is approaching, ${remainingSyllabus}% of the syllabus is still open, and your confidence is ${subject.confidence}/5.`;
}

function getRecommendedMode(rankedSubjects) {
  const highest = rankedSubjects[0];
  const remaining = 100 - highest.progress;

  if (remaining >= 55 || highest.goal === "catchup") {
    return {
      title: "Coverage first",
      reason: `Start with concept coverage for ${highest.name}, then transition into short revision cycles.`,
    };
  }

  if (highest.goal === "practice") {
    return {
      title: "Problem-solving mode",
      reason: `Use timed problems and worked examples because ${highest.name} benefits most from active recall.`,
    };
  }

  return {
    title: "Revision loop",
    reason: "Your subject mix is stable enough for repeated revision and spaced recall.",
  };
}

function getSessionStrategy(subject, slot, sessionsPerDay, energyPattern) {
  if (slot === sessionsPerDay - 1) {
    return {
      label: "Revision wrap-up",
      note: `End with recall, flashcards, and a quick self-test for ${subject.name}.`,
    };
  }

  if (energyPattern === "morning" && slot === 0) {
    return {
      label: "Deep concept block",
      note: `Use your highest-energy window for the toughest concepts in ${subject.name}.`,
    };
  }

  if (energyPattern === "evening" && slot >= Math.max(1, sessionsPerDay - 2)) {
    return {
      label: "Late focus session",
      note: "Reserve this slot for intense practice because your energy tends to peak later.",
    };
  }

  if (energyPattern === "shortburst") {
    return {
      label: "Quick sprint",
      note: "Work in fast cycles with short recall checks to keep concentration high.",
    };
  }

  if (subject.goal === "practice") {
    return {
      label: "Practice lab",
      note: `Solve mixed questions and review mistakes immediately for ${subject.name}.`,
    };
  }

  if (subject.goal === "catchup") {
    return {
      label: "Catch-up block",
      note: `Prioritize unfinished units and summary notes to close the biggest gaps in ${subject.name}.`,
    };
  }

  return {
    label: "Focus session",
    note: `Balanced concept review for ${subject.name}, tuned to its difficulty and exam urgency.`,
  };
}

function buildExportText(plan) {
  const lines = ["NeuroPlan Study Roadmap", ""];

  plan.forEach((day, index) => {
    lines.push(`Day ${index + 1} - ${day.date.toLocaleDateString("en-IN")}`);
    day.sessions.forEach((session) => {
      lines.push(`- ${session.title} (${session.duration} min)`);
      lines.push(`  ${session.note}`);
    });
    lines.push("");
  });

  return lines.join("\n");
}

function loadSubjects() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch (error) {
    return [];
  }
}

function persistSubjects() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function shiftDate(daysAhead) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

function setDefaultDates() {
  document.getElementById("startDate").value = shiftDate(0);
  document.getElementById("subjectExamDate").value = shiftDate(7);
}
