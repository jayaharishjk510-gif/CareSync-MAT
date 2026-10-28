/**
 * Utility functions for date calculations, schedule expansion, and timezone handling.
 */

/**
 * Returns UTC Date object from a date string (YYYY-MM-DD) and a 24-hr time string (HH:mm)
 */
export const combineDateAndTime = (dateStr, timeStr) => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const baseDate = new Date(dateStr);
  
  // Set in UTC or local base
  const year = baseDate.getUTCFullYear();
  const month = baseDate.getUTCMonth();
  const day = baseDate.getUTCDate();

  return new Date(Date.UTC(year, month, day, hours, minutes, 0, 0));
};

/**
 * Formats a Date object to YYYY-MM-DD in UTC
 */
export const formatDateToUTCString = (date) => {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Generates all occurrence dates between startDate and endDate
 */
export const getDatesInRange = (startDate, endDate) => {
  const dates = [];
  const current = new Date(startDate);
  const end = new Date(endDate);
  
  // Normalize to UTC midnight
  current.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(23, 59, 59, 999);

  while (current <= end) {
    dates.push(new Date(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
};

/**
 * Checks if a scheduled dose is past its grace period
 * @param {Date} scheduledTime
 * @param {number} gracePeriodMinutes
 * @param {Date} [currentTime]
 */
export const isDoseOverdue = (scheduledTime, gracePeriodMinutes = 60, currentTime = new Date()) => {
  const dueEpoch = new Date(scheduledTime).getTime();
  const gracePeriodMs = gracePeriodMinutes * 60 * 1000;
  return currentTime.getTime() > (dueEpoch + gracePeriodMs);
};
