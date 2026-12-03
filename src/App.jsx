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

function cloneInitialCourses() {
  const nowMs = Date.now();
  return INITIAL_COURSES.map((course) => ({
    ...course,
    prepDone: Boolean(course.prepDone),
    examFinished: Boolean(course.examFinished) || isExamPassed(course, nowMs),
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
          examFinished: Boolean(item.examFinished ?? item.done) || isExamPassed(base),
          units,
          prep: base.type === 'theory'
            ? units.filter(Boolean).length * 20
            : normalizePrep(item.prep, base.prep),
          priority: Number.isFinite(item.priority) ? Math.max(1, Math.min(10, item.priority)) : base.priority,
        });
        baseById.delete(item.id);
      });
    }

    baseById.forEach((course) => courses.push({ ...course, prepDone: Boolean(course.prepDone), examFinished: Boolean(course.examFinished) || isExamPassed(course), units: Array.isArray(course.units) ? [...course.units] : null }));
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
  return 'from-slate-600 to-slate-500';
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

  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const totalFormatted = formatCountdown(diffMs);
  const daysLeftCeil = Math.ceil(diffMs / DAY_MS);
  const calendarDayDiff = Math.round((examSerial - todaySerial) / DAY_MS);
  let badgeText = daysLeftCeil === 1 ? '1 Day Left' : `${daysLeftCeil} Days Left`;
  let badgeClass = 'bg-blue-500/15 text-blue-300 border-blue-500/35';
  if (calendarDayDiff === 0) {
    badgeText = 'Exam Today!';
    badgeClass = 'bg-rose-500/20 text-rose-300 border-rose-500/45';
  } else if (daysLeftCeil <= 3) {
    badgeClass = 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  } else if (daysLeftCeil <= 7) {
    badgeClass = 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  }

  let todayRow;
  const intermediateRows = [];
  let examDayRow = null;
  if (calendarDayDiff <= 0) {
    todayRow = {
      label: `Today (${formatSerialDate(examSerial, false)} · till 2 PM)`,
      timeText: `${pad2(hours)}hr : ${pad2(mins)}m : ${pad2(secs)}s`,
      isToday: true,
      isExamDay: true,
    };
  } else {
    const nextISTMidnightMs = todaySerial + DAY_MS - IST_OFFSET_MS;
    const secLeftToday = Math.max(0, Math.floor((nextISTMidnightMs - nowMs) / 1000));
    todayRow = {
      label: `Today (${formatSerialDate(todaySerial, false)})`,
      timeText: `${pad2(Math.floor(secLeftToday / 3600))}hr : ${pad2(Math.floor((secLeftToday % 3600) / 60))}m : ${pad2(secLeftToday % 60)}s`,
      isToday: true,
      isExamDay: false,
    };
    for (let offset = 1; offset < calendarDayDiff; offset += 1) {
      intermediateRows.push({ label: `Day ${offset} (${formatSerialDate(todaySerial + offset * DAY_MS, false)})`, timeText: '24hr : 00m : 00s' });
    }
    examDayRow = { label: `Exam Day (${formatSerialDate(examSerial, false)} · till 2 PM)`, timeText: '14hr : 00m : 00s', isExamDay: true };
  }

  return { status: 'upcoming', badgeText, badgeClass, totalFormatted, todayRow, intermediateRows, examDayRow };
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

function ProgressBar({ value, completed = false, label = 'Progress' }) {
  return (
    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full bg-linear-to-r ${completed ? 'from-amber-400 to-emerald-400' : 'from-indigo-500 via-cyan-400 to-emerald-400'} transition-all duration-300`} style={{ width: `${value}%` }} />
    </div>
  );
}

function BreakdownRow({ row }) {
  const rowClass = row.isToday
    ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-100'
    : row.isExamDay
      ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-100'
      : 'border-slate-800/80 bg-slate-900/80 text-slate-300';
  const timeClass = row.isToday ? 'text-cyan-300' : row.isExamDay ? 'text-indigo-200' : 'text-slate-200';
  return (
    <div className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs ${rowClass}`}>
      <span className="truncate font-medium">{row.label}</span>
      <span className={`shrink-0 font-mono font-semibold ${timeClass}`}>{row.timeText}</span>
    </div>
  );
}

function CountdownPanel({ course, countdown, expanded, onToggleExpanded }) {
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

  const hasMore = countdown.intermediateRows.length > 3;
  const visibleRows = hasMore && !expanded ? countdown.intermediateRows.slice(0, 2) : countdown.intermediateRows;
  const rows = [countdown.todayRow, ...visibleRows, countdown.examDayRow].filter(Boolean);
  const hiddenCount = countdown.intermediateRows.length - 2;
  return (
    <div className="space-y-3 rounded-xl border border-slate-800/90 bg-slate-950/75 p-3.5">
      <div className="flex flex-col gap-2 border-b border-slate-800/80 pb-2.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Time Remaining (till 2:00 PM)</span>
        <div className="font-mono text-base font-extrabold tracking-tight text-cyan-300 sm:text-lg">{countdown.totalFormatted}</div>
      </div>
      <div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">{rows.map((row, index) => <BreakdownRow key={`${row.label}-${index}`} row={row} />)}</div>
        {hasMore && (
          <button type="button" onClick={onToggleExpanded} className={`${buttonBase} mt-2 w-full border-slate-800 bg-slate-900/90 py-1.5 text-[11px] text-indigo-300 hover:border-indigo-500/40 hover:bg-slate-800`}>
            {expanded ? 'Show fewer days ▲' : `+${hiddenCount} more ${hiddenCount === 1 ? 'day' : 'days'} ▼`}
          </button>
        )}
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

function CourseCard({ course, nowMs, cardExpanded, onToggleCardExpanded, expanded, onToggleExpanded, onChangePrep, onToggleUnit, onChangePriority, onTogglePrepDone, onToggleExamFinished, onMoveCourse, onDragReady, onDragStart, onDragEnd, onDragOver, onDragLeave, onDrop, draggedCourseId, draggableCourseId, dropHint }) {
  const countdown = computeCountdownData(course, nowMs);
  const priority = getPriorityMeta(course.priority);
  const sliderPct = ((course.priority - 1) / 9) * 100;
  const isTheory = course.type === 'theory';
  const isDragging = draggedCourseId === course.id;
  const dropPosition = dropHint?.id === course.id ? dropHint.position : null;
  const dropClass = dropPosition === 'before' ? 'drop-before' : dropPosition === 'after' ? 'drop-after' : '';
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
      className={`course-card flex flex-col gap-3 rounded-2xl border p-4 shadow-xl sm:p-5 ${course.examFinished ? 'completed-card border-slate-700/70 bg-slate-900/60' : 'border-slate-800/90 bg-slate-900/85 hover:border-slate-700'} ${isDragging ? 'dragging' : ''} ${dropClass}`}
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
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${countdown.badgeClass}`}>{countdown.badgeText}</span>
              {course.prepDone && <span className="rounded-full border border-cyan-500/40 bg-cyan-500/20 px-2.5 py-0.5 text-xs font-bold text-cyan-300">Prep Done</span>}
              {course.examFinished && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">Exam Finished</span>}
            </div>
            <h3 className={`mt-1.5 text-base font-bold leading-snug sm:text-lg ${course.examFinished ? 'text-slate-400 line-through' : 'text-white'}`}>{course.title}</h3>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleCardExpanded(course.id)}
          aria-expanded={cardExpanded}
          aria-controls={`details-${course.id}`}
          className={`${buttonBase} flex shrink-0 items-center gap-1.5 border-slate-700 bg-slate-800/90 px-3 py-2 text-slate-300 hover:bg-slate-700 hover:text-white`}
        >
          <span>{cardExpanded ? 'Hide Details' : 'Details'}</span>
          <Icon name="chevron" className={`h-4 w-4 transition-transform duration-200 ${cardExpanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-1 items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label={`Preparation progress for ${course.title}`} aria-valuenow={course.prep} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full rounded-full bg-linear-to-r ${getPrepGradient(course.prep)} transition-all duration-300`} style={{ width: `${course.prep}%` }} />
          </div>
          <span className="shrink-0 font-mono text-xs font-bold text-slate-200">{course.prep}%</span>
        </div>
        <div className={`shrink-0 font-mono text-xs font-bold ${countdown.status === 'passed' ? 'text-slate-400' : 'text-cyan-300'}`}>
          {summaryCountdownText}
        </div>
      </div>

      {cardExpanded && (
        <div id={`details-${course.id}`} className="flex flex-col gap-4 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => onTogglePrepDone(course.id)} aria-pressed={course.prepDone} className={`${buttonBase} flex shrink-0 items-center gap-1.5 px-3 py-2 ${course.prepDone ? 'border-cyan-500/40 bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30' : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'}`}>
              <Icon name="check" />Prep Done
            </button>
            <button type="button" onClick={() => onToggleExamFinished(course.id)} disabled={countdown.status === 'passed'} title={countdown.status === 'passed' ? 'Automatically marked finished after exam date passed' : undefined} aria-pressed={course.examFinished} className={`${buttonBase} flex shrink-0 items-center gap-1.5 px-3 py-2 ${course.examFinished ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 disabled:cursor-default disabled:hover:bg-emerald-500/20' : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'}`}>
              <Icon name="check" />Exam Finished
            </button>
          </div>

          {course.examDateISO && <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800/70 bg-slate-950/50 p-2.5 text-xs">
            {[['Reporting', course.reportingTime], ['Start Time', course.startTime], ['End Time', course.endTime]].map(([label, value]) => <div key={label}><div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</div><div className="mt-0.5 font-mono font-semibold text-slate-200">{value} IST</div></div>)}
          </div>}

          <CountdownPanel course={course} countdown={countdown} expanded={expanded} onToggleExpanded={() => onToggleExpanded(course.id)} />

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
  const [expandedBreakdowns, setExpandedBreakdowns] = useState(savedState.expandedBreakdowns);
  const [expandedCards, setExpandedCards] = useState(savedState.expandedCards);
  const [nowMs, setNowMs] = useState(Date.now());
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [toastSequence, setToastSequence] = useState(0);
  const [draggedCourseId, setDraggedCourseId] = useState(null);
  const [draggableCourseId, setDraggableCourseId] = useState(null);
  const [dropHint, setDropHint] = useState(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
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
        expandedBreakdowns,
        expandedCards,
        courses: courses.map(({ id, prepDone, examFinished, units, prep, priority }) => ({ id, prepDone, examFinished, units, prep, priority })),
      }));
    } catch (error) {
      console.error('Error saving tracker state to localStorage:', error);
    }
  }, [activeFilter, courses, customOrderActive, expandedBreakdowns, expandedCards]);

  useEffect(() => {
    if (!toastVisible) return undefined;
    const timeout = window.setTimeout(() => setToastVisible(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [toastVisible, toastMessage, toastSequence]);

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

  const scheduledPending = useMemo(() => courses.filter((course) => !course.examFinished && course.examDateISO), [courses]);
  const unscheduledPending = useMemo(() => courses.filter((course) => !course.examFinished && !course.examDateISO), [courses]);
  const completedCourses = useMemo(() => courses.filter((course) => course.examFinished), [courses]);
  const doneCount = completedCourses.length;
  const avgPrep = courses.length ? Math.round(courses.reduce((sum, course) => sum + course.prep, 0) / courses.length) : 0;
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

  function updateCourse(id, updater) {
    setCourses((current) => current.map((course) => course.id === id ? updater(course) : course));
  }

  function togglePrepDone(id) {
    const target = courses.find((course) => course.id === id);
    if (!target) return;
    updateCourse(id, (course) => ({ ...course, prepDone: !course.prepDone }));
    showToast(!target.prepDone ? `${target.code} preparation marked done` : `${target.code} preparation unmarked`);
  }

  function toggleExamFinished(id) {
    const target = courses.find((course) => course.id === id);
    if (!target) return;
    setCourses((current) => {
      const updated = current.map((course) => course.id === id ? { ...course, examFinished: !course.examFinished } : course);
      return customOrderActive ? updated : updated.sort(compareChronological);
    });
    showToast(!target.examFinished ? `${target.code} moved to Completed` : `${target.code} restored to timeline`);
  }

  function changePrep(id, prep) {
    updateCourse(id, (course) => ({
      ...course,
      prep,
      units: course.type === 'theory' ? [0, 1, 2, 3, 4].map((index) => index < prep / 20) : null,
    }));
  }

  function toggleUnit(id, index, checked) {
    updateCourse(id, (course) => {
      const units = course.units.map((value, unitIndex) => unitIndex === index ? checked : value);
      return { ...course, units, prep: units.filter(Boolean).length * 20 };
    });
  }

  function toggleExpanded(id) {
    setExpandedBreakdowns((current) => ({ ...current, [id]: !current[id] }));
  }

  function toggleCardExpanded(id) {
    setExpandedCards((current) => ({ ...current, [id]: !current[id] }));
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
    setExpandedBreakdowns({});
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
    onToggleExpanded: toggleExpanded,
    onChangePrep: changePrep,
    onToggleUnit: toggleUnit,
    onChangePriority: (id, priority) => updateCourse(id, (course) => ({ ...course, priority })),
    onTogglePrepDone: togglePrepDone,
    onToggleExamFinished: toggleExamFinished,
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
        <div className={`${panelClass} flex flex-col justify-between p-4 sm:p-5`}>
          <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Overall Prep Readiness</span><span className="rounded-lg border border-emerald-500/25 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">{avgPrep}%</span></div>
          <div className="flex items-baseline gap-2"><span className="font-mono text-3xl font-extrabold text-white">{avgPrep}%</span><span className="text-xs text-slate-400">avg across {courses.length} courses</span></div>
          <ProgressBar value={avgPrep} label="Average preparation readiness" />
        </div>
        <div className={`${panelClass} flex flex-col justify-between p-4 sm:col-span-2 sm:p-5 lg:col-span-1`}>
          <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wider text-amber-400">Completed Courses</span><span className="rounded-lg border border-rose-500/25 bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-300">{highPriorityCount} High Priority</span></div>
          <div className="flex items-baseline gap-2"><span className="font-mono text-3xl font-extrabold text-white">{doneCount}</span><span className="text-sm font-medium text-slate-400">/ {courses.length} completed</span></div>
          <ProgressBar value={completedPercent} completed label="Courses completed" />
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
          <button type="button" onClick={resetTimeline} className={`${buttonBase} flex items-center gap-1.5 px-3.5 py-2 ${customOrderActive ? 'border-indigo-400 bg-indigo-600 text-white shadow-md shadow-indigo-600/30 hover:bg-indigo-500' : 'border-indigo-500/40 bg-indigo-600/20 text-indigo-200 hover:bg-indigo-600/35'}`}><Icon name="reset" />Reset to Exam Timeline</button>
          <button type="button" onClick={() => setIsResetOpen(true)} className={`${buttonBase} border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-rose-300 hover:bg-rose-500/20`}>Reset All</button>
        </div>
      </section>

      <main className="space-y-10">
        {showPending && (scheduledPending.length > 0 || activeFilter === 'all' || unscheduledPending.length > 0) && <section aria-labelledby="scheduled-heading">
          <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2.5"><span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.6)]" /><h2 id="scheduled-heading" className="text-sm font-bold uppercase tracking-wider text-slate-200 sm:text-base">Upcoming Scheduled Exams</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-cyan-300">{scheduledPending.length}</span></div><span className="hidden text-xs text-slate-500 sm:inline">{customOrderActive ? 'Custom manual order' : 'Ordered soonest first'}</span></div>
          <div className="space-y-4">
            {scheduledPending.length === 0 ? <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 py-8 text-center text-sm text-slate-400">All scheduled written exams are marked done!</div> : scheduledPending.map((course, index) => <div key={course.id} className="space-y-4"><CourseCard course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} expanded={Boolean(expandedBreakdowns[course.id])} {...cardHandlers} />{index < scheduledPending.length - 1 && <GapDivider previous={course} next={scheduledPending[index + 1]} />}</div>)}
          </div>
        </section>}

        {showPending && unscheduledPending.length > 0 && <section aria-labelledby="unscheduled-heading">
          <div className="mb-4 flex items-center gap-2.5 border-t border-slate-800/80 pt-4"><span className="h-2.5 w-2.5 rounded-full bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.6)]" /><h2 id="unscheduled-heading" className="text-sm font-bold uppercase tracking-wider text-slate-200 sm:text-base">Practical &amp; Project</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-violet-300">{unscheduledPending.length}</span></div>
          <div className="space-y-4">{unscheduledPending.map((course) => <CourseCard key={course.id} course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} expanded={Boolean(expandedBreakdowns[course.id])} {...cardHandlers} />)}</div>
        </section>}

        {showCompleted && completedCourses.length > 0 && <section aria-labelledby="completed-heading">
          <div className="mb-4 flex items-center gap-2.5 border-t border-slate-800/80 pt-4"><span className="h-2.5 w-2.5 rounded-full bg-slate-400" /><h2 id="completed-heading" className="text-sm font-bold uppercase tracking-wider text-slate-400">Completed</h2><span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-400">{completedCourses.length}</span></div>
          <div className="space-y-4">{completedCourses.map((course) => <CourseCard key={course.id} course={course} nowMs={nowMs} cardExpanded={Boolean(expandedCards[course.id])} expanded={Boolean(expandedBreakdowns[course.id])} {...cardHandlers} />)}</div>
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

      <div role="status" aria-live="polite" className={`pointer-events-none fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-xs font-semibold text-slate-100 shadow-2xl transition-all duration-300 ${toastVisible ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}><span className="h-2 w-2 rounded-full bg-indigo-400" />{toastMessage}</div>
    </div>
  );
}

export default App;
