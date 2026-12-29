const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-29" becomes "29 Dec". */
export const dayLabel = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** "2026-12-29 14" becomes "14:00". */
export const hourLabel = (hour: string) => `${hour.slice(11, 13)}:00`;
