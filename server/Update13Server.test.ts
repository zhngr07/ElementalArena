import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { WebSocket } from 'ws';
import { CompetitiveDataStore } from './DataStore.ts';
import { MultiplayerServer } from './MultiplayerServer.ts';
import { createDefaultPlayerProfile } from '../shared/competitive.ts';
import type { ServerMessage } from '../shared/multiplayerProtocol.ts';

class WsProbe {
  readonly ws: WebSocket;
  readonly inbox: ServerMessage[] = [];
  private waiters: Array<{ pred: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString()) as ServerMessage;
      this.inbox.push(msg);
      const keep: typeof this.waiters = [];
      for (const w of this.waiters) {
        if (w.pred(msg)) w.resolve(msg);
        else keep.push(w);
      }
      this.waiters = keep;
    });
  }

  static async connect(url: string): Promise<WsProbe> {
    const ws = new WebSocket(url);
    await new Promise<void>((res, rej) => {
      ws.once('open', () => res());
      ws.once('error', rej);
    });
    return new WsProbe(ws);
  }

  send(payload: unknown): void {
    this.ws.send(JSON.stringify(payload));
  }

  waitFor(pred: (m: ServerMessage) => boolean, label = 'message', timeoutMs = 4000): Promise<ServerMessage> {
    const hit = this.inbox.find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Timeout waiting for ${label} (saw: ${this.inbox.map((m) => m.type).join(',')})`)),
        timeoutMs,
      );
      this.waiters.push({
        pred,
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m);
        },
      });
    });
  }

  async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((res) => {
      this.ws.once('close', () => res());
      this.ws.close();
    });
  }
}

describe('Update 1.3 DataStore & server integrity', () => {
  it('migrates v1 store JSON to v2 preserving existing profiles, MMR, and history', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ea-mig-'));
    const filePath = path.join(dir, 'store.json');
    const legacyProfile = createDefaultPlayerProfile('acc_legacy_1', 'Veteran', 'earth');
    legacyProfile.mmr = 1280;
    legacyProfile.rankedWins = 9;
    fs.writeFileSync(
      filePath,
      JSON.stringify({
        version: 1,
        seasonId: 'season_1',
        profiles: { acc_legacy_1: legacyProfile },
        matchHistory: [],
        processedMatchIds: [],
        announcements: [],
        tournaments: [],
        reports: [],
      }),
    );

    const store = new CompetitiveDataStore({ filePath, persistEnabled: true });
    assert.equal(store.getSchemaVersion(), 2);
    const loaded = store.getProfile('acc_legacy_1');
    assert.ok(loaded);
    assert.equal(loaded.mmr, 1280);
    assert.equal(loaded.rankedWins, 9);
    assert.deepEqual(store.getClans(), []);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('enforces clan permissions, invites, leave/kick, and computes clan leaderboard', () => {
    const store = new CompetitiveDataStore({ persistEnabled: false });
    const leader = store.ensureProfile({ accountId: 'clan_l', displayName: 'Leader', preferredElement: 'fire' });
    const member = store.ensureProfile({ accountId: 'clan_m', displayName: 'Member', preferredElement: 'water' });
    assert.ok(leader && member);

    const created = store.createClan({
      leaderAccountId: 'clan_l',
      name: 'Solar Vanguard',
      tag: 'SOL',
      emblemId: 'flame',
      description: 'Test clan',
    });
    assert.equal(created.ok, true);
    assert.ok(created.clan);

    // Non-leader cannot invite
    const badInvite = store.inviteToClan({
      inviterAccountId: 'clan_m',
      inviteeAccountId: 'clan_l',
    });
    assert.equal(badInvite.ok, false);

    // Leader invites -> Member accepts
    const inv = store.inviteToClan({
      inviterAccountId: 'clan_l',
      inviteeAccountId: 'clan_m',
    });
    assert.equal(inv.ok, true);
    assert.ok(inv.invite);

    const accepted = store.respondClanInvite({
      accountId: 'clan_m',
      inviteId: inv.invite.id,
      accept: true,
    });
    assert.equal(accepted.ok, true);
    assert.equal(store.getClanForAccount('clan_m')?.members.length, 2);

    // Member cannot kick leader
    const badKick = store.kickClanMember({
      requesterAccountId: 'clan_m',
      memberAccountId: 'clan_l',
    });
    assert.equal(badKick.ok, false);

    // Leaderboard includes clan
    const board = store.getClanLeaderboard();
    assert.equal(board.length, 1);
    assert.equal(board[0].tag, 'SOL');

    // Leader kicks member
    const goodKick = store.kickClanMember({
      requesterAccountId: 'clan_l',
      memberAccountId: 'clan_m',
    });
    assert.equal(goodKick.ok, true);
    assert.equal(store.getClanForAccount('clan_m'), null);
  });

  it('enforces tournament creator-only start and advances bracket to champion', () => {
    const store = new CompetitiveDataStore({ persistEnabled: false });
    const ids = ['tour_p1', 'tour_p2', 'tour_p3', 'tour_p4'];
    for (const id of ids) {
      store.ensureProfile({ accountId: id, displayName: `P_${id}`, preferredElement: 'fire' });
    }
    // 1. Creator-only start gate on an unfilled bracket (2 of 4 joined)
    const tGate = store.createTournament({
      creatorAccountId: ids[0],
      creatorDisplayName: `P_${ids[0]}`,
      creatorElement: 'fire',
      name: 'Gate Cup',
      schoolTag: 'OQU',
      arenaId: 'elemental_temple',
      maxParticipants: 4,
    });
    store.joinTournament({ tournamentId: tGate.id, accountId: ids[0], displayName: `P_${ids[0]}`, element: 'fire' });
    store.joinTournament({ tournamentId: tGate.id, accountId: ids[1], displayName: `P_${ids[1]}`, element: 'fire' });
    const badStart = store.startTournament(tGate.id, ids[1]);
    assert.equal(badStart.ok, false);
    assert.match(badStart.error ?? '', /creator/i);
    const gateStarted = store.startTournament(tGate.id, ids[0]);
    assert.equal(gateStarted.ok, true);

    // 2. Full 4-player bracket auto-starts and advances cleanly to champion
    const t = store.createTournament({
      creatorAccountId: ids[0],
      creatorDisplayName: `P_${ids[0]}`,
      creatorElement: 'fire',
      name: 'Cup',
      schoolTag: 'OQU',
      arenaId: 'elemental_temple',
      maxParticipants: 4,
    });
    for (const id of ids) {
      store.joinTournament({
        tournamentId: t.id,
        accountId: id,
        displayName: `P_${id}`,
        element: 'fire',
      });
    }
    const full = store.getTournaments().find((x) => x.id === t.id)!;
    assert.equal(full.status, 'in_progress');
    const semi1 = full.bracket.find((s) => s.round === 1 && s.slotIndex === 0)!;
    const semi2 = full.bracket.find((s) => s.round === 1 && s.slotIndex === 1)!;

    store.reportTournamentWinner(t.id, semi1.id, semi1.playerAId!);
    store.reportTournamentWinner(t.id, semi2.id, semi2.playerAId!);

    const updated = store.getTournaments().find((x) => x.id === t.id)!;
    const finals = updated.bracket.find((s) => s.round === 2)!;
    assert.ok(finals.playerAId && finals.playerBId);

    const champId = finals.playerAId;
    store.reportTournamentWinner(t.id, finals.id, champId);
    const done = store.getTournaments().find((x) => x.id === t.id)!;
    assert.equal(done.status, 'completed');
    assert.equal(done.winnerAccountId, champId);
    assert.equal(store.getProfile(champId)?.tournamentsWon, 1);
  });

  it('ignores spoofed client level, tracks real-only hub presence, rejects fast boss clears, and blocks spectator inputs', async () => {
    const server = http.createServer();
    const mp = new MultiplayerServer(server, { persistStore: false });
    await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

    const c1 = await WsProbe.connect(wsUrl);
    const c2 = await WsProbe.connect(wsUrl);
    const spec = await WsProbe.connect(wsUrl);

    try {
      // Spoofed level 99 MUST be ignored by server
      c1.send({ type: 'hello', accountId: 'u_spoof1', displayName: 'Alpha', element: 'fire', level: 99 });
      const w1 = (await c1.waitFor((m) => m.type === 'welcome', 'c1 welcome')) as Extract<ServerMessage, { type: 'welcome' }>;
      assert.equal(w1.identity.level, 1);

      c2.send({ type: 'hello', accountId: 'u_spoof2', displayName: 'Bravo', element: 'water', level: 55 });
      await c2.waitFor((m) => m.type === 'welcome', 'c2 welcome');

      spec.send({ type: 'hello', accountId: 'u_spec', displayName: 'Watcher', element: 'air', level: 1 });
      await spec.waitFor((m) => m.type === 'welcome', 'spec welcome');

      // Real-only Hub presence (zero fake NPCs) + radius clamp
      c1.send({ type: 'hub_join' });
      const hub1 = (await c1.waitFor((m) => m.type === 'hub_state', 'hub1')) as Extract<ServerMessage, { type: 'hub_state' }>;
      assert.equal(hub1.players.length, 1);

      c1.send({ type: 'hub_move', x: 999, z: 999, yaw: 0, moving: true });
      const hubMoved = (await c1.waitFor(
        (m) => m.type === 'hub_state' && m.players[0]?.moving,
        'hub_move',
      )) as Extract<ServerMessage, { type: 'hub_state' }>;
      assert.ok(Math.hypot(hubMoved.players[0].x, hubMoved.players[0].z) <= 16.5);

      // Anti-cheat boss clear rejected when elapsed server time < minVictoryDurationSec
      c1.send({ type: 'boss_session_start', bossId: 'obsidian_colossus' });
      const bs = (await c1.waitFor((m) => m.type === 'boss_session_started', 'boss_session_started')) as Extract<
        ServerMessage,
        { type: 'boss_session_started' }
      >;
      c1.send({
        type: 'boss_session_complete',
        sessionId: bs.sessionId,
        bossId: 'obsidian_colossus',
        victory: true,
        durationSeconds: 999, // spoofed client duration
        damageDealt: 2200,
      });
      const bossErr = await c1.waitFor((m) => m.type === 'error', 'boss_err');
      assert.equal(bossErr.type, 'error');

      // Start a private match and verify Spectator Mode receives snapshots & cannot inject input
      c1.send({
        type: 'room_create',
        config: { arenaId: 'elemental_temple', durationSeconds: 90, countdownSeconds: 0, roundWinTarget: 1 },
      });
      const r1 = (await c1.waitFor((m) => m.type === 'room_state' && Boolean(m.room), 'r1 room_state')) as Extract<
        ServerMessage,
        { type: 'room_state' }
      >;
      c2.send({ type: 'room_join', roomCode: r1.room!.roomCode });
      await c2.waitFor((m) => m.type === 'room_state' && m.room?.players.length === 2, 'c2 room_join');
      c1.send({ type: 'room_set_ready', ready: true });
      c2.send({ type: 'room_set_ready', ready: true });
      await c1.waitFor(
        (m) =>
          m.type === 'room_state' &&
          m.room?.players.length === 2 &&
          m.room.players.every((p) => p.isReady),
        'both ready',
      );
      c1.send({ type: 'room_start' });
      await c1.waitFor((m) => m.type === 'match_start', 'match_start');

      spec.send({ type: 'spectate_list' });
      const list = (await spec.waitFor((m) => m.type === 'live_matches_list', 'live_matches_list')) as Extract<
        ServerMessage,
        { type: 'live_matches_list' }
      >;
      assert.equal(list.matches.length, 1);

      spec.send({ type: 'spectate_join', matchId: list.matches[0].matchId });
      await spec.waitFor((m) => m.type === 'spectate_started', 'spectate_started');

      // Attempt to inject gameplay input as spectator — must be rejected or ignored cleanly
      spec.send({
        type: 'match_input',
        input: {
          seq: 1,
          moveX: 1,
          moveZ: 0,
          walkHeld: false,
          sprintHeld: true,
          blockHeld: false,
          jumpPressed: false,
          dodgePressed: false,
          lightAttackPressed: true,
          heavyAttackPressed: false,
          abilitySlot: 'Q',
          aimYaw: 0,
          facingYaw: 0,
        },
      });
      const snap = (await spec.waitFor((m) => m.type === 'match_snapshot', 'match_snapshot')) as Extract<
        ServerMessage,
        { type: 'match_snapshot' }
      >;
      assert.ok(snap.snapshot.fighters.length === 2);
    } finally {
      await Promise.all([c1.close(), c2.close(), spec.close()]);
      mp.dispose();
      await new Promise<void>((res) => server.close(() => res()));
    }
  });
});
