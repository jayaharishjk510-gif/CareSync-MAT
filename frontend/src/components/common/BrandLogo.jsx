import React from 'react';

/**
 * Reusable BrandLogo component used consistently across navbar, header, login, register, and sidebar.
 * Employs the single official CareSync emblem asset (/logo-emblem.png).
 */
export const BrandLogo = ({
  size = 'md', // 'sm' (28px), 'md' (36px), 'lg' (48px), 'xl' (60px)
  showText = true,
  subtitle = '& CareLink',
  className = '',
  imgClassName = '',
}) => {
  const sizeMap = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
    xl: 'w-14 h-14',
  };

  const textSizes = {
    sm: { title: 'text-sm', subtitle: 'text-[9px]' },
    md: { title: 'text-base', subtitle: 'text-[10px]' },
    lg: { title: 'text-lg', subtitle: 'text-xs' },
    xl: { title: 'text-xl', subtitle: 'text-xs' },
  };

  const currentSizeClass = sizeMap[size] || sizeMap.md;
  const currentTextClass = textSizes[size] || textSizes.md;

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <img
        src="/logo-emblem.png"
        alt="CareSync"
        className={`${currentSizeClass} rounded-2xl object-contain border border-blue-100 bg-white p-0.5 shadow-2xs shrink-0 ${imgClassName}`}
      />
      {showText && (
        <div className="flex flex-col text-left">
          <span className={`font-extrabold ${currentTextClass.title} text-[#172554] tracking-tight leading-tight`}>
            CareSync
          </span>
          {subtitle && (
            <span className={`font-semibold text-[#2563EB] tracking-wide leading-none ${currentTextClass.subtitle}`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default BrandLogo;

