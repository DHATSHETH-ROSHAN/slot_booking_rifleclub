export const TOTAL_SLOTS = 7;
export const LOCK_CATEGORY_TO_OPEN_SIGHT = true;
export const COACH_SESSION_TIMEOUT_MINUTES = 15;

export const BATCH_DAYS = [
  { id: "tue_thu", label: "Tuesday & Thursday Batch" },
  { id: "wed_fri", label: "Wednesday & Friday Batch" },
];

export const SESSIONS = [
  { id: "evening_1", label: "Evening Session 1 (03:30 PM – 04:30 PM)" },
  { id: "evening_2", label: "Evening Session 2 (04:30 PM – 05:30 PM)" },
  { id: "evening_3", label: "Evening Session 3 (05:30 PM – 06:30 PM)" },
  { id: "evening_4", label: "Evening Session 4 (06:30 PM – 07:30 PM)" },
];

export const CATEGORIES = [
  "Open Sight (Beginner)",
  "10m Air Rifle (Peep Sight)",
  "50m Prone / 3P",
];

// Helper: First 4 letters of shooter's name (ignores spaces, lowercase)
export const getShooterPassword = (name = "") =>
  name.replace(/\s+/g, "").slice(0, 4).toLowerCase();

// Helper: Today's date as YYYY-MM-DD in IST
export const getTodayStr = () => {
  const istStr = new Date().toLocaleString("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return istStr; // YYYY-MM-DD
};

// Helper: Fetch current IST date/time from internet and pick nearest Batch + Session
export const getAutoScheduleFromTime = async () => {
  let dateObj = new Date();
  try {
    const res = await fetch("https://worldtimeapi.org/api/timezone/Asia/Kolkata");
    if (res.ok) {
      const data = await res.json();
      dateObj = new Date(data.datetime);
    }
  } catch {
    // Fallback to local system clock if network request is blocked
  }

  // Format date in IST (YYYY-MM-DD)
  const dateStr = dateObj.toLocaleString("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  // Get IST weekday and time in minutes
  const weekdayStr = dateObj.toLocaleString("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
  });
  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(dateObj);

  const hour = parseInt(timeParts.find((p) => p.type === "hour")?.value || "0", 10);
  const minute = parseInt(timeParts.find((p) => p.type === "minute")?.value || "0", 10);
  const totalMinutes = hour * 60 + minute;

  // Match Batch Day
  let batchId = "tue_thu";
  if (weekdayStr === "Wed" || weekdayStr === "Fri") {
    batchId = "wed_fri";
  }

  // Match nearest / active Session
  // Before 16:30 -> evening_1 (3:30 PM)
  // 16:30 - 17:29 -> evening_2 (4:30 PM)
  // 17:30 - 18:29 -> evening_3 (5:30 PM)
  // 18:30+ -> evening_4 (6:30 PM)
  let sessionId = "evening_1";
  if (totalMinutes >= 18 * 60 + 30) {
    sessionId = "evening_4";
  } else if (totalMinutes >= 17 * 60 + 30) {
    sessionId = "evening_3";
  } else if (totalMinutes >= 16 * 60 + 30) {
    sessionId = "evening_2";
  }

  return { dateStr, batchId, sessionId };
};