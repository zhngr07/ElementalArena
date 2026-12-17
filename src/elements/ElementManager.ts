import { ABILITY_DEFINITIONS, ELEMENT_SLOT_MAP, getAbilityForSlot } from '../abilities/AbilityRegistry.ts';
import type { AbilityDefinition } from '../abilities/AbilityTypes.ts';
import type { AbilityId, AbilitySlot, ElementId } from '../core/types.ts';
import { ELEMENT_DEFINITIONS, ELEMENT_ORDER, type ElementMetadata } from './ElementDefinitions.ts';

/**
 * Central ElementManager exposing elemental metadata, kit lookup, and pairing descriptors.
 */
export const ElementManager = {
  getAllElements(): ElementId[] {
    return [...ELEMENT_ORDER];
  },

  getElementMetadata(element: ElementId): ElementMetadata {
    return ELEMENT_DEFINITIONS[element];
  },

  getElementAbilities(element: ElementId): AbilityDefinition[] {
    const slots: AbilitySlot[] = ['Q', 'E', 'R', 'F'];
    return slots.map((slot) => getAbilityForSlot(element, slot));
  },

  getAbilityConfig(abilityId: AbilityId): AbilityDefinition {
    return ABILITY_DEFINITIONS[abilityId];
  },

  getAbilityForSlot(element: ElementId, slot: AbilitySlot): AbilityDefinition {
    return getAbilityForSlot(element, slot);
  },

  getSlotMap(element: ElementId): Record<AbilitySlot, AbilityId> {
    return ELEMENT_SLOT_MAP[element];
  },

  getInteractionPreviewText(element: ElementId): string[] {
    switch (element) {
      case 'fire':
        return [
          'Fire + Water → Steam Cloud (obscuring mist & thermal burst)',
          'Fire + Air → Firestorm Spread (expanded combustion radius)',
          'Fire + Earth → Magma Stone (molten floor fissures)',
        ];
      case 'water':
        return [
          'Water + Fire → Steam Cloud (obscuring mist & thermal burst)',
          'Water + Earth → Mud Surge (heavy bog slow zone)',
          'Water + Air → Water Vortex (swirling hydro cyclone)',
        ];
      case 'earth':
        return [
          'Earth + Water → Mud Surge (heavy bog slow zone)',
          'Earth + Fire → Magma Stone (molten floor fissures)',
          'Earth + Air → Sand & Dust Vortex (abrasive whirlwind)',
        ];
      case 'air':
        return [
          'Air + Fire → Firestorm Spread (expanded combustion radius)',
          'Air + Water → Water Vortex (swirling hydro cyclone)',
          'Air + Earth → Sand & Dust Vortex (abrasive whirlwind)',
        ];
    }
  },
};
