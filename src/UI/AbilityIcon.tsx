import type { AbilityId, ElementId } from '../core/types';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';

interface AbilityIconProps {
  abilityId: AbilityId;
  element: ElementId;
  size?: number;
}

export function AbilityIcon({ abilityId, element, size = 18 }: AbilityIconProps) {
  const palette = ELEMENT_DEFINITIONS[element];
  const color = palette.secondaryHex;

  switch (abilityId) {
    case 'fireball':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="13" cy="12" r="5.5" fill={palette.primaryHex} stroke={color} strokeWidth="1.6" />
          <path d="M9 7C6 9 4 11.5 3 12C5 13.5 6.5 15.5 9 17" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="14" cy="11.5" r="2" fill="#fff7ed" />
        </svg>
      );
    case 'flame_wave':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 17C8 15 11 9 13 4C16 8 18 12 20 17" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6 19C10 17 13 13 15 9C17 13 18.5 16 20 19" stroke={palette.primaryHex} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'fire_dash':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 12H18M18 12L13 7M18 12L13 17" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 8H10M4 16H10" stroke={palette.primaryHex} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'inferno':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="13" r="7" stroke={palette.primaryHex} strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M12 4L14.5 9.5L19 10L15.5 14L16.5 19L12 16L7.5 19L8.5 14L5 10L9.5 9.5L12 4Z" stroke={color} strokeWidth="1.5" fill={`${palette.primaryHex}55`} />
        </svg>
      );
    case 'water_projectile':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3C15.5 8 18 11.5 18 14.5C18 17.8 15.3 20.5 12 20.5C8.7 20.5 6 17.8 6 14.5C6 11.5 8.5 8 12 3Z" fill={`${palette.primaryHex}66`} stroke={color} strokeWidth="1.7" />
          <path d="M9.5 15C10 16.5 11.2 17.5 12.8 17.5" stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'ice_spear':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 20L19 5M19 5L14 6L18 10L19 5Z" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 12L12 16" stroke={palette.primaryHex} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'water_shield':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3L19 6.2V11.8C19 16.2 16 19.6 12 21C8 19.6 5 16.2 5 11.8V6.2L12 3Z" fill={`${palette.primaryHex}55`} stroke={color} strokeWidth="1.7" />
          <circle cx="12" cy="11.5" r="2.8" stroke="#e0f2fe" strokeWidth="1.4" />
        </svg>
      );
    case 'ice_prison':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3V21M3 12H21M5.8 5.8L18.2 18.2M18.2 5.8L5.8 18.2" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12" cy="12" r="3" fill={palette.primaryHex} stroke="#e0f2fe" strokeWidth="1.2" />
        </svg>
      );
    case 'rock_throw':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="7,6 15,4 20,10 17,18 9,19 4,13" fill={`${palette.primaryHex}88`} stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M9 9L14 12L11 16" stroke={color} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'earth_wall':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="9" width="5" height="11" fill={`${palette.primaryHex}66`} stroke={color} strokeWidth="1.5" />
          <rect x="9.5" y="5" width="5" height="15" fill={`${palette.primaryHex}88`} stroke={color} strokeWidth="1.5" />
          <rect x="15" y="8" width="5" height="12" fill={`${palette.primaryHex}66`} stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case 'stone_spikes':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polygon points="4,19 7,9 10,19" fill={palette.primaryHex} stroke={color} strokeWidth="1.4" />
          <polygon points="9,19 12.5,4 16,19" fill={palette.primaryHex} stroke={color} strokeWidth="1.4" />
          <polygon points="15,19 18,10 21,19" fill={palette.primaryHex} stroke={color} strokeWidth="1.4" />
        </svg>
      );
    case 'earthquake':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M3 16H21" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M7 16L10 10L13 14L16 7L19 16" stroke={palette.secondaryHex} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M12 16L10 21M13 16L16 20" stroke={palette.primaryHex} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'air_blast':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="13" cy="12" r="5" stroke={color} strokeWidth="1.7" strokeDasharray="4 2" />
          <path d="M4 9H11M3 12H13M4 15H11" stroke={palette.secondaryHex} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'wind_dash':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 10H16C17.8 10 19 8.8 19 7.5C19 6.2 17.8 5 16.5 5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M3 14H18C19.5 14 20.5 15 20.5 16.2C20.5 17.5 19.3 18.5 18 18.5" stroke={palette.primaryHex} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'tornado':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="6" rx="7" ry="2.2" stroke={color} strokeWidth="1.6" />
          <ellipse cx="12" cy="10.5" rx="5.2" ry="1.8" stroke={color} strokeWidth="1.5" />
          <ellipse cx="12" cy="14.8" rx="3.4" ry="1.4" stroke={palette.primaryHex} strokeWidth="1.5" />
          <path d="M11 18.5L12.5 21" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'wind_barrier':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" stroke={color} strokeWidth="1.7" strokeDasharray="6 3" />
          <circle cx="12" cy="12" r="4.2" stroke={palette.primaryHex} strokeWidth="1.5" />
        </svg>
      );
  }
}
