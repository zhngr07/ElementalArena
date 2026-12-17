import RAPIER from '@dimforge/rapier3d-compat';
import { ARENA_PILLARS, ARENA_RADIUS, ARENA_WALL_HEIGHT, FIGHTER_HEIGHT, FIGHTER_RADIUS } from '../core/Constants';
import { resolveArenaCollisions, type Vec2XZ } from './ArenaBounds';

export interface FighterPhysicsBody {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  rigidBody?: RAPIER.RigidBody;
  collider?: RAPIER.Collider;
}

export class PhysicsWorld {
  private world: RAPIER.World | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private bodies = new Map<string, FighterPhysicsBody>();

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        await RAPIER.init();
        this.world = new RAPIER.World({ x: 0, y: -24, z: 0 });

        // Arena ground slab collider
        const groundBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
        this.world.createCollider(
          RAPIER.ColliderDesc.cylinder(0.5, ARENA_RADIUS + 4).setFriction(0.8),
          groundBody,
        );

        // Arena circular boundary walls (approximated by 32 perimeter segments)
        const segments = 32;
        for (let i = 0; i < segments; i++) {
          const theta = (i / segments) * Math.PI * 2;
          const nextTheta = ((i + 1) / segments) * Math.PI * 2;
          const midTheta = (theta + nextTheta) * 0.5;
          const segLen = 2 * ARENA_RADIUS * Math.sin(Math.PI / segments);
          const wx = Math.cos(midTheta) * (ARENA_RADIUS + 0.55);
          const wz = Math.sin(midTheta) * (ARENA_RADIUS + 0.55);

          const wallDesc = RAPIER.RigidBodyDesc.fixed()
            .setTranslation(wx, ARENA_WALL_HEIGHT * 0.5, wz)
            .setRotation({
              x: 0,
              y: Math.sin(-midTheta * 0.5),
              z: 0,
              w: Math.cos(-midTheta * 0.5),
            });
          const wallBody = this.world.createRigidBody(wallDesc);
          this.world.createCollider(
            RAPIER.ColliderDesc.cuboid(0.55, ARENA_WALL_HEIGHT * 1.5, segLen * 0.55),
            wallBody,
          );
        }

        // Stone pillar colliders
        for (const pillar of ARENA_PILLARS) {
          const pBody = this.world.createRigidBody(
            RAPIER.RigidBodyDesc.fixed().setTranslation(pillar.x, pillar.height * 0.5, pillar.z),
          );
          this.world.createCollider(
            RAPIER.ColliderDesc.cylinder(pillar.height * 0.5, pillar.radius),
            pBody,
          );
        }

        // Attach any pre-registered fighter bodies
        for (const fighter of this.bodies.values()) {
          this.attachRapierBody(fighter);
        }

        this.initialized = true;
      } catch (err) {
        console.warn('Rapier WASM initialization fell back to deterministic solver:', err);
      }
    })();

    return this.initPromise;
  }

  private attachRapierBody(fighter: FighterPhysicsBody): void {
    if (!this.world || fighter.rigidBody) return;
    const rbDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      fighter.x,
      fighter.y + FIGHTER_HEIGHT * 0.5,
      fighter.z,
    );
    const rb = this.world.createRigidBody(rbDesc);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(FIGHTER_HEIGHT * 0.28, FIGHTER_RADIUS),
      rb,
    );
    fighter.rigidBody = rb;
    fighter.collider = collider;
  }

  registerFighter(id: string, x: number, y: number, z: number): FighterPhysicsBody {
    const body: FighterPhysicsBody = {
      id,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: y <= 0.01,
    };
    this.bodies.set(id, body);
    if (this.initialized) {
      this.attachRapierBody(body);
    }
    return body;
  }

  setFighterPosition(id: string, x: number, y: number, z: number): void {
    const body = this.bodies.get(id);
    if (!body) return;
    body.x = x;
    body.y = y;
    body.z = z;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.grounded = y <= 0.01;
    if (body.rigidBody) {
      body.rigidBody.setNextKinematicTranslation({
        x: body.x,
        y: body.y + FIGHTER_HEIGHT * 0.5,
        z: body.z,
      });
    }
  }

  step(dt: number, dynamicObstacles: import('../core/types').DynamicObstacle[] = []): void {
    // Advance fighter kinematics and enforce arena + pillar + elemental obstacle + fighter collisions
    const fighters = Array.from(this.bodies.values());
    for (const f of fighters) {
      f.x += f.vx * dt;
      f.z += f.vz * dt;

      if (!f.grounded || f.vy > 0) {
        f.vy += -24 * dt;
        f.y += f.vy * dt;
        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          f.grounded = true;
        }
      }

      const clamped: Vec2XZ = resolveArenaCollisions(
        f.x,
        f.z,
        FIGHTER_RADIUS,
        ARENA_RADIUS,
        ARENA_PILLARS,
        dynamicObstacles,
        f.id,
      );
      f.x = clamped.x;
      f.z = clamped.z;
    }

    // Fighter-to-fighter soft separation so fighters never overlap awkwardly
    if (fighters.length >= 2) {
      const a = fighters[0];
      const b = fighters[1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const minDist = FIGHTER_RADIUS * 2.15;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.01;
        const overlap = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const ca = resolveArenaCollisions(a.x, a.z, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS, dynamicObstacles, a.id);
        a.x = ca.x;
        a.z = ca.z;
        const cb = resolveArenaCollisions(b.x, b.z, FIGHTER_RADIUS, ARENA_RADIUS, ARENA_PILLARS, dynamicObstacles, b.id);
        b.x = cb.x;
        b.z = cb.z;
      }
    }

    if (this.initialized && this.world) {
      for (const f of fighters) {
        if (f.rigidBody) {
          f.rigidBody.setNextKinematicTranslation({
            x: f.x,
            y: f.y + FIGHTER_HEIGHT * 0.5,
            z: f.z,
          });
        }
      }
      this.world.timestep = dt;
      this.world.step();
    }
  }

  dispose(): void {
    this.bodies.clear();
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.initialized = false;
    this.initPromise = null;
  }
}
