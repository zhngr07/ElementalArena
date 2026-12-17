import type { AbilityId, ElementId } from '../core/types';
import { ABILITY_DEFINITIONS } from '../abilities/AbilityRegistry';
import type { ElementalAnimationStyle } from '../abilities/AbilityTypes';
import type { FighterAnimator } from './FighterAnimator';

/**
 * ElementalAnimationController coordinates element-specific and ability-specific
 * casting animations, plus cosmetic emote & victory style overrides on FighterAnimator.
 */
export class ElementalAnimationController {
  private currentStyle: ElementalAnimationStyle | null = null;

  constructor(private animator: FighterAnimator) {}

  beginAbilityCastAnimation(abilityId: AbilityId): void {
    const def = ABILITY_DEFINITIONS[abilityId];
    this.currentStyle = def.animationStyle;
    const speedScale = def.castDuration > 0.25 ? 0.88 : def.castDuration < 0.14 ? 1.35 : 1.08;
    this.animator.setState('cast', speedScale, true);
  }

  playShowcaseAbility(element: ElementId, abilityId: AbilityId): void {
    this.animator.setElement(element);
    this.beginAbilityCastAnimation(abilityId);
  }

  getActiveStyle(): ElementalAnimationStyle | null {
    return this.currentStyle;
  }

  clearStyle(): void {
    this.currentStyle = null;
  }
}
