import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom Telecom Lattice Tower SVG Icon (untuk Site / POP / ODP)
 */
export const TowerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Signal waves */}
    <path d="M5.5 8.5a7.5 7.5 0 0 1 0-5" />
    <path d="M18.5 8.5a7.5 7.5 0 0 0 0-5" />
    <path d="M8.2 7.2a4 4 0 0 1 0-2.4" />
    <path d="M15.8 7.2a4 4 0 0 0 0-2.4" />
    {/* Antenna top dot */}
    <circle cx="12" cy="6" r="1.4" fill="currentColor" stroke="none" />
    {/* Tower mast & lattice */}
    <path d="M12 7.5V21" />
    <path d="M12 7.5 7 21" />
    <path d="M12 7.5 17 21" />
    <path d="M9.4 14.5h5.2" />
    <path d="M8 18.5h8" />
    <path d="M5.5 21h13" />
  </svg>
);

/**
 * Custom Fiber Optic JointBox / Splice Closure SVG Icon
 */
export const JointboxIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Dome/inline closure body */}
    <rect x="4" y="5" width="16" height="12" rx="2.5" />
    {/* Splice tray divider */}
    <line x1="4" y1="10" x2="20" y2="10" />
    {/* Core splice indicator inside */}
    <circle cx="9" cy="13.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="13.5" r="1.1" fill="currentColor" stroke="none" />
    <line x1="10" y1="13.5" x2="14" y2="13.5" />
    {/* Bottom cable entry glands */}
    <line x1="8.5" y1="17" x2="8.5" y2="21" />
    <line x1="12" y1="17" x2="12" y2="21" />
    <line x1="15.5" y1="17" x2="15.5" y2="21" />
  </svg>
);

// Inline SVG strings for Leaflet L.divIcon pins (crisp at every zoom level)
export const TOWER_PIN_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M5.5 8.5a7.5 7.5 0 0 1 0-5"/><path d="M18.5 8.5a7.5 7.5 0 0 0 0-5"/><circle cx="12" cy="6" r="1.6" fill="currentColor" stroke="none"/><path d="M12 7.5 7 21"/><path d="M12 7.5 17 21"/><path d="M9.4 14.5h5.2"/><path d="M7.8 18.5h8.4"/><path d="M5.5 21h13"/></svg>`;

export const JOINTBOX_PIN_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="4" y="4.5" width="16" height="12.5" rx="2.5"/><line x1="4" y1="9.5" x2="20" y2="9.5"/><circle cx="9" cy="13.2" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="13.2" r="1.2" fill="currentColor" stroke="none"/><line x1="10" y1="13.2" x2="14" y2="13.2"/><line x1="8.5" y1="17" x2="8.5" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="15.5" y1="17" x2="15.5" y2="21"/></svg>`;

export const MARKER_PIN_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="flex-shrink:0;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>`;

export const FAULT_PIN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="9"/><line x1="12" y1="7" x2="12" y2="13"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/></svg>`;
