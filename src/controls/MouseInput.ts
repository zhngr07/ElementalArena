const HEAVY_HOLD_THRESHOLD_SEC = 0.22;

export class MouseInput {
  private leftHeld = false;
  private leftHoldTime = 0;
  private leftClickFiredHeavy = false;
  private rightHeld = false;
  private dx = 0;
  private dy = 0;
  private wheelDelta = 0;
  private lightAttackBufferTimer = 0;
  private heavyAttackBufferTimer = 0;

  handleMouseDown(button: number): void {
    if (button === 0) {
      this.leftHeld = true;
      this.leftHoldTime = 0;
      this.leftClickFiredHeavy = false;
    } else if (button === 2) {
      this.rightHeld = true;
    }
  }

  handleMouseUp(button: number): void {
    if (button === 0) {
      if (this.leftHeld && !this.leftClickFiredHeavy) {
        this.lightAttackBufferTimer = 0.14;
      }
      this.leftHeld = false;
      this.leftHoldTime = 0;
      this.leftClickFiredHeavy = false;
    } else if (button === 2) {
      this.rightHeld = false;
    }
  }

  handleMouseMove(movementX: number, movementY: number, pointerLocked: boolean, buttons: number): void {
    if (pointerLocked || this.leftHeld || buttons > 0) {
      this.dx += movementX || 0;
      this.dy += movementY || 0;
    }
  }

  handleWheel(deltaY: number): void {
    this.wheelDelta += Math.sign(deltaY) * Math.min(120, Math.abs(deltaY));
  }

  tick(dt: number): void {
    this.lightAttackBufferTimer = Math.max(0, this.lightAttackBufferTimer - dt);
    this.heavyAttackBufferTimer = Math.max(0, this.heavyAttackBufferTimer - dt);
    if (this.leftHeld && !this.leftClickFiredHeavy) {
      this.leftHoldTime += dt;
      if (this.leftHoldTime >= HEAVY_HOLD_THRESHOLD_SEC) {
        this.heavyAttackBufferTimer = 0.14;
        this.leftClickFiredHeavy = true;
      }
    }
  }

  consumeDeltas(): { dx: number; dy: number; wheel: number } {
    const out = { dx: this.dx, dy: this.dy, wheel: this.wheelDelta };
    this.dx = 0;
    this.dy = 0;
    this.wheelDelta = 0;
    return out;
  }

  isBlockHeld(): boolean {
    return this.rightHeld;
  }

  isLightBuffered(): boolean {
    return this.lightAttackBufferTimer > 0;
  }

  isHeavyBuffered(): boolean {
    return this.heavyAttackBufferTimer > 0;
  }

  consumeAttack(): void {
    this.lightAttackBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
  }

  clear(): void {
    this.leftHeld = false;
    this.leftHoldTime = 0;
    this.leftClickFiredHeavy = false;
    this.rightHeld = false;
    this.dx = 0;
    this.dy = 0;
    this.wheelDelta = 0;
    this.lightAttackBufferTimer = 0;
    this.heavyAttackBufferTimer = 0;
  }
}
