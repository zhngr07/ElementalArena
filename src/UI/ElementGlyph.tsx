import type { ElementId } from '../core/types';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';

interface ElementGlyphProps {
  element: ElementId;
  size?: number;
  className?: string;
}

export function ElementGlyph({ element, size = 24, className = '' }: ElementGlyphProps) {
  const palette = ELEMENT_DEFINITIONS[element];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {element === 'fire' && (
        <>
          <path
            d="M12 2.5C13.6 6.2 17.5 8.6 17.5 13.3C17.5 16.9 14.9 20.5 12 21.5C9.1 20.5 6.5 16.9 6.5 13.3C6.5 10.4 8.2 8.2 9.4 6.8C9.8 9.2 11.4 10.1 11.9 10.2C11.1 7.6 11.3 4.8 12 2.5Z"
            fill={palette.primaryHex}
            stroke="#0b0d12"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12 11.4C13.3 13.1 14.5 14.5 14.5 16.3C14.5 17.9 13.4 19.3 12 19.8C10.6 19.3 9.5 17.9 9.5 16.3C9.5 14.6 10.7 13.2 12 11.4Z"
            fill={palette.secondaryHex}
          />
        </>
      )}
      {element === 'water' && (
        <>
          <path
            d="M12 2.5C15.5 7.4 18 11.2 18 14.7C18 18.4 15.3 21.2 12 21.2C8.7 21.2 6 18.4 6 14.7C6 11.2 8.5 7.4 12 2.5Z"
            fill={palette.primaryHex}
            stroke="#0b0d12"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9.4 14.5C9.4 16.6 10.6 18.3 12.2 18.7C11.1 17.1 11.1 14.8 12.5 12.6C10.5 13 9.4 13.7 9.4 14.5Z"
            fill={palette.secondaryHex}
          />
        </>
      )}
      {element === 'earth' && (
        <>
          <path
            d="M12 3L19.5 8.2L17 19.5H7L4.5 8.2L12 3Z"
            fill={palette.primaryHex}
            stroke="#0b0d12"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M12 3V19.5M4.5 8.2L12 11.5L19.5 8.2" stroke={palette.secondaryHex} strokeWidth="1.4" />
        </>
      )}
      {element === 'air' && (
        <>
          <path
            d="M3.5 9.5H15.5C17.4 9.5 18.8 8.2 18.8 6.5C18.8 4.8 17.4 3.6 15.7 3.6C14.2 3.6 13.1 4.5 12.8 5.8"
            stroke={palette.glowHex}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M3.5 13.8H18.2C19.8 13.8 21 15 21 16.5C21 18.1 19.8 19.3 18.2 19.3C16.8 19.3 15.8 18.4 15.5 17.2"
            stroke={palette.secondaryHex}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M5.5 17.8H12.2"
            stroke={palette.primaryHex}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
