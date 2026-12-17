import type { FighterActionState } from '../core/types';
import type { CombatFighter } from '../combat/CombatTypes';
import { RUN_SPEED, SPRINT_SPEED, WALK_SPEED } from '../core/Constants';
import type { FighterAnimator } from './FighterAnimator';

/**
 * Coordinates combat action priority and smooth skeletal animation transitions
 * over the underlying Three.js AnimationMixer (FighterAnimator).
 */
export class CombatAnimationController {
  private lastComboStage = 0;

  constructor(readonly animator: FighterAnimator) {}

  setElement(element: CombatFighter['element']): void {
    this.animator.setElement(element);
  }

  triggerHitFlash(): void {
    this.animator.triggerHitFlash();
  }

  triggerJumpSquash(): void {
    this.animator.triggerJumpSquash();
  }

  triggerLandSquash(): void {
    this.animator.triggerLandSquash();
  }

  /**
   * Resolves the highest-priority FighterActionState from combat & physics state,
   * supporting smooth combo re-triggers when advancing stage 1 -> stage 2 -> stage 3.
   */
  resolveAndPlay(
    fighter: CombatFighter,
    moveSpeed: number,
    verticalVel: number,
    victoryMode: boolean,
  ): FighterActionState {
    if (fighter.hp <= 0) {
      fighter.actionState = 'ko';
    } else if (victoryMode) {
      fighter.actionState = 'victory';
    } else if (fighter.knockbackTimer > 0.04) {
      fighter.actionState = 'knockback';
    } else if (fighter.stunTimer > 0.04) {
      fighter.actionState = 'stunned';
    } else if (fighter.hitReactionTimer > 0.03) {
      fighter.actionState = 'hit';
    } else if (fighter.dodgeTimer > 0) {
      fighter.actionState = 'dodge';
    } else if (fighter.castTimer > 0) {
      fighter.actionState = 'cast';
    } else if (fighter.activeAttack) {
      fighter.actionState = fighter.activeAttack.config.kind === 'heavy' ? 'heavy_attack' : 'light_attack';
    } else if (fighter.isBlocking) {
      fighter.actionState = 'block';
    } else if (!fighter.grounded) {
      fighter.actionState = verticalVel < -1.8 ? 'fall' : 'jump';
    } else if (fighter.landTimer > 0) {
      fighter.actionState = 'land';
    } else if (moveSpeed > RUN_SPEED + 1.0) {
      fighter.actionState = 'sprint';
    } else if (moveSpeed > WALK_SPEED + 0.5) {
      fighter.actionState = 'run';
    } else if (moveSpeed > 0.4) {
      fighter.actionState = 'walk';
    } else {
      fighter.actionState = 'idle';
    }

    const ratio =
      fighter.actionState === 'sprint'
        ? moveSpeed / SPRINT_SPEED
        : moveSpeed > 0.4
          ? moveSpeed / RUN_SPEED
          : 1;

    // Retrigger combo light animation cleanly when advancing from combo stage 1 -> 2
    const activeStage = fighter.activeAttack?.comboStage ?? 0;
    const forceRetrigger =
      activeStage !== 0 &&
      activeStage !== this.lastComboStage &&
      fighter.actionState === 'light_attack';
    this.lastComboStage = activeStage;

    this.animator.setState(fighter.actionState, ratio, forceRetrigger);
    return fighter.actionState;
  }

  update(dt: number, elapsed: number, moveSpeed: number, shieldVisible: boolean, verticalVel = 0): void {
    this.animator.update(dt, elapsed, moveSpeed, shieldVisible, verticalVel);
  }
}
