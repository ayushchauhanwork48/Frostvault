import React from 'react';

const SNOWFLAKES = [
  { left: '8%', size: 4, duration: '14s', delay: '0s', opacity: 0.35 },
  { left: '16%', size: 3, duration: '19s', delay: '-5s', opacity: 0.25 },
  { left: '25%', size: 5, duration: '16s', delay: '-9s', opacity: 0.3 },
  { left: '34%', size: 3, duration: '22s', delay: '-3s', opacity: 0.2 },
  { left: '43%', size: 4, duration: '15s', delay: '-11s', opacity: 0.35 },
  { left: '54%', size: 3, duration: '20s', delay: '-7s', opacity: 0.25 },
  { left: '63%', size: 5, duration: '17s', delay: '-2s', opacity: 0.3 },
  { left: '72%', size: 3, duration: '21s', delay: '-13s', opacity: 0.2 },
  { left: '81%', size: 4, duration: '15s', delay: '-6s', opacity: 0.3 },
  { left: '91%', size: 3, duration: '18s', delay: '-10s', opacity: 0.25 },
];

export const WinterAtmosphere: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden text-sky-300/70 dark:text-sky-200/40"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake-dot"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            opacity: flake.opacity,
          }}
        />
      ))}
    </div>
  );
};
