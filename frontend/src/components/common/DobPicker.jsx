import React, { useState, useEffect } from 'react';
import { Calendar, AlertCircle, CheckCircle2, Smartphone, LayoutGrid } from 'lucide-react';
import { formatDisplayDate, toIsoDateString, validateDob } from '../../utils/dateUtils';

const MONTHS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export const DobPicker = ({
  value = '',
  onChange,
  label = 'Date of Birth',
  required = false,
  error: externalError = null
}) => {
  // Parse initial value (YYYY-MM-DD)
  const initialYear = value ? value.split('-')[0] : '';
  const initialMonth = value ? value.split('-')[1] : '';
  const initialDay = value ? value.split('-')[2] : '';

  const [day, setDay] = useState(initialDay || '');
  const [month, setMonth] = useState(initialMonth || '');
  const [year, setYear] = useState(initialYear || '');
  const [useNativePicker, setUseNativePicker] = useState(false);
  const [validationError, setValidationError] = useState(null);

  // Available years: current year down to 1900
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 1900 + 1 }, (_, i) => String(currentYear - i));

  // Determine max days in current selected month/year
  const getDaysInMonth = (m, y) => {
    if (!m) return 31;
    const monthNum = parseInt(m, 10);
    const yearNum = y ? parseInt(y, 10) : 2024; // leap year default
    return new Date(yearNum, monthNum, 0).getDate();
  };

  const maxDays = getDaysInMonth(month, year);
  const days = Array.from({ length: maxDays }, (_, i) => String(i + 1).padStart(2, '0'));

  // Update segments when value prop changes from outside
  useEffect(() => {
    if (value) {
      const parts = value.split('-');
      if (parts.length === 3) {
        setYear(parts[0]);
        setMonth(parts[1]);
        setDay(parts[2]);
      }
    }
  }, [value]);

  // Validate whenever day, month, or year changes
  const updateDate = (newDay, newMonth, newYear) => {
    setDay(newDay);
    setMonth(newMonth);
    setYear(newYear);

    if (newDay && newMonth && newYear) {
      // Check if day exceeds max days of the month
      const actualMax = getDaysInMonth(newMonth, newYear);
      let adjustedDay = newDay;
      if (parseInt(newDay, 10) > actualMax) {
        adjustedDay = String(actualMax).padStart(2, '0');
        setDay(adjustedDay);
      }

      const isoStr = `${newYear}-${newMonth}-${adjustedDay}`;
      const validation = validateDob(isoStr);

      if (!validation.isValid) {
        setValidationError(validation.error);
      } else {
        setValidationError(null);
        onChange?.(isoStr);
      }
    } else {
      setValidationError(null);
    }
  };

  const handleNativeChange = (e) => {
    const rawVal = e.target.value; // YYYY-MM-DD
    if (!rawVal) {
      onChange?.('');
      setDay('');
      setMonth('');
      setYear('');
      setValidationError(null);
      return;
    }

    const validation = validateDob(rawVal);
    if (!validation.isValid) {
      setValidationError(validation.error);
    } else {
      setValidationError(null);
      const [y, m, d] = rawVal.split('-');
      setYear(y);
      setMonth(m);
      setDay(d);
      onChange?.(rawVal);
    }
  };

  const todayIso = toIsoDateString(new Date());
  const activeError = externalError || validationError;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
        <button
          type="button"
          onClick={() => setUseNativePicker(!useNativePicker)}
          className="text-[11px] font-semibold text-[#2563EB] hover:underline flex items-center gap-1"
        >
          {useNativePicker ? (
            <>
              <LayoutGrid className="w-3 h-3" />
              Segmented Dropdowns
            </>
          ) : (
            <>
              <Smartphone className="w-3 h-3" />
              Native Calendar
            </>
          )}
        </button>
      </div>

      {useNativePicker ? (
        /* Mobile-Native Date Picker */
        <div className="relative">
          <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="date"
            max={todayIso}
            min="1900-01-01"
            value={value || ''}
            onChange={handleNativeChange}
            className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 ${
              activeError
                ? 'border-rose-300 bg-rose-50/40 text-rose-900 focus:ring-rose-500/20'
                : 'border-slate-200 bg-white text-slate-800 focus:ring-blue-500/20 focus:border-[#2563EB]'
            }`}
          />
        </div>
      ) : (
        /* Segmented Day / Month / Year Dropdowns (Web & Mobile Friendly) */
        <div className="grid grid-cols-3 gap-2">
          {/* Day */}
          <div>
            <select
              value={day}
              onChange={(e) => updateDate(e.target.value, month, year)}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 bg-white transition-all ${
                activeError
                  ? 'border-rose-300 text-rose-900 focus:ring-rose-500/20'
                  : 'border-slate-200 text-slate-800 focus:ring-blue-500/20 focus:border-[#2563EB]'
              }`}
            >
              <option value="">Day</option>
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Month */}
          <div>
            <select
              value={month}
              onChange={(e) => updateDate(day, e.target.value, year)}
              className={`w-full px-2.5 sm:px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 bg-white transition-all ${
                activeError
                  ? 'border-rose-300 text-rose-900 focus:ring-rose-500/20'
                  : 'border-slate-200 text-slate-800 focus:ring-blue-500/20 focus:border-[#2563EB]'
              }`}
            >
              <option value="">Month</option>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <select
              value={year}
              onChange={(e) => updateDate(day, month, e.target.value)}
              className={`w-full px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 bg-white transition-all ${
                activeError
                  ? 'border-rose-300 text-rose-900 focus:ring-rose-500/20'
                  : 'border-slate-200 text-slate-800 focus:ring-blue-500/20 focus:border-[#2563EB]'
              }`}
            >
              <option value="">Year</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Live Formatted Date Display & Inline Validation */}
      <div className="flex items-center justify-between min-h-[20px] px-1">
        {activeError ? (
          <p className="text-xs text-rose-600 font-semibold flex items-center gap-1 animate-fade-in">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{activeError}</span>
          </p>
        ) : value ? (
          <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Formatted: <strong className="text-[#172554]">{formatDisplayDate(value)}</strong> (DD/MM/YYYY)</span>
          </p>
        ) : (
          <span className="text-[11px] text-slate-400">Select day, month, and year</span>
        )}
      </div>
    </div>
  );
};

export default DobPicker;

