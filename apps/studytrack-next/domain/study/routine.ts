import { studyWeekdays, type StudyRoutine } from "./schema";

const minutesInDay = 1440;
const minuteOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

// Monday-first calendar totals, including the previous evening's overnight spill.
export function dailyStudyMinutes(routine: StudyRoutine) {
  return studyWeekdays.map((day, index) => {
    const window = routine[day];
    const previous = routine[studyWeekdays[(index + 6) % 7]];
    const spill = previous?.start && previous.end && previous.end < previous.start ? minuteOfDay(previous.end) : 0;
    if (!window?.start || !window.end) return spill;
    const start = minuteOfDay(window.start);
    const end = window.end < window.start ? minutesInDay : minuteOfDay(window.end);
    return spill + Math.max(0, end - Math.max(start, spill));
  });
}

export function studyDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}
