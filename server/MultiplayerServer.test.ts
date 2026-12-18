import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { MultiplayerServer } from './MultiplayerServer.ts';
import { MultiplayerMatch } from './MultiplayerMatch.ts';
import { validateDisplayName, sanitizeDisplayName, validateCosmeticId } from './NameValidator.ts';
import type { ServerMessage } from '../shared/multiplayerProtocol.ts';
import { SPRINT_SPEED } from '../src/core/Constants.ts';

class TestWsClient {
  readonly ws: WebSocket;
  readonly inbox: ServerMessage[] = [];
  private waiters: Array<{
    predicate: (m: ServerMessage) => boolean;
    resolve: (m: ServerMessage) => void;
    reject: (err: Error) => void;
  }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerMessage;
      this.inbox.push(msg);
      const remaining: typeof this.waiters = [];
      for (const w of this.waiters) {
        if (w.predicate(msg)) {
          w.resolve(msg);
        } else {
          remaining.push(w);
        }
      }
      this.waiters = remaining;
    });
  }

  static async connect(url: string): Promise<TestWsClient> {
    const ws = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', reject);
    });
    return new TestWsClient(ws);
  }

  send(msg: unknown): void {
    this.ws.send(JSON.stringify(msg));
  }

  waitFor(predicate: (m: ServerMessage) => boolean, timeoutMs = 4500): Promise<ServerMessage> {
    const existing = this.inbox.find(predicate);
    if (existing) return Promise.resolve(existing);

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w.resolve !== wrappedResolve);
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for server message`));
      }, timeoutMs);

      const wrappedResolve = (m: ServerMessage) => {
        clearTimeout(timer);
        resolve(m);
      };
      this.waiters.push({ predicate, resolve: wrappedResolve, reject });
    });
  }

  clearInbox(): void {
    this.inbox.length = 0;
  }

  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

async function createTestServer() {
  const httpServer = http.createServer();
  const mp = new MultiplayerServer(httpServer, { persistStore: false });
  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = httpServer.address();
  assert(addr && typeof addr !== 'string');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  return {
    wsUrl,
    mp,
    async teardown() {
      mp.dispose();
      httpServer.closeAllConnections?.();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}

describe('NameValidator & Input Sanitization', () => {
  it('accepts valid names and normalizes extra whitespace', () => {
    const res = validateDisplayName('  Pyre   Warden_07  ');
    assert.equal(res.ok, true);
    if (res.ok) assert.equal(res.name, 'Pyre Warden_07');
  });

  it('rejects too short, too long, or unsafe names', () => {
    assert.equal(validateDisplayName('A').ok, false);
    assert.equal(validateDisplayName('ThisNameIsWayTooLongForArena').ok, false);
    assert.equal(validateDisplayName('<script>alert(1)</script>').ok, false);
    assert.equal(sanitizeDisplayName('<$*>', 'FallbackName'), 'FallbackName');
  });

  it('rejects malformed cosmetic IDs', () => {
    assert.equal(validateCosmeticId('skin_ember_knight'), 'skin_ember_knight');
    assert.equal(validateCosmeticId('../../etc/passwd'), null);
  });
});

describe('MultiplayerServer Private Rooms, Queue & Anti-Cheat Match Sync', () => {
  it('enforces private room creation, 2-player cap, invalid code rejection, and match start', async () => {
    const srv = await createTestServer();
    const c1 = await TestWsClient.connect(srv.wsUrl);
    const c2 = await TestWsClient.connect(srv.wsUrl);
    const c3 = await TestWsClient.connect(srv.wsUrl);

    try {
      c1.send({
        type: 'hello',
        displayName: 'HostIgnis',
        element: 'fire',
        level: 5,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
      });
      c2.send({
        type: 'hello',
        displayName: 'GuestTide',
        element: 'water',
        level: 4,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
      });
      c3.send({
        type: 'hello',
        displayName: 'Spectator',
        element: 'air',
        level: 2,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
      });

      const w1 = (await c1.waitFor((m) => m.type === 'welcome')) as Extract<ServerMessage, { type: 'welcome' }>;
      const w2 = (await c2.waitFor((m) => m.type === 'welcome')) as Extract<ServerMessage, { type: 'welcome' }>;
      await c3.waitFor((m) => m.type === 'welcome');

      assert.notEqual(w1.playerId, w2.playerId);

      // Invalid room code check
      c2.send({ type: 'room_join', roomCode: 'NOPE99' });
      const notFound = (await c2.waitFor((m) => m.type === 'error')) as Extract<ServerMessage, { type: 'error' }>;
      assert.equal(notFound.code, 'ROOM_NOT_FOUND');

      // Host creates private room
      c1.send({
        type: 'room_create',
        config: { arenaId: 'obsidian_foundry', durationSeconds: 120 },
      });
      const roomCreated = (await c1.waitFor(
        (m) => m.type === 'room_state' && m.room !== null,
      )) as Extract<ServerMessage, { type: 'room_state' }>;
      const roomCode = roomCreated.room!.roomCode;
      assert.equal(roomCode.length, 6);

      // Guest joins room
      c2.clearInbox();
      c2.send({ type: 'room_join', roomCode });
      const guestJoined = (await c2.waitFor(
        (m) => m.type === 'room_state' && m.room?.players.length === 2,
      )) as Extract<ServerMessage, { type: 'room_state' }>;
      assert.equal(guestJoined.room!.config.arenaId, 'volcanic_domain');

      // 3rd player is rejected with ROOM_FULL
      c3.send({ type: 'room_join', roomCode });
      const fullErr = (await c3.waitFor((m) => m.type === 'error')) as Extract<ServerMessage, { type: 'error' }>;
      assert.equal(fullErr.code, 'ROOM_FULL');

      // Guest readies up and host launches match
      c2.send({ type: 'room_set_ready', ready: true });
      await c1.waitFor(
        (m) => m.type === 'room_state' && Boolean(m.room?.players.some((p) => p.playerId === w2.playerId && p.isReady)),
      );
      c1.send({ type: 'room_start' });

      const [start1, start2] = await Promise.all([
        c1.waitFor((m) => m.type === 'match_start') as Promise<Extract<ServerMessage, { type: 'match_start' }>>,
        c2.waitFor((m) => m.type === 'match_start') as Promise<Extract<ServerMessage, { type: 'match_start' }>>,
      ]);
      assert.equal(start1.matchId, start2.matchId);
      assert.equal(start1.yourSlot, 0);
      assert.equal(start2.yourSlot, 1);

      // Health stats reflect live match
      assert.equal(srv.mp.getStats().activeMatches, 1);

      // Explicit forfeit sends authoritative result to remaining opponent
      c2.send({ type: 'match_leave' });
      const res1 = (await c1.waitFor((m) => m.type === 'match_result')) as Extract<
        ServerMessage,
        { type: 'match_result' }
      >;
      assert.equal(res1.result.reason, 'forfeit');
      assert.equal(res1.result.winnerId, w1.playerId);
    } finally {
      await Promise.all([c1.close(), c2.close(), c3.close()]);
      await srv.teardown();
    }
  });

  it('pairs two players in quick match, supports disconnect grace & reconnect token, and clears queue duplicates', async () => {
    const srv = await createTestServer();
    let c1 = await TestWsClient.connect(srv.wsUrl);
    const c2 = await TestWsClient.connect(srv.wsUrl);

    try {
      c1.send({
        type: 'hello',
        displayName: 'AlphaFlame',
        element: 'fire',
        level: 1,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
      });
      c2.send({
        type: 'hello',
        displayName: 'BetaGale',
        element: 'air',
        level: 1,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
      });

      const w1 = (await c1.waitFor((m) => m.type === 'welcome')) as Extract<ServerMessage, { type: 'welcome' }>;
      await c2.waitFor((m) => m.type === 'welcome');

      // Duplicate queue_join by c1 should keep queueLength === 1
      c1.send({ type: 'queue_join' });
      c1.send({ type: 'queue_join' });
      await c1.waitFor((m) => m.type === 'queue_status' && m.status === 'queued');
      assert.equal(srv.mp.getStats().queueLength, 1);

      // c2 joins -> pairs match
      c2.send({ type: 'queue_join' });
      const [m1, m2] = await Promise.all([
        c1.waitFor((m) => m.type === 'match_start') as Promise<Extract<ServerMessage, { type: 'match_start' }>>,
        c2.waitFor((m) => m.type === 'match_start') as Promise<Extract<ServerMessage, { type: 'match_start' }>>,
      ]);
      assert.equal(m1.matchId, m2.matchId);

      // Drop c1 socket mid-match -> c2 receives paused_reconnect notice
      await c1.close();
      const notice = (await c2.waitFor(
        (m) => m.type === 'match_reconnect_notice' && m.status === 'opponent_disconnected',
      )) as Extract<ServerMessage, { type: 'match_reconnect_notice' }>;
      assert.equal(notice.playerId, w1.playerId);

      // Reconnect c1 using server-issued reconnectToken
      c1 = await TestWsClient.connect(srv.wsUrl);
      c1.send({
        type: 'hello',
        displayName: 'AlphaFlame',
        element: 'fire',
        level: 1,
        characterSkinId: null,
        auraId: null,
        abilitySkinId: null,
        reconnectToken: w1.reconnectToken,
      });
      const resumed = await c2.waitFor(
        (m) => m.type === 'match_reconnect_notice' && m.status === 'match_resumed',
      );
      assert.equal(resumed.type, 'match_reconnect_notice');
    } finally {
      await Promise.all([c1.close(), c2.close()]);
      await srv.teardown();
    }
  });
});

describe('Authoritative MultiplayerMatch Simulation & Anti-Cheat', () => {
  it('enforces countdown lock, clamps abnormal movement speed, validates cooldowns, and computes authoritative ability damage', () => {
    const messages = new Map<string, ServerMessage[]>();
    const match = new MultiplayerMatch(
      'm_unit_test',
      { arenaId: 'elemental_temple', durationSeconds: 180 },
      {
        identity: {
          playerId: 'p0',
          displayName: 'EmberOne',
          element: 'fire',
          characterSkinId: null,
          auraId: null,
          abilitySkinId: null,
          level: 1,
          connected: true,
        },
        reconnectToken: 'tok_0',
      },
      {
        identity: {
          playerId: 'p1',
          displayName: 'StoneTwo',
          element: 'earth',
          characterSkinId: null,
          auraId: null,
          abilitySkinId: null,
          level: 1,
          connected: true,
        },
        reconnectToken: 'tok_1',
      },
      {
        sendToPlayer: (playerId, payload) => {
          const list = messages.get(playerId) ?? [];
          list.push(payload as ServerMessage);
          messages.set(playerId, list);
        },
        onMatchFinished: () => {},
      },
    );

    // Step internal simulation deterministically without spawning intervals
    const step = (ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        (match as unknown as { stepSimulation: (dt: number) => void }).stepSimulation(1 / 30);
      }
    };

    // During countdown: extreme move/attack inputs must NOT alter HP or move out of spawn
    match.handleInput('p0', {
      seq: 1,
      moveX: 9999,
      moveZ: -9999,
      walkHeld: false,
      sprintHeld: true,
      blockHeld: false,
      jumpPressed: false,
      dodgePressed: false,
      lightAttackPressed: false,
      heavyAttackPressed: false,
      abilitySlot: 'Q',
      aimYaw: Math.PI,
      facingYaw: Math.PI,
    });
    step(10);

    const p0MessagesBefore = messages.get('p0') ?? [];
    const lastSnapBefore = [...p0MessagesBefore]
      .reverse()
      .find((m) => m.type === 'match_snapshot') as Extract<ServerMessage, { type: 'match_snapshot' }>;
    assert.equal(lastSnapBefore.snapshot.phase, 'countdown');
    assert.equal(lastSnapBefore.snapshot.fighters[0].z, 10);

    // Advance past 3s countdown into active combat
    step(95);

    // Send oversized movement vector toward opponent (-Z) and test speed clamp
    messages.clear();
    match.handleInput('p0', {
      seq: 2,
      moveX: 0,
      moveZ: -500,
      walkHeld: false,
      sprintHeld: true,
      blockHeld: false,
      jumpPressed: false,
      dodgePressed: false,
      lightAttackPressed: false,
      heavyAttackPressed: false,
      abilitySlot: null,
      aimYaw: Math.PI,
      facingYaw: Math.PI,
    });
    step(30); // 1 second

    const afterMove = [...(messages.get('p0') ?? [])]
      .reverse()
      .find((m) => m.type === 'match_snapshot') as Extract<ServerMessage, { type: 'match_snapshot' }>;
    const zTraveled = 10 - afterMove.snapshot.fighters[0].z;
    assert(zTraveled > 4 && zTraveled <= SPRINT_SPEED + 0.6, `Expected bounded distance <= sprint speed, got ${zTraveled}`);

    // Aim directly toward p1 (0, -10) and cast Fireball (Q) twice rapidly
    const p0Now = afterMove.snapshot.fighters[0];
    const p1Now = afterMove.snapshot.fighters[1];
    const yawToTarget = Math.atan2(p1Now.x - p0Now.x, p1Now.z - p0Now.z);

    messages.clear();
    match.handleInput('p0', {
      seq: 3,
      moveX: 0,
      moveZ: 0,
      walkHeld: false,
      sprintHeld: false,
      blockHeld: false,
      jumpPressed: false,
      dodgePressed: false,
      lightAttackPressed: false,
      heavyAttackPressed: false,
      abilitySlot: 'Q',
      aimYaw: yawToTarget,
      facingYaw: yawToTarget,
    });
    step(15);

    // Attempt immediate illegal second cast of Q while on cooldown
    match.handleInput('p0', {
      seq: 4,
      moveX: 0,
      moveZ: 0,
      walkHeld: false,
      sprintHeld: false,
      blockHeld: false,
      jumpPressed: false,
      dodgePressed: false,
      lightAttackPressed: false,
      heavyAttackPressed: false,
      abilitySlot: 'Q',
      aimYaw: yawToTarget,
      facingYaw: yawToTarget,
    });
    step(45); // Give Fireball projectile enough flight time to strike p1

    const castEvents = (messages.get('p0') ?? [])
      .filter((m): m is Extract<ServerMessage, { type: 'match_snapshot' }> => m.type === 'match_snapshot')
      .flatMap((m) => m.snapshot.events)
      .filter((ev) => ev.kind === 'ability_cast');
    assert.equal(castEvents.length, 1, 'Cooldown must prevent duplicate rapid cast of Q');

    const latestAfterHit = [...(messages.get('p0') ?? [])]
      .reverse()
      .find((m) => m.type === 'match_snapshot') as Extract<ServerMessage, { type: 'match_snapshot' }>;
    assert(
      latestAfterHit.snapshot.fighters[1].hp < latestAfterHit.snapshot.fighters[1].maxHp,
      `Expected Fireball projectile to deal authoritative damage to p1 (hp=${latestAfterHit.snapshot.fighters[1].hp})`,
    );

    match.dispose();
  });
});

describe('Prototype 0.8 Competitive Store, Tournaments, Announcements & Safety', () => {
  it('computes ranked MMR updates, prevents duplicate matchId rewards, and persists community state', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { CompetitiveDataStore } = await import('./DataStore.ts');

    const tmpFile = path.join(os.tmpdir(), `ea_store_test_${Date.now()}.json`);
    try {
      const store = new CompetitiveDataStore({ filePath: tmpFile });
      store.ensureProfile({
        accountId: 'acc_ranked_a',
        displayName: 'Solaris',
        schoolAffiliation: 'OQU School',
        preferredElement: 'fire',
      });
      store.ensureProfile({
        accountId: 'acc_ranked_b',
        displayName: 'Glacia',
        schoolAffiliation: 'OQU School',
        preferredElement: 'water',
      });

      const first = store.recordMatchResult({
        matchId: 'match_unique_1',
        queueMode: 'ranked',
        arenaId: 'frozen_sanctuary',
        durationSeconds: 95,
        reason: 'ko',
        winnerAccountId: 'acc_ranked_a',
        loserAccountId: 'acc_ranked_b',
        players: [
          {
            accountId: 'acc_ranked_a',
            displayName: 'Solaris',
            element: 'fire',
            damageDealt: 1000,
            damageTaken: 350,
            hitsLanded: 16,
            abilitiesCast: 8,
            perfectBlocks: 2,
            perfectDodges: 1,
            maxCombo: 4,
          },
          {
            accountId: 'acc_ranked_b',
            displayName: 'Glacia',
            element: 'water',
            damageDealt: 350,
            damageTaken: 1000,
            hitsLanded: 7,
            abilitiesCast: 5,
            perfectBlocks: 0,
            perfectDodges: 0,
            maxCombo: 2,
          },
        ],
      });

      assert.equal(first.recorded, true);
      assert.ok(first.rewards.acc_ranked_a.mmrDelta > 0);
      assert.ok(first.rewards.acc_ranked_b.mmrDelta < 0);
      assert.equal(store.getLeaderboard({ limit: 10 }).length, 2);
      assert.equal(store.getLeaderboard({ limit: 10, schoolTag: 'OQU School' }).length, 2);

      // Replaying the exact same matchId must NOT double-award MMR or wins
      const dup = store.recordMatchResult({
        matchId: 'match_unique_1',
        queueMode: 'ranked',
        arenaId: 'frozen_sanctuary',
        durationSeconds: 95,
        reason: 'ko',
        winnerAccountId: 'acc_ranked_a',
        loserAccountId: 'acc_ranked_b',
        players: [
          {
            accountId: 'acc_ranked_a',
            displayName: 'Solaris',
            element: 'fire',
            damageDealt: 1000,
            damageTaken: 350,
            hitsLanded: 16,
            abilitiesCast: 8,
            perfectBlocks: 2,
            perfectDodges: 1,
            maxCombo: 4,
          },
          {
            accountId: 'acc_ranked_b',
            displayName: 'Glacia',
            element: 'water',
            damageDealt: 350,
            damageTaken: 1000,
            hitsLanded: 7,
            abilitiesCast: 5,
            perfectBlocks: 0,
            perfectDodges: 0,
            maxCombo: 2,
          },
        ],
      });
      assert.equal(dup.recorded, false);
      assert.deepEqual(dup.rewards, {});
      assert.equal(store.getProfile('acc_ranked_a')?.rankedWins, 1);

      // Announcements & Tournament lifecycle
      const ann = store.createAnnouncement({
        title: 'Spring Cup',
        body: 'Register before Friday.',
        category: 'tournament',
        schoolTag: 'OQU School',
        authorLabel: 'Solaris',
      });
      assert.equal(store.getAnnouncements()[0].id, ann.id);

      const tourn = store.createTournament({
        name: 'OQU Cup',
        schoolTag: 'OQU School',
        arenaId: 'sky_kingdom',
        maxParticipants: 4,
        creatorAccountId: 'acc_ranked_a',
        creatorDisplayName: 'Solaris',
        creatorElement: 'fire',
      });
      assert.ok(tourn);
      store.joinTournament({
        tournamentId: tourn.id,
        accountId: 'acc_ranked_b',
        displayName: 'Glacia',
        element: 'water',
      });
      const started = store.startTournament(tourn.id);
      assert.equal(started.ok, true);
      assert.equal(started.tournament?.status, 'in_progress');
      assert.ok((started.tournament?.bracket.length ?? 0) >= 1);

      // Friends, block, report
      store.addFriend('acc_ranked_a', 'acc_ranked_b');
      assert.ok(store.getProfile('acc_ranked_a')?.friendIds.includes('acc_ranked_b'));
      store.blockPlayer('acc_ranked_a', 'acc_ranked_b');
      assert.ok(store.getProfile('acc_ranked_a')?.blockedAccountIds.includes('acc_ranked_b'));
      const rep = store.createReport({
        reporterAccountId: 'acc_ranked_a',
        reportedAccountId: 'acc_ranked_b',
        reportedDisplayName: 'Glacia',
        reason: 'harassment',
        details: 'Test report',
      });
      assert.equal(rep.reason, 'harassment');
      assert.equal(store.getReportCount(), 1);
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});

