import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Eye,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  User,
  Users,
  Skull,
  Calendar,
} from 'lucide-react';
import type { ElementId, GameScreen } from '../core/types';
import type { OnlineClient, OnlineSessionState } from '../multiplayer/OnlineClient';
import {
  ElementalHubScene,
  type ProjectedHubLabel,
} from '../hub/ElementalHubScene';
import { HUB_EMOTES, getFrameHex, getTitleLabel } from '../../shared/cosmetics';
import { getAccountLevelFromXp, getRankForMmr } from '../../shared/competitive';
import { ELEMENT_DEFINITIONS } from '../elements/ElementDefinitions';

interface HubViewProps {
  selectedElement: ElementId;
  displayName: string;
  onlineClient: OnlineClient;
  onlineState: OnlineSessionState;
  onNavigate: (screen: GameScreen) => void;
  onQuickPlay: () => void;
  onBack: () => void;
}

export function HubView({
  selectedElement,
  displayName,
  onlineClient,
  onlineState,
  onNavigate,
  onQuickPlay,
  onBack,
}: HubViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ElementalHubScene | null>(null);
  const [labels, setLabels] = useState<ProjectedHubLabel[]>([]);
  const [inspectMode, setInspectMode] = useState(false);

  const connected =
    onlineState.connectionStatus === 'connected' ||
    onlineState.connectionStatus === 'unstable';

  const levelInfo = getAccountLevelFromXp(onlineState.profile?.accountXp ?? 0);
  const mmr = onlineState.profile?.mmr ?? 1000;
  const rank = getRankForMmr(mmr);

  // Join server Hub when connected, leave on unmount
  useEffect(() => {
    if (connected) {
      onlineClient.hubJoin();
    }
    return () => {
      if (onlineClient.getState().connectionStatus === 'connected') {
        onlineClient.hubLeave();
      }
    };
  }, [connected, onlineClient]);

  // Mount lightweight 3D Sanctuary Hub scene
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new ElementalHubScene(
      el,
      {
        playerId: onlineState.playerId ?? 'local',
        displayName: onlineState.profile?.displayName ?? displayName,
        element: selectedElement,
        level: levelInfo.level,
        mmr,
        rankTierLabel: rank.label,
        clanTag: onlineState.myClan?.tag ?? onlineState.profile?.clanTag ?? null,
        selectedTitleId: onlineState.profile?.selectedTitleId,
        selectedFrameId: onlineState.profile?.selectedFrameId,
      },
      {
        onLocalMove: (st) => {
          if (onlineClient.getState().connectionStatus === 'connected') {
            onlineClient.hubMove(st.x, st.z, st.yaw, st.moving);
          }
        },
        onLabelsUpdate: (next) => {
          setLabels(next);
        },
      },
    );
    sceneRef.current = scene;

    const unsubEmote = onlineClient.subscribeMessages((msg) => {
      if (msg.type === 'hub_player_emote') {
        const emoteDef = HUB_EMOTES.find((e) => e.id === msg.emoteId);
        if (emoteDef) {
          if (msg.playerId === onlineClient.getState().playerId) {
            scene.triggerLocalEmote(emoteDef.label);
          } else {
            scene.triggerRemoteEmote(msg.playerId, emoteDef.label);
          }
        }
      }
    });

    return () => {
      unsubEmote();
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep local character metadata synced
  useEffect(() => {
    sceneRef.current?.updateLocalMeta({
      playerId: onlineState.playerId ?? 'local',
      displayName: onlineState.profile?.displayName ?? displayName,
      element: selectedElement,
      level: levelInfo.level,
      mmr,
      rankTierLabel: rank.label,
      clanTag: onlineState.myClan?.tag ?? onlineState.profile?.clanTag ?? null,
      selectedTitleId: onlineState.profile?.selectedTitleId,
      selectedFrameId: onlineState.profile?.selectedFrameId,
    });
  }, [
    onlineState.playerId,
    onlineState.profile,
    onlineState.myClan,
    displayName,
    selectedElement,
    levelInfo.level,
    mmr,
    rank.label,
  ]);

  // Sync ONLY real connected players received from server (ZERO fake NPCs)
  useEffect(() => {
    sceneRef.current?.syncRemotePlayers(onlineState.hubPlayers);
  }, [onlineState.hubPlayers]);

  useEffect(() => {
    sceneRef.current?.setInspectMode(inspectMode);
  }, [inspectMode]);

  const handleEmote = (emoteId: string) => {
    const emoteDef = HUB_EMOTES.find((e) => e.id === emoteId);
    if (emoteDef) {
      sceneRef.current?.triggerLocalEmote(emoteDef.label);
    }
    if (connected) {
      onlineClient.hubEmote(emoteId);
    }
  };

  const remoteCount = onlineState.hubPlayers.filter(
    (p) => p.playerId !== onlineState.playerId,
  ).length;

  return (
    <div
      className="fixed inset-0 z-20 bg-[#0b1320] overflow-hidden select-none"
      data-testid="hub-view"
    >
      {/* 3D Sanctuary Canvas */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Projected Floating Player Nameplates (real players only) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.map((lbl) => {
          const frameHex = getFrameHex(lbl.selectedFrameId);
          const elColor = ELEMENT_DEFINITIONS[lbl.element].secondaryHex;
          const titleLabel = lbl.selectedTitleId
            ? getTitleLabel(lbl.selectedTitleId)
            : '';
          return (
            <div
              key={lbl.playerId}
              className="absolute -translate-x-1/2 -translate-y-full text-center"
              style={{ left: `${lbl.screenX}%`, top: `${lbl.screenY}%` }}
            >
              {lbl.emoteLabel && (
                <div className="mb-1 px-2 py-0.5 bg-[#0d1119]/90 border border-[#d99b43]/70 text-[10px] font-display font-bold tracking-wider uppercase text-[#f7e1b5]">
                  {lbl.emoteLabel}
                </div>
              )}
              <div
                className="px-2.5 py-1 bg-[#0d1119]/82 border shadow-lg"
                style={{ borderColor: lbl.isLocal ? '#d99b43' : frameHex }}
              >
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-display font-bold text-[#f8fafc] whitespace-nowrap">
                  {lbl.clanTag && (
                    <span className="text-[#38bdf8]">[{lbl.clanTag}]</span>
                  )}
                  <span>{lbl.displayName}</span>
                  <span
                    className="font-mono-num text-[10px]"
                    style={{ color: elColor }}
                  >
                    Lv.{lbl.level}
                  </span>
                </div>
                <div className="text-[9px] uppercase tracking-widest text-[#cbd5e1]">
                  {titleLabel ? `${titleLabel} · ` : ''}
                  {lbl.rankTierLabel}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Top Navigation Header */}
      <div className="relative z-10 flex items-start justify-between p-3 sm:p-5 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            data-testid="hub-back-btn"
            className="px-3 py-2 bg-[#0d1119]/88 hover:bg-[#192233] border border-white/20 text-[#f3f0ea] text-xs font-display font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Home</span>
          </button>
          <div className="px-3 py-1.5 bg-[#0d1119]/82 border border-[#d99b43]/50">
            <div className="font-display text-xs sm:text-sm font-bold tracking-[0.18em] text-[#f7e1b5] uppercase">
              Elemental Hub
            </div>
            <div className="text-[10px] text-[#cbd5e1] flex items-center gap-2">
              <span>
                {connected
                  ? `${onlineState.hubPlayers.length} Connected (${remoteCount} others)`
                  : 'Offline Sanctuary View'}
              </span>
              <span className="opacity-60">· WASD Move · Drag Orbit</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="hub-inspect-btn"
            onClick={() => setInspectMode((v) => !v)}
            className={`px-3 py-2 border text-xs font-display font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
              inspectMode
                ? 'bg-[#d99b43] text-[#0b0d12] border-[#f7e1b5]'
                : 'bg-[#0d1119]/88 text-[#f3f0ea] border-white/20 hover:bg-[#192233]'
            }`}
          >
            <Eye size={14} />
            <span>{inspectMode ? 'Exit Inspect' : 'Inspect'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock: Emotes & Quick Access Terminals */}
      <div className="fixed inset-x-0 bottom-0 z-10 p-2.5 sm:p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 pointer-events-none">
        {/* Emote Bar */}
        <div className="pointer-events-auto bg-[#0d1119]/88 border border-white/15 p-1.5 flex flex-wrap lg:flex-nowrap items-center gap-1">
          <span className="px-1.5 text-[9px] font-display uppercase tracking-widest text-[#9aa4b4] whitespace-nowrap">
            Emotes
          </span>
          {HUB_EMOTES.slice(0, 5).map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => handleEmote(em.id)}
              className="px-2 py-1.5 bg-[#101824] hover:bg-[#1e293b] border border-white/15 text-[10px] font-display font-semibold text-[#f1f5f9] whitespace-nowrap cursor-pointer"
            >
              {em.label}
            </button>
          ))}
        </div>

        {/* Sanctuary Terminals */}
        <div className="pointer-events-auto bg-[#0d1119]/90 border border-[#d99b43]/35 p-1.5 flex flex-wrap lg:flex-nowrap items-center gap-1">
          <button
            type="button"
            onClick={onQuickPlay}
            className="px-2.5 py-1.5 bg-[#d99b43] hover:bg-[#e7ac58] text-[#0b0d12] text-[10px] font-display font-bold uppercase tracking-wider flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Swords size={12} />
            <span>Play</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ranked')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Shield size={12} className="text-[#38bdf8]" />
            <span>Ranked</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tournaments')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Trophy size={12} className="text-[#d99b43]" />
            <span>Tournaments</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('boss_mode')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Skull size={12} className="text-[#ef4444]" />
            <span>Boss Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('clans')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Users size={12} className="text-[#a78bfa]" />
            <span>Clans</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('season')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Calendar size={12} className="text-[#4ade80]" />
            <span>Season</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Sparkles size={12} className="text-[#fbbf24]" />
            <span>Collection</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <User size={12} className="text-[#cbd5e1]" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('leaderboards')}
            className="px-2 py-1.5 bg-[#101824] hover:bg-[#1f2937] border border-white/15 text-[#f1f5f9] text-[10px] font-display font-bold uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Award size={12} className="text-[#f7e1b5]" />
            <span>Ranks</span>
          </button>
        </div>
      </div>
    </div>
  );
}
