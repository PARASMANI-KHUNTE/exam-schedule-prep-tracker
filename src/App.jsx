import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'exam_prep_tracker_dec2026_v3';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PREP_LEVELS = [
  { value: 0, label: 'None' },
  { value: 20, label: 'Started' },
  { value: 40, label: 'Basics' },
  { value: 60, label: 'Halfway' },
  { value: 80, label: 'Almost Ready' },
  { value: 100, label: 'Mastered' },
];

const INITIAL_COURSES = [
  { id: 'CAPCTT1', code: 'CAPCTT1', title: 'Machine Learning', dateDisplay: '01-12-2026', examDateISO: '2026-12-01T14:00:00+05:30', endDateISO: '2026-12-01T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'theory', prepDone: false, examFinished: false, units: [true, false, false, false, false], prep: 20, priority: 9 },
  { id: 'CAPCTT2', code: 'CAPCTT2', title: 'Computer Graphics and Multimedia', dateDisplay: '03-12-2026', examDateISO: '2026-12-03T14:00:00+05:30', endDateISO: '2026-12-03T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'theory', prepDone: false, examFinished: false, units: [true, false, false, false, false], prep: 20, priority: 8 },
  { id: 'CAPCTT3', code: 'CAPCTT3', title: 'Data Mining and Data Warehousing', dateDisplay: '07-12-2026', examDateISO: '2026-12-07T14:00:00+05:30', endDateISO: '2026-12-07T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'theory', prepDone: false, examFinished: false, units: [false, false, false, false, false], prep: 0, priority: 7 },
  { id: 'CAPCTD3', code: 'CAPCTD3', title: 'Data Science using Python', dateDisplay: '09-12-2026', examDateISO: '2026-12-09T14:00:00+05:30', endDateISO: '2026-12-09T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'theory', prepDone: false, examFinished: false, units: [true, true, false, false, false], prep: 40, priority: 6 },
  { id: 'CAPCTD5', code: 'CAPCTD5', title: 'Network Security', dateDisplay: '11-12-2026', examDateISO: '2026-12-11T14:00:00+05:30', endDateISO: '2026-12-11T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'theory', prepDone: false, examFinished: false, units: [false, false, false, false, false], prep: 0, priority: 5 },
  { id: 'CAPCLD1', code: 'CAPCLD1', title: 'Lab based on V/Vi', dateDisplay: '27-11-2026', examDateISO: '2026-11-27T14:00:00+05:30', endDateISO: '2026-11-27T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'practical', prepDone: false, examFinished: false, units: null, prep: 0, priority: 5 },
  { id: 'CAPCPF1', code: 'CAPCPF1', title: 'Minor Project', dateDisplay: '25-11-2026', examDateISO: '2026-11-25T14:00:00+05:30', endDateISO: '2026-11-25T17:30:00+05:30', reportingTime: '14:00', startTime: '14:00', endTime: '17:30', type: 'project', prepDone: false, examFinished: false, units: null, prep: 0, priority: 6 },
];

const panelClass = 'rounded-2xl border border-slate-800/90 bg-slate-900/85 shadow-xl backdrop-blur-md';
const buttonBase = 'cursor-pointer rounded-xl border text-xs font-semibold transition-all';

function compareChronological(a, b) {
  if (a.examDateISO && b.examDateISO) return new Date(a.examDateISO) - new Date(b.examDateISO);
  if (a.examDateISO) return -1;
  if (b.examDateISO) return 1;
  return a.code.localeCompare(b.code);
}

function isExamPassed(course, nowMs = Date.now()) {
  if (!course.endDateISO) return false;
  return nowMs > new Date(course.endDateISO).getTime();
}

function normalizeMarks(value, max) {
  if (value === '' || value === null || value === undefined) return '';
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return Math.round(Math.max(0, Math.min(max, num)) * 100) / 100;
}

function getCourseMarksSummary(course) {
  const isSingleMarks = course.type !== 'theory';
  const hasInternal = course.internalMarks !== '' && course.internalMarks !== null && course.internalMarks !== undefined;
  const hasSem = course.semMarks !== '' && course.semMarks !== null && course.semMarks !== undefined;
  const hasSingle = course.marks100 !== '' && course.marks100 !== null && course.marks100 !== undefined;
  const internalVal = hasInternal ? Number(course.internalMarks) : 0;
  const semVal = hasSem ? Number(course.semMarks) : 0;
  const singleVal = hasSingle ? Number(course.marks100) : 0;
  const totalMarks = isSingleMarks ? singleVal : Math.round((internalVal + semVal) * 100) / 100;
  const hasAnyMarks = isSingleMarks ? hasSingle : (hasInternal || hasSem);
  return { isSingleMarks, internalVal, semVal, totalMarks, hasAnyMarks };
}

function cloneInitialCourses() {
  const nowMs = Date.now();
  return INITIAL_COURSES.map((course) => ({
    ...course,
    prepDone: Boolean(course.prepDone),
    prepBackup: null,
    examFinished: Boolean(course.examFinished) || isExamPassed(course, nowMs),
    internalMarks: '',
    semMarks: '',
    marks100: '',
    units: Array.isArray(course.units) ? [...course.units] : null,
  })).sort(compareChronological);
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { courses: cloneInitialCourses(), activeFilter: 'all', customOrderActive: false, expandedBreakdowns: {}, expandedCards: {} };

    const saved = JSON.parse(raw);
    const baseById = new Map(INITIAL_COURSES.map((course) => [course.id, course]));
    const courses = [];

    if (Array.isArray(saved.courses)) {
      saved.courses.forEach((item) => {
        const base = baseById.get(item?.id);
        if (!base) return;
        const units = base.type === 'theory'
          ? Array.isArray(item.units) && item.units.length === 5
            ? item.units.map(Boolean)
            : [...base.units]
          : null;
        courses.push({
          ...base,
          prepDone: Boolean(item.prepDone),
          prepBackup: normalizePrepBackup(item.prepBackup),
          examFinished: Boolean(item.examFinished ?? item.done) || isExamPassed(base),
          internalMarks: normalizeMarks(item.internalMarks, 30),
          semMarks: normalizeMarks(item.semMarks, 70),
          marks100: normalizeMarks(item.marks100, 100),
          units,
          prep: base.type === 'theory'
            ? units.filter(Boolean).length * 20
            : normalizePrep(item.prep, base.prep),
          priority: Number.isFinite(item.priority) ? Math.max(1, Math.min(10, item.priority)) : base.priority,
        });
        baseById.delete(item.id);
      });
    }

    baseById.forEach((course) => courses.push({ ...course, prepDone: Boolean(course.prepDone), prepBackup: null, examFinished: Boolean(course.examFinished) || isExamPassed(course), internalMarks: '', semMarks: '', marks100: '', units: Array.isArray(course.units) ? [...course.units] : null }));
    const customOrderActive = Boolean(saved.customOrderActive);
    if (!customOrderActive) courses.sort(compareChronological);
    return {
      courses,
      activeFilter: ['all', 'pending', 'done'].includes(saved.activeFilter) ? saved.activeFilter : 'all',
      customOrderActive,
      expandedBreakdowns: saved.expandedBreakdowns && typeof saved.expandedBreakdowns === 'object' ? saved.expandedBreakdowns : {},
      expandedCards: saved.expandedCards && typeof saved.expandedCards === 'object' ? saved.expandedCards : {},
    };
  } catch (error) {
    console.error('Error loading tracker state from localStorage:', error);
    return { courses: cloneInitialCourses(), activeFilter: 'all', customOrderActive: false, expandedBreakdowns: {}, expandedCards: {} };
  }
}

function normalizePrep(value, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.round(Math.max(0, Math.min(100, value)) / 20) * 20;
}

function normalizePrepBackup(value) {
  if (!value || typeof value !== 'object') return null;
  return {
    prep: normalizePrep(value.prep, 0),
    units: Array.isArray(value.units) && value.units.length === 5 ? value.units.map(Boolean) : null,
  };
}

function getISTParts(epochMs) {
  const shifted = new Date(epochMs + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

function getISTDateSerial(epochMs) {
  const parts = getISTParts(epochMs);
  return Date.UTC(parts.year, parts.month, parts.day);
}

function pad2(value) {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${pad2(days)} days : ${pad2(hours)}hr : ${pad2(mins)}m : ${pad2(secs)}s`;
}

function formatSerialDate(serialMs, includeYear = true, includeWeekday = false) {
  const date = new Date(serialMs);
  let result = `${pad2(date.getUTCDate())} ${MONTH_NAMES[date.getUTCMonth()]}`;
  if (includeYear) result += ` ${date.getUTCFullYear()}`;
  if (includeWeekday) result += ` (${WEEKDAY_NAMES[date.getUTCDay()]})`;
  return result;
}

function formatDateHeaderPill(isoString) {
  const parts = getISTParts(new Date(isoString).getTime());
  return `${WEEKDAY_NAMES[parts.weekday]}, ${pad2(parts.day)} ${MONTH_NAMES[parts.month]} ${parts.year}`;
}

function getPriorityMeta(value) {
  if (value >= 9) return { label: 'Critical', hex: '#f43f5e', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/35' };
  if (value >= 7) return { label: 'High', hex: '#f59e0b', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35' };
  if (value >= 4) return { label: 'Medium', hex: '#3b82f6', badge: 'bg-blue-500/15 text-blue-300 border-blue-500/35' };
  return { label: 'Low', hex: '#10b981', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };
}

function getPrepGradient(prep) {
  if (prep >= 100) return 'from-emerald-500 to-teal-300';
  if (prep >= 80) return 'from-cyan-500 to-emerald-400';
  if (prep >= 60) return 'from-indigo-500 to-cyan-400';
  if (prep >= 40) return 'from-blue-500 to-indigo-400';
  if (prep >= 20) return 'from-amber-500 to-orange-400';
  return 'from-rose-500 to-slate-500';
}

function getPrepVibe(prep) {
  if (prep >= 100) {
    return {
      label: 'Mastered',
      card: 'border-emerald-500/50 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-emerald-950/30 hover:border-emerald-400/70 shadow-emerald-950/25',
      badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    };
  }
  if (prep >= 80) {
    return {
      label: 'Almost Ready',
      card: 'border-cyan-500/45 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-cyan-950/30 hover:border-cyan-400/65 shadow-cyan-950/20',
      badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
    };
  }
  if (prep >= 60) {
    return {
      label: 'Halfway',
      card: 'border-indigo-500/40 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-indigo-950/30 hover:border-indigo-400/60',
      badge: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
    };
  }
  if (prep >= 40) {
    return {
      label: 'Basics',
      card: 'border-blue-500/35 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-blue-950/25 hover:border-blue-400/55',
      badge: 'border-blue-500/35 bg-blue-500/15 text-blue-300',
    };
  }
  if (prep >= 20) {
    return {
      label: 'Started',
      card: 'border-amber-500/35 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-amber-950/25 hover:border-amber-400/55',
      badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    };
  }
  return {
    label: 'Not Started',
    card: 'border-rose-500/35 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-rose-950/25 hover:border-rose-400/55 shadow-rose-950/20',
    badge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
  };
}

function computeCountdownData(course, nowMs) {
  if (!course.examDateISO) {
    return { status: 'unscheduled', badgeText: course.type === 'practical' ? 'Practical / Lab' : 'Submission / Viva', badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30' };
  }

  const startMs = new Date(course.examDateISO).getTime();
  const endMs = new Date(course.endDateISO).getTime();
  const todaySerial = getISTDateSerial(nowMs);
  const examSerial = getISTDateSerial(startMs);
  const cutoffMs = examSerial + 14 * 60 * 60 * 1000 - IST_OFFSET_MS;
  const diffMs = cutoffMs - nowMs;

  if (diffMs <= 0) {
    if (nowMs <= endMs) return { status: 'live', badgeText: 'Exam Going On', badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 animate-pulse', totalFormatted: formatCountdown(endMs - nowMs) };
    return { status: 'passed', badgeText: 'Exam Passed', badgeClass: 'bg-slate-700/60 text-slate-400 border-slate-600/50' };
  }

  const totalFormatted = formatCountdown(diffMs);
  const calendarDayDiff = Math.round((examSerial - todaySerial) / DAY_MS);
  const daysLeftFloor = Math.floor(diffMs / DAY_MS);
  const hoursLeftFloor = Math.floor(diffMs / (60 * 60 * 1000));
  const minsLeftFloor = Math.max(1, Math.floor(diffMs / 60000));
  let badgeText = daysLeftFloor === 1 ? '1 Day Left' : `${daysLeftFloor} Days Left`;
  let badgeClass = 'bg-blue-500/15 text-blue-300 border-blue-500/35';
  if (calendarDayDiff <= 0) {
    badgeText = 'Exam Today!';
    badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/45';
  } else if (daysLeftFloor === 0) {
    badgeText = hoursLeftFloor > 0 ? `${hoursLeftFloor}h Left` : `${minsLeftFloor}m Left`;
    badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/45';
  } else if (daysLeftFloor <= 3) {
    badgeClass = 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  } else if (daysLeftFloor <= 7) {
    badgeClass = 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  }

  const windowStartMs = todaySerial - IST_OFFSET_MS;
  const totalWindowMs = Math.max(1, cutoffMs - windowStartMs);
  const timelineProgressPct = Math.max(0, Math.min(100, ((nowMs - windowStartMs) / totalWindowMs) * 100));
  const timelineNodes = [];
  if (calendarDayDiff <= 0) {
    timelineNodes.push(
      { label: formatSerialDate(todaySerial, false), subLabel: '00:00', positionPct: 0, passed: true, isExamDay: false },
      { label: '2:00 PM', subLabel: 'Exam', positionPct: 100, passed: false, isExamDay: true },
    );
  } else {
    for (let offset = 0; offset <= calendarDayDiff; offset += 1) {
      const serial = todaySerial + offset * DAY_MS;
      const isExamDay = offset === calendarDayDiff;
      const nodeTimeMs = isExamDay ? cutoffMs : serial - IST_OFFSET_MS;
      const positionPct = Math.max(0, Math.min(100, ((nodeTimeMs - windowStartMs) / totalWindowMs) * 100));
      timelineNodes.push({
        label: formatSerialDate(serial, false),
        subLabel: isExamDay ? '2 PM' : offset === 0 ? 'Today' : '',
        positionPct,
        passed: nowMs >= nodeTimeMs,
        isExamDay,
      });
    }
  }

  return { status: 'upcoming', badgeText, badgeClass, totalFormatted, timelineProgressPct, timelineNodes };
}

function Icon({ name, className = 'h-4 w-4' }) {
  const paths = {
    check: <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />,
    calendar: <><path strokeLinecap="round" strokeLinejoin="round" d="M8 3v4m8-4v4M4 9h16" /><rect x="4" y="5" width="16" height="16" rx="2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" /></>,
    reset: <><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5" /><path strokeLinecap="round" strokeLinejoin="round" d="M5.5 9A7 7 0 0 1 18 6l2 3M18.5 15A7 7 0 0 1 6 18l-2-3" /></>,
    drag: <path d="M8 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0m0 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0m0 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0m10-14a1 1 0 1 1-2 0 1 1 0 0 1 2 0m0 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0m0 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />,
    chevron: <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />,
  };
  return <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

const CONFETTI_COLORS = ['#34d399', '#22d3ee', '#818cf8', '#fbbf24', '#fb7185', '#a78bfa'];
const CONFETTI_PIECES = Array.from({ length: 28 }, (_, index) => {
  const angle = -150 + (index / 27) * 120;
  const rad = (angle * Math.PI) / 180;
  const dist = 110 + ((index * 37) % 130);
  return {
    id: index,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    tx: `${Math.round(Math.cos(rad) * dist)}px`,
    ty: `${Math.round(Math.sin(rad) * dist)}px`,
    rot: `${(index % 2 === 0 ? 1 : -1) * (220 + ((index * 53) % 240))}deg`,
    dur: `${1.15 + ((index % 5) * 0.14)}s`,
    delay: `${(index % 4) * 0.04}s`,
    isCircle: index % 3 === 0,
  };
});

function CelebrationBurst({ celebration }) {
  if (!celebration) return null;
  return (
    <div key={celebration.key} className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center overflow-hidden pt-16" aria-hidden="true">
      <div className="celebration-banner relative flex items-center gap-2 rounded-full border border-emerald-400/60 bg-slate-900/95 px-5 py-2.5 text-sm font-extrabold text-emerald-200 shadow-2xl shadow-emerald-500/25 backdrop-blur-md">
        <span>🎉</span>
        <span>{celebration.label}</span>
        <span>✨</span>
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {CONFETTI_PIECES.map((piece) => (
            <span
              key={piece.id}
              className={`confetti-piece absolute block ${piece.isCircle ? 'h-2.5 w-2.5 rounded-full' : 'h-3 w-1.5 rounded-xs'}`}
              style={{
                backgroundColor: piece.color,
                '--tx': piece.tx,
                '--ty': piece.ty,
                '--rot': piece.rot,
                '--dur': piece.dur,
                '--delay': piece.delay,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ value, completed = false, label = 'Progress' }) {
  return (
    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full bg-linear-to-r ${completed ? 'from-amber-400 to-emerald-400' : 'from-indigo-500 via-cyan-400 to-emerald-400'} transition-all duration-300`} style={{ width: `${value}%` }} />
    </div>
  );
}

function CountdownPanel({ course, countdown }) {
  if (countdown.status === 'unscheduled') {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/15 text-violet-300">⌘</span>
        <div>
          <div className="text-xs font-semibold text-violet-200">{course.dateDisplay}</div>
          <div className="text-[11px] text-slate-400">No fixed written exam slot · Track readiness &amp; priority below</div>
        </div>
      </div>
    );
  }
  if (countdown.status === 'passed') {
    return <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-3"><span className="text-xs font-semibold text-slate-400">Exam Window Concluded</span><span className="font-mono text-xs text-slate-500">{course.dateDisplay} · {course.startTime} – {course.endTime}</span></div>;
  }
  if (countdown.status === 'live') {
    return <div className="flex items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-4 py-3"><span className="text-xs font-bold uppercase tracking-wider text-cyan-300">Exam Going On</span><span className="font-mono text-xs text-cyan-200">{countdown.totalFormatted} left · Ends at {course.endTime} IST</span></div>;
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-800/90 bg-slate-950/75 p-3.5 sm:p-4">
      <div className="flex flex-col gap-1.5 border-b border-slate-800/80 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Countdown (till 2:00 PM)</span>
        <div className="font-mono text-base font-extrabold tracking-tight text-cyan-300 sm:text-lg">{countdown.totalFormatted}</div>
      </div>
      <div className="relative pb-7 pt-2">
        <div className="relative h-1.5 w-full rounded-full bg-cyan-500/25">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-slate-600/80 to-slate-500/70 transition-all duration-500"
            style={{ width: `${countdown.timelineProgressPct}%` }}
          />
          <div
            className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.9)] transition-all duration-500"
            style={{ left: `${countdown.timelineProgressPct}%` }}
            title="Current time"
          />
        </div>
        {countdown.timelineNodes.map((node, index) => {
          const isFirst = index === 0;
          const isLast = index === countdown.timelineNodes.length - 1;
          const alignClass = isFirst ? 'translate-x-0 items-start' : isLast ? '-translate-x-full items-end' : '-translate-x-1/2 items-center';
          const dotClass = node.passed
            ? 'border-slate-600 bg-slate-700'
            : node.isExamDay
              ? 'border-indigo-400 bg-indigo-500 shadow-[0_0_8px_rgba(129,140,248,0.7)]'
              : 'border-cyan-400 bg-slate-900';
          const textClass = node.passed
            ? 'text-slate-500'
            : node.isExamDay
              ? 'text-indigo-200 font-bold'
              : 'text-cyan-200 font-semibold';
          return (
            <div
              key={`${node.label}-${index}`}
              className={`absolute top-1 flex flex-col ${alignClass}`}
              style={{ left: `${node.positionPct}%` }}
            >
              <span className={`h-3 w-3 rounded-full border-2 ${dotClass}`} />
              <span className={`mt-1.5 whitespace-nowrap font-mono text-[10px] leading-tight ${textClass}`}>
                {node.label}{node.subLabel ? ` · ${node.subLabel}` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GapDivider({ previous, next }) {
  const previousSerial = getISTDateSerial(new Date(previous.examDateISO).getTime());
  const nextSerial = getISTDateSerial(new Date(next.examDateISO).getTime());
  const gapDays = Math.round((nextSerial - previousSerial) / DAY_MS) - 1;
  if (gapDays < 0) {
    return <div className="flex items-center gap-3 px-2 py-1"><div className="h-px flex-1 bg-slate-800/90" /><span className="rounded-full border border-slate-800 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">Custom order · {previous.dateDisplay} → {next.dateDisplay}</span><div className="h-px flex-1 bg-slate-800/90" /></div>;
  }
  if (gapDays === 0) {
    return <div className="flex items-center gap-3 px-2 py-1"><div className="h-px flex-1 bg-amber-500/30" /><span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-300">Back-to-Back Exams · No Gap Day</span><div className="h-px flex-1 bg-amber-500/30" /></div>;
  }
  const range = gapDays === 1
    ? formatSerialDate(previousSerial + DAY_MS, true, true)
    : `${formatSerialDate(previousSerial + DAY_MS, false)} – ${formatSerialDate(nextSerial - DAY_MS, true)}`;
  return <div className="flex items-center gap-3 px-2 py-1"><div className="h-px flex-1 bg-linear-to-r from-transparent via-indigo-500/35 to-indigo-500/35" /><span className="rounded-full border border-indigo-500/30 bg-slate-900/90 px-3 py-1 text-[11px] font-semibold text-indigo-200 shadow-sm"><Icon name="calendar" className="mr-1 inline h-3.5 w-3.5 text-indigo-400" />{gapDays} Gap {gapDays === 1 ? 'Day' : 'Days'} · {range}</span><div className="h-px flex-1 bg-linear-to-l from-transparent via-indigo-500/35 to-indigo-500/35" /></div>;
}

function CourseCard({ course, nowMs, cardExpanded, onToggleCardExpanded, onChangePrep, onToggleUnit, onChangePriority, onTogglePrepDone, onToggleExamFinished, onChangeMarks, onMoveCourse, onDragReady, onDragStart, onDragEnd, onDragOver, onDragLeave, onDrop, draggedCourseId, draggableCourseId, dropHint }) {
  const countdown = computeCountdownData(course, nowMs);
  const priority = getPriorityMeta(course.priority);
  const prepVibe = getPrepVibe(course.prep);
  const sliderPct = ((course.priority - 1) / 9) * 100;
  const isTheory = course.type === 'theory';
  const isDragging = draggedCourseId === course.id;
  const dropPosition = dropHint?.id === course.id ? dropHint.position : null;
  const dropClass = dropPosition === 'before' ? 'drop-before' : dropPosition === 'after' ? 'drop-after' : '';
  const { isSingleMarks, internalVal, semVal, totalMarks, hasAnyMarks } = getCourseMarksSummary(course);
  const summaryCountdownText = countdown.status === 'upcoming'
    ? countdown.totalFormatted
    : countdown.status === 'live'
      ? `Exam Going On · ${countdown.totalFormatted} left`
      : countdown.status === 'passed'
        ? `Exam Passed · ${course.dateDisplay}`
        : course.dateDisplay;

  return (
    <article
      draggable={draggableCourseId === course.id}
      onDragStart={(event) => onDragStart(event, course.id)}
      onDragEnd={onDragEnd}
      onDragOver={(event) => onDragOver(event, course)}
      onDragLeave={(event) => onDragLeave(event)}
      onDrop={(event) => onDrop(event, course.id, dropPosition)}
      className={`course-card flex flex-col gap-3 rounded-2xl border p-4 shadow-xl transition-colors sm:p-5 ${course.examFinished ? 'border-emerald-500/45 bg-linear-to-br from-slate-900/95 via-slate-900/90 to-emerald-950/25 hover:border-emerald-400/65' : prepVibe.card} ${isDragging ? 'dragging' : ''} ${dropClass}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {!course.examFinished && (
            <button
              type="button"
              draggable={false}
              onMouseDown={() => onDragReady(course.id)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                  event.preventDefault();
                  onMoveCourse(course.id, event.key === 'ArrowUp' ? -1 : 1);
                }
              }}
              title="Drag to reorder · Use ↑/↓ when focused"
              aria-label={`Reorder ${course.title}; use Up or Down arrow keys`}
              aria-keyshortcuts="ArrowUp ArrowDown"
              className="mt-0.5 shrink-0 cursor-grab select-none rounded-lg bg-slate-800/90 p-1.5 text-slate-400 hover:bg-slate-700 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-400 active:cursor-grabbing"
            >
              <Icon name="drag" className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-indigo-300">{course.code}</span>
              {course.examDateISO && <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-200"><Icon name="calendar" className="h-3 w-3 text-indigo-400" />{formatDateHeaderPill(course.examDateISO)}</span>}
              {!course.examFinished && <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${countdown.badgeClass}`}>{countdown.badgeText}</span>}
              {!course.examFinished && course.prepDone && <span className="rounded-full border border-cyan-500/40 bg-cyan-500/20 px-2.5 py-0.5 text-xs font-bold text-cyan-300">Prep Done</span>}
              {course.examFinished && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">Exam Finished</span>}
              {course.examFinished && hasAnyMarks && <span className="rounded-full border border-indigo-500/40 bg-indigo-500/20 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-200">{totalMarks}/100 ({totalMarks}%)</span>}
            </div>
            <h3 className="mt-1.5 text-base font-bold leading-snug text-white sm:text-lg">{course.title}</h3>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleCardExpanded(course.id)}
          aria-expanded={cardExpanded}
          aria-controls={`details-${course.id}`}
          className={`${buttonBase} flex shrink-0 items-center gap-1.5 border-slate-700 bg-slate-800/90 px-3 py-2 text-slate-300 hover:bg-slate-700 hover:text-white`}
        >
          <span>{cardExpanded ? 'Hide Details' : course.examFinished ? 'Add Marks' : 'Details'}</span>
          <Icon name="chevron" className={`h-4 w-4 transition-transform duration-200 ${cardExpanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {course.examFinished ? (
        <div className="flex flex-col gap-2 rounded-xl border border-emerald-500/30 bg-slate-950/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={`Score percentage for ${course.title}`} aria-valuenow={totalMarks} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-linear-to-r from-cyan-400 via-teal-300 to-emerald-400 transition-all duration-300" style={{ width: `${Math.min(100, totalMarks)}%` }} />
            </div>
            <span className="shrink-0 font-mono text-xs font-bold text-emerald-300">{hasAnyMarks ? `${totalMarks}%` : '—'}</span>
          </div>
          <div className="shrink-0 font-mono text-xs font-semibold text-emerald-200">
            {hasAnyMarks
              ? (isSingleMarks ? `Score: ${totalMarks}/100` : `${internalVal}/30 + ${semVal}/70 = ${totalMarks}/100`)
              : 'Marks pending · Click Add Marks'}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={`Preparation progress for ${course.title}`} aria-valuenow={course.prep} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full bg-linear-to-r ${getPrepGradient(course.prep)} transition-all duration-300`} style={{ width: `${course.prep}%` }} />
            </div>
            <span className="shrink-0 font-mono text-xs font-bold text-slate-200">{course.prep}%</span>
            <span className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${prepVibe.badge}`}>{prepVibe.label}</span>
          </div>
          <div className={`shrink-0 font-mono text-xs font-bold ${countdown.status === 'passed' ? 'text-slate-400' : 'text-cyan-300'}`}>
            {summaryCountdownText}
          </div>
        </div>
      )}

      {cardExpanded && (
        <div id={`details-${course.id}`} className="flex flex-col gap-4 border-t border-slate-800/80 pt-3">
          {course.examFinished ? (
            <div className="space-y-3 rounded-2xl border-2 border-emerald-400/70 bg-linear-to-br from-emerald-950/95 via-teal-950/85 to-slate-900/95 p-4 shadow-lg shadow-emerald-950/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">Add Marks</span>
                  <div className="mt-0.5 text-[11px] text-emerald-200/70">{course.dateDisplay} · Exam Concluded</div>
                </div>
                <span className="rounded-full border border-emerald-400/50 bg-emerald-500/25 px-3 py-0.5 font-mono text-xs font-bold text-emerald-100">
                  {isSingleMarks
                    ? `${totalMarks}/100 (${totalMarks}%)`
                    : `${internalVal}/30 + ${semVal}/70 = ${totalMarks}/100 (${totalMarks}%)`}
                </span>
              </div>
              {isSingleMarks ? (
                <div className="rounded-xl border border-emerald-500/35 bg-slate-950/70 p-3">
                  <label htmlFor={`marks100-${course.id}`} className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/90">
                    {course.type === 'practical' ? 'Practical / Lab Marks (Out of 100)' : 'Minor Project Marks (Out of 100)'}
                  </label>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      id={`marks100-${course.id}`}
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="0"
                      value={course.marks100}
                      onChange={(event) => onChangeMarks(course.id, 'marks100', event.target.value)}
                      className="w-full rounded-lg border border-emerald-500/40 bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white outline-none focus:border-emerald-300"
                    />
                    <span className="shrink-0 font-mono text-xs font-semibold text-emerald-300">/ 100</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-500/35 bg-slate-950/70 p-3">
                    <label htmlFor={`internal-${course.id}`} className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/90">
                      Section 1 · Internal Exam (Out of 30)
                    </label>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        id={`internal-${course.id}`}
                        type="number"
                        min="0"
                        max="30"
                        step="0.5"
                        placeholder="0"
                        value={course.internalMarks}
                        onChange={(event) => onChangeMarks(course.id, 'internalMarks', event.target.value)}
                        className="w-full rounded-lg border border-emerald-500/40 bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white outline-none focus:border-emerald-300"
                      />
                      <span className="shrink-0 font-mono text-xs font-semibold text-emerald-300">/ 30</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/35 bg-slate-950/70 p-3">
                    <label htmlFor={`sem-${course.id}`} className="block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/90">
                      Section 2 · Sem Exam (Out of 70)
                    </label>
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        id={`sem-${course.id}`}
                        type="number"
                        min="0"
                        max="70"
                        step="0.5"
                        placeholder="0"
                        value={course.semMarks}
                        onChange={(event) => onChangeMarks(course.id, 'semMarks', event.target.value)}
                        className="w-full rounded-lg border border-emerald-500/40 bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white outline-none focus:border-emerald-300"
                      />
                      <span className="shrink-0 font-mono text-xs font-semibold text-emerald-300">/ 70</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-emerald-100/80">Total Percentage</span>
                  <span className="font-mono font-bold text-emerald-200">{totalMarks}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90" role="progressbar" aria-label={`Total marks percentage for ${course.title}`} aria-valuenow={totalMarks} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-linear-to-r from-cyan-400 via-teal-300 to-emerald-400 transition-all duration-300" style={{ width: `${Math.min(100, totalMarks)}%` }} />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button type="button" onClick={() => onTogglePrepDone(course.id)} aria-pressed={course.prepDone} className={`${buttonBase} flex shrink-0 items-center gap-1.5 px-3 py-2 ${course.prepDone ? 'border-cyan-500/40 bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30' : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'}`}>
                  <Icon name="check" />Prep Done
                </button>
                <button type="button" onClick={() => onToggleExamFinished(course.id)} aria-pressed={course.examFinished} className={`${buttonBase} flex shrink-0 items-center gap-1.5 border-slate-700 bg-slate-800/90 px-3 py-2 text-slate-300 hover:bg-slate-700 hover:text-white`}>
                  <Icon name="check" />Exam Finished
                </button>
              </div>

              {course.examDateISO && <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800/70 bg-slate-950/50 p-2.5 text-xs">
                {[['Reporting', course.reportingTime], ['Start Time', course.startTime], ['End Time', course.endTime]].map(([label, value]) => <div key={label}><div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</div><div className="mt-0.5 font-mono font-semibold text-slate-200">{value} IST</div></div>)}
              </div>}

              <CountdownPanel course={course} countdown={countdown} />

              {isTheory && <div className="space-y-2.5 rounded-xl border border-slate-800/80 bg-slate-950/55 p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-slate-200">Syllabus Units Covered</span><span className="font-mono font-bold text-emerald-300">{course.units.filter(Boolean).length}/5 Units · {course.prep}%</span></div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={`Units covered for ${course.title}`} aria-valuenow={course.prep} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full bg-linear-to-r ${getPrepGradient(course.prep)} transition-all duration-300`} style={{ width: `${course.prep}%` }} /></div>
                <div className="flex flex-wrap gap-2 pt-0.5" role="group" aria-label={`Units 1 to 5 for ${course.title}`}>
                  {course.units.map((checked, index) => <label key={index} className={`choice-label flex min-w-19.5 flex-1 cursor-pointer select-none items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${checked ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow-sm shadow-emerald-500/15' : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'}`}>
                    <input type="checkbox" className="sr-only peer" checked={checked} onChange={(event) => onToggleUnit(course.id, index, event.target.checked)} />
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition-colors ${checked ? 'border-emerald-400 bg-emerald-500 text-slate-950' : 'border-slate-600 bg-slate-900 text-transparent'}`}><Icon name="check" className="h-3 w-3" /></span>Unit {index + 1}
                  </label>)}
                </div>
              </div>}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs"><span className="font-semibold text-slate-300">Preparation Level {isTheory && <span className="font-normal text-slate-500">(synced with Units 1–5)</span>}</span><span className="font-mono font-bold text-indigo-300">{course.prep}% Ready</span></div>
                {!isTheory && <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={`Preparation level for ${course.title}`} aria-valuenow={course.prep} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full bg-linear-to-r ${getPrepGradient(course.prep)} transition-all duration-300`} style={{ width: `${course.prep}%` }} /></div>}
                <div className="grid grid-cols-3 gap-1.5 pt-0.5 sm:grid-cols-6" role="radiogroup" aria-label={`Preparation level for ${course.title}`}>
                  {PREP_LEVELS.map((level) => <label key={level.value} className={`choice-label min-w-16.5 flex-1 cursor-pointer select-none rounded-xl border px-1.5 py-2 text-center transition-all ${course.prep === level.value ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100 shadow-sm shadow-indigo-500/20' : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'}`}>
                    <input type="radio" name={`prep-${course.id}`} value={level.value} className="sr-only" checked={course.prep === level.value} onChange={() => onChangePrep(course.id, level.value)} />
                    <div className="font-mono text-xs font-bold leading-none">{level.value}%</div><div className="mt-1 truncate text-[10px] opacity-90">{level.label}</div>
                  </label>)}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                <div className="flex items-center justify-between text-xs"><label htmlFor={`priority-${course.id}`} className="font-semibold text-slate-300">Study Priority</label><span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${priority.badge}`}>{course.priority}/10 · {priority.label}</span></div>
                <input id={`priority-${course.id}`} type="range" min="1" max="10" step="1" value={course.priority} onChange={(event) => onChangePriority(course.id, Number(event.target.value))} className="priority-slider w-full cursor-pointer" style={{ '--thumb-color': priority.hex, background: `linear-gradient(to right, ${priority.hex} 0%, ${priority.hex} ${sliderPct}%, #1e293b ${sliderPct}%, #1e293b 100%)` }} />
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}

function App() {
  const [savedState] = useState(loadSavedState);
  const [courses, setCourses] = useState(savedState.courses);
  const [activeFilter, setActiveFilter] = useState(savedState.activeFilter);
  const [customOrderActive, setCustomOrderActive] = useState(savedState.customOrderActive);
  const [expandedCards, setExpandedCards] = useState(savedState.expandedCards);
  const [nowMs, setNowMs] = useState(Date.now());
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [toastSequence, setToastSequence] = useState(0);
  const [celebration, setCelebration] = useState(null);
  const [draggedCourseId, setDraggedCourseId] = useState(null);
  const [draggableCourseId, setDraggableCourseId] = useState(null);
  const [dropHint, setDropHint] = useState(null);

  useEffect(() => {
    const syncNow = () => setNowMs(Date.now());
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    const interval = window.setInterval(syncNow, 1000);
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    setCourses((current) => {
      let changed = false;
      const updated = current.map((course) => {
        if (!course.examFinished && isExamPassed(course, nowMs)) {
          changed = true;
          return { ...course, examFinished: true };
        }
        return course;
      });
      if (!changed) return current;
      return customOrderActive ? updated : updated.sort(compareChronological);
    });
  }, [nowMs, customOrderActive]);

  useEffect(() => {
    const clearUnstartedDrag = () => setDraggableCourseId(null);
    window.addEventListener('mouseup', clearUnstartedDrag);
    return () => window.removeEventListener('mouseup', clearUnstartedDrag);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        activeFilter,
        customOrderActive,
        expandedCards,
        courses: courses.map(({ id, prepDone, prepBackup, examFinished, internalMarks, semMarks, marks100, units, prep, priority }) => ({ id, prepDone, prepBackup, examFinished, internalMarks, semMarks, marks100, units, prep, priority })),
      }));
    } catch (error) {
      console.error('Error saving tracker state to localStorage:', error);
    }
  }, [activeFilter, courses, customOrderActive, expandedCards]);

  useEffect(() => {
    if (!toastVisible) return undefined;
    const timeout = window.setTimeout(() => setToastVisible(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [toastVisible, toastMessage, toastSequence]);

  useEffect(() => {
    if (!celebration) return undefined;
    const timeout = window.setTimeout(() => setCelebration(null), 2200);
    return () => window.clearTimeout(timeout);
  }, [celebration]);

  useEffect(() => {
    if (!isResetOpen) return undefined;
    const dialog = document.querySelector('[role="dialog"]');
    const buttons = dialog?.querySelectorAll('button:not([disabled])');
    const previousFocus = document.activeElement;
    buttons?.[0]?.focus();

    function handleDialogKeyDown(event) {
      if (event.key === 'Escape') {
        setIsResetOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !buttons?.length) return;
      if (event.shiftKey && document.activeElement === buttons[0]) {
        event.preventDefault();
        buttons[buttons.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) {
        event.preventDefault();
        buttons[0].focus();
      }
    }

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isResetOpen]);

  const pendingCourses = useMemo(() => courses.filter((course) => !course.examFinished), [courses]);
  const scheduledPending = useMemo(() => pendingCourses.filter((course) => course.examDateISO), [pendingCourses]);
  const unscheduledPending = useMemo(() => pendingCourses.filter((course) => !course.examDateISO), [pendingCourses]);
  const completedCourses = useMemo(() => courses.filter((course) => course.examFinished), [courses]);
  const doneCount = completedCourses.length;
  const allDone = courses.length > 0 && doneCount === courses.length;
  const scoredCourses = courses.filter((course) => getCourseMarksSummary(course).hasAnyMarks);
  const scoredCount = scoredCourses.length;
  const scoredSum = Math.round(scoredCourses.reduce((sum, course) => sum + getCourseMarksSummary(course).totalMarks, 0) * 100) / 100;
  const overallScorePercent = scoredCount ? Math.round((scoredSum / scoredCount) * 10) / 10 : 0;
  const scoredRatioPercent = courses.length ? Math.round((scoredCount / courses.length) * 100) : 0;
  const pendingCount = pendingCourses.length;
  const avgPrep = pendingCount ? Math.round(pendingCourses.reduce((sum, course) => sum + course.prep, 0) / pendingCount) : 0;
  const highPriorityCount = courses.filter((course) => !course.examFinished && course.priority >= 7).length;
  const completedPercent = courses.length ? Math.round((doneCount / courses.length) * 100) : 0;
  const nextExam = courses
    .filter((course) => course.endDateISO && !course.examFinished && new Date(course.endDateISO).getTime() > nowMs)
    .sort(compareChronological)[0];
  const nextCountdown = nextExam ? computeCountdownData(nextExam, nowMs) : null;
  const clockText = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  }).format(nowMs);

  function showToast(message) {
    setToastMessage(message);
    setToastVisible(true);
    setToastSequence((sequence) => sequence + 1);
  }

  function triggerCelebration(label) {
    setCelebration({ key: Date.now() + Math.random(), label });
  }

  function updateCourse(id, updater) {
    setCourses((current) => current.map((course) => course.id === id ? updater(course) : course));
  }

  function togglePrepDone(id) {
    const target = courses.find((course) => course.id === id);
    if (!target) return;
    const nextPrepDone = !target.prepDone;
    updateCourse(id, (course) => {
      if (nextPrepDone) {
        return {
          ...course,
          prepDone: true,
          prepBackup: {
            prep: course.prep,
            units: Array.isArray(course.units) ? [...course.units] : null,
          },
          prep: 100,
          units: course.type === 'theory' ? course.units.map(() => true) : null,
        };
      }
      const backup = course.prepBackup;
      return {
        ...course,
        prepDone: false,
        prep: backup ? backup.prep : course.prep,
        units: Array.isArray(course.units) && backup?.units ? [...backup.units] : course.units,
        prepBackup: null,
      };
    });
    if (nextPrepDone) {
      triggerCelebration(`${target.code} · All Units Mastered!`);
    }
    showToast(nextPrepDone
      ? `${target.code} preparation marked done · all units covered`
      : `${target.code} preparation unmarked · previous progress restored`);
  }

  function toggleExamFinished(id) {
    const target = courses.find((course) => course.id === id);
    if (!target) return;
    const nextFinished = !target.examFinished;
    setCourses((current) => {
      const updated = current.map((course) => course.id === id ? { ...course, examFinished: nextFinished } : course);
      return customOrderActive ? updated : updated.sort(compareChronological);
    });
    if (nextFinished) {
      setExpandedCards((current) => ({ ...current, [id]: true }));
      triggerCelebration(`${target.code} · Exam Finished!`);
    }
    showToast(nextFinished ? `${target.code} moved to Completed` : `${target.code} restored to timeline`);
  }

  function changeMarks(id, field, rawValue) {
    const max = field === 'internalMarks' ? 30 : field === 'semMarks' ? 70 : 100;
    const value = normalizeMarks(rawValue, max);
    updateCourse(id, (course) => ({ ...course, [field]: value }));
  }

  function changePrep(id, prep) {
    const target = courses.find((course) => course.id === id);
    if (target && target.prep < 100 && prep === 100) {
      triggerCelebration(`${target.code} · 100% Ready!`);
    }
    updateCourse(id, (course) => ({
      ...course,
      prep,
      prepDone: false,
      prepBackup: null,
      units: course.type === 'theory' ? [0, 1, 2, 3, 4].map((index) => index < prep / 20) : course.units,
    }));
  }

  function toggleUnit(id, index, checked) {
    const target = courses.find((course) => course.id === id);
    if (target && checked) {
      const nextUnits = target.units.map((value, unitIndex) => unitIndex === index ? checked : value);
      if (target.prep < 100 && nextUnits.every(Boolean)) {
        triggerCelebration(`${target.code} · All 5 Units Covered!`);
      }
    }
    updateCourse(id, (course) => {
      const units = course.units.map((value, unitIndex) => unitIndex === index ? checked : value);
      return { ...course, units, prep: units.filter(Boolean).length * 20, prepDone: false, prepBackup: null };
    });
  }

  function toggleCardExpanded(id) {
    setExpandedCards((current) => ({ ...current, [id]: !current[id] }));
  }

  const anyCardExpanded = courses.some((course) => Boolean(expandedCards[course.id]));

  function toggleAllCards() {
    if (anyCardExpanded) {
      setExpandedCards({});
      showToast('Collapsed all cards');
    } else {
      setExpandedCards(Object.fromEntries(courses.map((course) => [course.id, true])));
      showToast('Expanded all cards');
    }
  }

  function resetTimeline() {
    setCourses((current) => [...current].sort(compareChronological));
    setCustomOrderActive(false);
    showToast('Restored chronological exam timeline');
  }

  function resetAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Error clearing tracker state from localStorage:', error);
    }
    setCourses(cloneInitialCourses());
    setActiveFilter('all');
    setCustomOrderActive(false);
    setExpandedCards({});
    setIsResetOpen(false);
    showToast('All data reset to defaults');
  }

  function handleDragReady(id) {
    setDraggableCourseId(id);
  }

  function handleDragStart(event, id) {
    setDraggedCourseId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  }

  function handleDragEnd() {
    setDraggedCourseId(null);
    setDraggableCourseId(null);
    setDropHint(null);
  }

  function handleDragOver(event, course) {
    const draggedCourse = courses.find((item) => item.id === draggedCourseId);
    if (
      !draggedCourseId
      || draggedCourseId === course.id
      || course.examFinished
      || !draggedCourse
      || Boolean(draggedCourse.examDateISO) !== Boolean(course.examDateISO)
    ) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const bounds = event.currentTarget.getBoundingClientRect();
    const position = event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
    setDropHint((current) => current?.id === course.id && current.position === position
      ? current
      : { id: course.id, position });
  }

  function handleDragLeave(event) {
    if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget)) setDropHint(null);
  }

  function handleDrop(event, targetId, position) {
    event.preventDefault();
    setDropHint(null);
    const sourceId = draggedCourseId || event.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) return;
    const sourceCourse = courses.find((course) => course.id === sourceId);
    const targetCourse = courses.find((course) => course.id === targetId);
    if (
      !sourceCourse
      || !targetCourse
      || targetCourse.examFinished
      || Boolean(sourceCourse.examDateISO) !== Boolean(targetCourse.examDateISO)
    ) return;
    setCourses((current) => {
      const reordered = [...current];
      const fromIndex = reordered.findIndex((course) => course.id === sourceId);
      if (fromIndex === -1) return current;
      const [moved] = reordered.splice(fromIndex, 1);
      const targetIndex = reordered.findIndex((course) => course.id === targetId);
      if (targetIndex === -1) return current;
      reordered.splice(position === 'after' ? targetIndex + 1 : targetIndex, 0, moved);
      return reordered;
    });
    setCustomOrderActive(true);
    const moved = courses.find((course) => course.id === sourceId);
    if (moved) showToast(`Reordered ${moved.code}`);
  }

  function moveCourse(id, direction) {
    const visibleCourses = courses.find((course) => course.id === id)?.examDateISO
      ? scheduledPending
      : unscheduledPending;
    const currentIndex = visibleCourses.findIndex((course) => course.id === id);
    const target = visibleCourses[currentIndex + direction];
    if (!target) return;
    setCourses((current) => {
      const reordered = [...current];
      const fromIndex = reordered.findIndex((course) => course.id === id);
      const toIndex = reordered.findIndex((course) => course.id === target.id);
      [reordered[fromIndex], reordered[toIndex]] = [reordered[toIndex], reordered[fromIndex]];
      return reordered;
    });
    setCustomOrderActive(true);
    showToast(`Moved ${courses.find((course) => course.id === id)?.code} ${direction < 0 ? 'up' : 'down'}`);
  }

  const cardHandlers = {
    onToggleCardExpanded: toggleCardExpanded,
    onChangePrep: changePrep,
    onToggleUnit: toggleUnit,
    onChangePriority: (id, priority) => updateCourse(id, (course) => ({ ...course, priority })),
    onTogglePrepDone: togglePrepDone,
    onToggleExamFinished: toggleExamFinished,
    onChangeMarks: changeMarks,
    onMoveCourse: moveCourse,
    onDragReady: handleDragReady,
    onDragStart: handleDragStart,
    onDragEnd: handleDragEnd,
    onDragOver: handleDragOver,
    onDragLeave: handleDragLeave,
    onDrop: handleDrop,
    draggedCourseId,
    draggableCourseId,
    dropHint,
  };
  const showPending = activeFilter === 'all' || activeFilter === 'pending';
  const showCompleted = activeFilter === 'all' || activeFilter === 'done';
  const showEmptyDone = activeFilter === 'done' && completedCourses.length === 0;
  const showEmptyPending = activeFilter === 'pending' && scheduledPending.length === 0 && unscheduledPending.length === 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 font-sans text-slate-100 antialiased selection:bg-indigo-500/30 selection:text-indigo-200 sm:px-6 sm:py-8 lg:px-8">
      <div inert={isResetOpen}>
      <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/20 text-indigo-400"><span aria-hidden="true">▤</span></span>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Exam Schedule &amp; Prep Tracker</h1>
          </div>
          <p className="mt-1.5 text-sm text-slate-400">{customOrderActive ? 'Custom Manual Order' : 'December 2026 Chronological Timeline'} · Day-by-Day Countdowns · Auto-saved locally</p>
        </div>
        <div className="flex items-center gap-3 self-start rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 shadow-lg md:self-auto">
          <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>
          <div className="text-xs"><div className="font-medium uppercase tracking-wider text-slate-400">Current Time (IST)</div><div className="mt-0.5 font-mono text-sm font-semibold text-slate-100">{clockText}</div></div>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Exam Overview">
        <div className={`${panelClass} flex flex-col justify-between p-4 sm:p-5`}>
          <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">Next Upcoming Exam</span><span className="rounded-lg border border-indigo-500/25 bg-indigo-500/15 px-2 py-0.5 font-mono text-xs text-indigo-300">{nextExam?.code ?? 'DONE'}</span></div>
          <div className="truncate text-base font-bold text-white">{nextExam?.title ?? 'No pending scheduled exams'}</div>
          <div className="mt-2 font-mono text-sm font-bold tracking-tight text-cyan-300 sm:text-base">{nextCountdown ? (nextCountdown.status === 'live' ? `Exam Going On · ${nextCountdown.totalFormatted}` : nextCountdown.totalFormatted) : 'All clear!'}</div>
        </div>
        {allDone ? (
          <div className={`${panelClass} flex flex-col justify-between p-4 sm:p-5`}>
            <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Overall Score</span><span className="rounded-lg border border-emerald-500/25 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">{overallScorePercent}%</span></div>
            <div className="flex items-baseline gap-2"><span className="font-mono text-3xl font-extrabold text-white">{overallScorePercent}%</span><span className="text-xs text-slate-400">{scoredCount ? `${scoredSum} / ${scoredCount * 100} across ${scoredCount} courses` : 'No marks entered yet'}</span></div>
            <ProgressBar value={overallScorePercent} completed label="Overall score percentage" />
          </div>
        ) : (
          <div className={`${panelClass} flex flex-col justify-between p-4 sm:p-5`}>
            <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Overall Prep Readiness</span><span className="rounded-lg border border-emerald-500/25 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">{avgPrep}%</span></div>
            <div className="flex items-baseline gap-2"><span className="font-mono text-3xl font-extrabold text-white">{avgPrep}%</span><span className="text-xs text-slate-400">avg across {pendingCount} {pendingCount === 1 ? 'exam' : 'exams'} left</span></div>
            <ProgressBar value={avgPrep} label="Average preparation readiness" />
          </div>
        )}
        <div className={`${panelClass} flex flex-col justify-between p-4 sm:col-span-2 sm:p-5 lg:col-span-1`}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">{allDone ? 'Entered Scores' : 'Completed Courses'}</span>
            <span className="rounded-lg border border-indigo-500/25 bg-indigo-500/15 px-2 py-0.5 text-xs font-medium text-indigo-300">
              {allDone ? `${scoredCount}/${courses.length} Scored` : `${scoredCount}/${courses.length} Scores · ${highPriorityCount} High`}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold text-white">{allDone ? scoredCount : doneCount}</span>
            <span className="text-sm font-medium text-slate-400">/ {courses.length} {allDone ? 'scores entered' : 'completed'}</span>
          </div>
          <ProgressBar value={allDone ? scoredRatioPercent : completedPercent} completed label={allDone ? 'Entered scores count' : 'Courses completed'} />
        </div>
      </section>

      <section className={`${panelClass} mb-6 flex flex-col gap-3 p-3.5 shadow-lg sm:p-4 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-xl border border-slate-800 bg-slate-950/80 p-1" role="group" aria-label="Filter courses">
            {['all', 'pending', 'done'].map((filter) => <button key={filter} type="button" onClick={() => setActiveFilter(filter)} aria-pressed={activeFilter === filter} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all ${activeFilter === filter ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>{filter === 'done' ? 'Done' : filter}</button>)}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400"><span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-indigo-400"><Icon name="clock" /></span><div><span className="font-semibold text-slate-200">{customOrderActive ? 'Custom Manual Order' : 'Chronological Exam Timeline'}</span><span className="hidden text-slate-500 sm:inline"> · Drag via 6-dot handle</span></div></div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={toggleAllCards} aria-pressed={anyCardExpanded} className={`${buttonBase} flex items-center gap-1.5 border-slate-700 bg-slate-800/90 px-3.5 py-2 text-slate-200 hover:bg-slate-700 hover:text-white`}>
            <Icon name="chevron" className={`h-4 w-4 transition-transform duration-200 ${anyCardExpanded ? 'rotate-180' : ''}`} />
            {anyCardExpanded ? 'Collapse All' : 'Expand All'}
          </button>
          <button type="button" onClick={resetTimeline} className={`${buttonBase} flex items-center gap-1.5 px-3.5 py-2 ${customOrderActive ? 'border-indigo-400 bg-indigo-600 text-white shadow-md shadow-indigo-600/30 hover:bg-indigo-500' : 'border-indigo-500/40 bg-indigo-600/20 text-indigo-200 hover:bg-indigo-600/35'}`}><Icon name="reset" />Reset to Exam Timeline</button>
          <button type="button" onClick={() => setIsResetOpen(true)} className={`${buttonBase} border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-rose-300 hover:bg-rose-500/20`}>Reset All</button>
        </div>
      </section>

      <main className="space-y-10">
        {showPending && (scheduledPending.length > 0 || activeFilter === 'all' || unscheduledPending.length > 0) && <section aria-labelledby="scheduled-heading">
          <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2.5"><span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.6)]" /><h2 id="scheduled-heading" className="text-sm font-bold uppercase tracking-wider text-slate-200 sm:text-base">Upcoming Scheduled Exams</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-cyan-300">{scheduledPending.length}</span></div><span className="hidden text-xs text-slate-500 sm:inline">{customOrderActive ? 'Custom manual order' : 'Ordered soonest first'}</span></div>
          <div className="space-y-4">
            {scheduledPending.length === 0 ? <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 py-8 text-center text-sm text-slate-400">All scheduled written exams are marked done!</div> : scheduledPending.map((course, index) => <div key={course.id} className="space-y-4"><CourseCard course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} {...cardHandlers} />{index < scheduledPending.length - 1 && <GapDivider previous={course} next={scheduledPending[index + 1]} />}</div>)}
          </div>
        </section>}

        {showPending && unscheduledPending.length > 0 && <section aria-labelledby="unscheduled-heading">
          <div className="mb-4 flex items-center gap-2.5 border-t border-slate-800/80 pt-4"><span className="h-2.5 w-2.5 rounded-full bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.6)]" /><h2 id="unscheduled-heading" className="text-sm font-bold uppercase tracking-wider text-slate-200 sm:text-base">Practical &amp; Project</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-violet-300">{unscheduledPending.length}</span></div>
          <div className="space-y-4">{unscheduledPending.map((course) => <CourseCard key={course.id} course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} {...cardHandlers} />)}</div>
        </section>}

        {showCompleted && completedCourses.length > 0 && <section aria-labelledby="completed-heading">
          <div className="mb-4 flex items-center gap-2.5 border-t border-slate-800/80 pt-4"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /><h2 id="completed-heading" className="text-sm font-bold uppercase tracking-wider text-slate-400">Completed</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-400">{completedCourses.length}</span></div>
          <div className="space-y-4">{completedCourses.map((course) => <CourseCard key={course.id} course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} {...cardHandlers} />)}</div>
        </section>}

        {(showEmptyDone || showEmptyPending) && <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 py-12 text-center text-sm font-medium text-slate-400">{showEmptyDone ? 'No completed courses yet. Click "Exam Finished" on any subject to move it here.' : 'All courses are completed! Great job!'}</div>}
      </main>

      <footer className="mt-12 border-t border-slate-800/70 pt-6 text-center text-xs text-slate-500">All exam dates, gap calculations, and day-by-day breakdowns are anchored to IST (UTC+05:30).</footer>
      </div>

      {isResetOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsResetOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="reset-title" aria-describedby="reset-description" className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
          <h2 id="reset-title" className="text-lg font-bold text-white">Reset All Saved Data?</h2>
          <p id="reset-description" className="mt-2 text-sm text-slate-400">This will reset all completed checkmarks, preparation selections, priority sliders, and custom ordering back to the default chronological timeline.</p>
          <div className="mt-6 flex items-center justify-end gap-3"><button type="button" onClick={() => setIsResetOpen(false)} className={`${buttonBase} border-transparent bg-slate-800 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700`}>Cancel</button><button type="button" onClick={resetAll} className={`${buttonBase} border-transparent bg-rose-600 px-4 py-2 text-sm text-white hover:bg-rose-500`}>Yes, Reset All</button></div>
        </section>
      </div>}

      <CelebrationBurst celebration={celebration} />
      <div role="status" aria-live="polite" className={`pointer-events-none fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-semibold text-slate-100 shadow-2xl transition-all duration-300 ${toastVisible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}><span className="h-2 w-2 rounded-full bg-indigo-400" />{toastMessage}</div>
    </div>
  );
}

export default App;
