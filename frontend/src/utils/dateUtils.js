/**
 * Utility functions for consistent date display (DD/MM/YYYY) and validation across CareSync.
 */

// Formats any valid date, timestamp, or ISO string to DD/MM/YYYY
export const formatDisplayDate = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

// Formats to YYYY-MM-DD for standard ISO / input storage
export const toIsoDateString = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${year}-${month}-${day}`;
};

// Validates a date of birth:
// 1. Must be a valid date
// 2. Must not be in the future
// 3. Must be reasonable (year >= 1900, age <= 125)
export const validateDob = (dateInput) => {
  if (!dateInput) {
    return { isValid: false, error: 'Date of birth is required.' };
  }

  const d = new Date(dateInput);
  if (isNaN(d.getTime())) {
    return { isValid: false, error: 'Please enter a valid calendar date.' };
  }

  const today = new Date();
  today.setHours(23, 59, 59, 999);

  if (d > today) {
    return { isValid: false, error: 'Date of birth cannot be in the future.' };
  }

  const minYear = 1900;
  if (d.getFullYear() < minYear) {
    return { isValid: false, error: `Birth year cannot be earlier than ${minYear}.` };
  }

  const ageYears = (today.getTime() - d.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
  if (ageYears > 125) {
    return { isValid: false, error: 'Please enter a realistic age.' };
  }

  return { isValid: true, error: null };
};

