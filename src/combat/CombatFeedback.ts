import * as THREE from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import type { FighterController } from '../characters/FighterController';
import type { FloatingDamageEvent } from '../core/types';
import type { ParticleSystem } from '../effects/ParticleSystem';
import type { DamageEvent } from './CombatTypes';

const _projVec = new THREE.Vector3();

export class CombatFeedback {
  private nextDamageId = 1;

  constructor(
    private particles: ParticleSystem,
    private audio: AudioEngine,
    private cameraRig: ThirdPersonCamera,
    private camera: THREE.PerspectiveCamera,
  ) {}

  handleDamageEvent(
    ev: DamageEvent,
    defender: FighterController | undefined,
    elapsed: number,
    showDamageNumbers = true,
  ): {
    hitstop: number;
    popup: FloatingDamageEvent | null;
    flashTone: 'perfect_block' | 'perfect_dodge' | 'counter' | 'heavy_hit' | null;
  } {
    let flashTone: 'perfect_block' | 'perfect_dodge' | 'counter' | 'heavy_hit' | null = null;

    if (ev.dodged) {
      if (ev.perfectDodge) {
        this.audio.playPerfectDodge();
        this.particles.emitElementalImpact(ev.hitX, ev.hitY, ev.hitZ, 'air', 0.95);
        this.particles.emitShockwave(ev.hitX, 0, ev.hitZ, 'neutral', 2.6, 0.28);
        flashTone = 'perfect_dodge';
      } else {
        this.particles.emitElementalImpact(ev.hitX, ev.hitY, ev.hitZ, 'air', 0.55);
      }
      const popup = showDamageNumbers
        ? this.projectPopup(ev, elapsed, ev.perfectDodge ? 'PERFECT DODGE!' : 'DODGED')
        : null;
      return { hitstop: ev.perfectDodge ? 0.032 : 0, popup, flashTone };
    }

    let hitstop = 0;
    if (ev.perfectBlock) {
      this.audio.playPerfectBlock();
      this.particles.emitBurst(ev.hitX, ev.hitY, ev.hitZ, 'neutral', 20, 9.2, 1.05);
      this.particles.emitShockwave(ev.hitX, 0, ev.hitZ, 'neutral', 3.0, 0.3);
      this.cameraRig.addTrauma(0.24);
      hitstop = 0.045;
      flashTone = 'perfect_block';
    } else if (ev.blocked && !ev.guardBroken) {
      this.audio.playBlockClang();
      this.particles.emitBurst(ev.hitX, ev.hitY, ev.hitZ, 'neutral', 12, 7.0, 0.88);
      this.cameraRig.addTrauma(0.12);
    } else {
      const weighty =
        ev.isHeavy || ev.isFinisher || ev.heavyKnockback || ev.guardBroken || Boolean(ev.isCounter);
      if (ev.isCounter) {
        this.audio.playCounterHit();
        flashTone = 'counter';
      } else {
        this.audio.playImpact(weighty);
        if (weighty) flashTone = 'heavy_hit';
      }
      this.audio.playHurtReaction(weighty);
      defender?.animator.triggerHitFlash();
      this.particles.emitElementalImpact(
        ev.hitX,
        ev.hitY,
        ev.hitZ,
        ev.element,
        ev.isFinisher || ev.isCounter ? 1.65 : weighty ? 1.3 : 0.75,
      );

      if (weighty) {
        this.particles.emitShockwave(
          ev.hitX,
          0,
          ev.hitZ,
          ev.element,
          ev.isFinisher ? 4.4 : 3.4,
          0.38,
        );
        hitstop = ev.isFinisher || ev.isCounter ? 0.058 : 0.042;
      }

      this.cameraRig.addTrauma(
        ev.isFinisher || ev.isCounter ? 0.44 : weighty ? 0.34 : 0.16,
      );
    }

    const label = ev.perfectBlock
      ? 'PERFECT BLOCK!'
      : ev.guardBroken
        ? 'GUARD BREAK!'
        : ev.isCounter
          ? 'COUNTERSTRIKE!'
          : ev.finisherLabel
            ? `${ev.finisherLabel}!`
            : undefined;
    const popup = showDamageNumbers ? this.projectPopup(ev, elapsed, label) : null;
    return { hitstop, popup, flashTone };
  }

  private projectPopup(
    ev: DamageEvent,
    elapsed: number,
    label?: string,
  ): FloatingDamageEvent | null {
    _projVec.set(ev.hitX, ev.hitY + 0.95, ev.hitZ);
    _projVec.project(this.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return null;

    return {
      id: this.nextDamageId++,
      amount: ev.appliedDamage,
      label,
      isCritical: (ev.isHeavy || ev.isFinisher || ev.guardBroken || Boolean(ev.isCounter)) && !ev.blocked,
      isBlocked: ev.blocked,
      isDodged: ev.dodged,
      isCounter: Boolean(ev.isCounter),
      isPerfect: Boolean(ev.perfectBlock || ev.perfectDodge),
      element: ev.element,
      screenX: (_projVec.x * 0.5 + 0.5) * 100,
      screenY: (-_projVec.y * 0.5 + 0.5) * 100,
      createdAt: elapsed,
    };
  }
}
