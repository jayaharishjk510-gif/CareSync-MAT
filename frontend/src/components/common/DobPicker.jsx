import React, { useState, useEffect } from 'react';
import { Calendar, AlertCircle } from 'lucide-react';
import { formatDisplayDate, toIsoDateString, validateDob } from '../../utils/dateUtils';

export const DobPicker = ({
  value = '',
  onChange,
  label = 'Date of Birth',
  required = false,
  error: externalError = null,
}) => {
  const [internalError, setInternalError] = useState(null);

  // Maximum selectable date is today (blocks future dates natively)
  const maxDate = toIsoDateString(new Date());

  const handleChange = (e) => {
    const rawVal = e.target.value; // YYYY-MM-DD
    onChange?.(rawVal);

    if (!rawVal) {
      if (required) {
        setInternalError('Date of birth is required.');
      } else {
        setInternalError(null);
      }
      return;
    }

    const validation = validateDob(rawVal);
    if (!validation.isValid) {
      setInternalError(validation.error);
    } else {
      setInternalError(null);
    }
  };

  useEffect(() => {
    if (value) {
      const validation = validateDob(value);
      if (!validation.isValid) {
        setInternalError(validation.error);
      } else {
        setInternalError(null);
      }
    } else {
      setInternalError(null);
    }
  }, [value]);

  const activeError = externalError || internalError;

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative">
        <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="date"
          value={value || ''}
          onChange={handleChange}
          max={maxDate}
          min="1900-01-01"
          required={required}
          className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 bg-white text-slate-800 ${
            activeError
              ? 'border-rose-300 focus:ring-rose-500/20 focus:border-rose-500'
              : 'border-slate-200 focus:ring-blue-500/20 focus:border-[#2563EB]'
          }`}
        />
      </div>

      {/* Live display and validation feedback */}
      <div className="flex items-center justify-between min-h-[18px] px-1 text-[11px]">
        {activeError ? (
          <span className="text-rose-600 font-semibold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            {activeError}
          </span>
        ) : value ? (
          <span className="text-slate-500 font-medium">
            Formatted: <strong className="text-slate-700 font-bold">{formatDisplayDate(value)}</strong> (DD/MM/YYYY)
          </span>
        ) : (
          <span className="text-slate-400">Format: DD/MM/YYYY</span>
        )}
      </div>
    </div>
  );
};

export default DobPicker;
