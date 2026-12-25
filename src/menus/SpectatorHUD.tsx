import { useState } from 'react';
import { Camera, Eye, LogOut } from 'lucide-react';
import type { MatchHUDState } from '../core/types';

interface SpectatorHUDProps {
  hud: MatchHUDState | null;
  onCameraMode: (mode: 'overview' | 'player1' | 'player2') => void;
  onLeave: () => void;
}

export function SpectatorHUD({ hud, onCameraMode, onLeave }: SpectatorHUDProps) {
  const [camMode, setCamMode] = useState<'overview' | 'player1' | 'player2'>('overview');

  const selectCam = (mode: 'overview' | 'player1' | 'player2') => {
    setCamMode(mode);
    onCameraMode(mode);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 p-3 sm:p-5 flex justify-center pointer-events-none"
      data-testid="spectator-controls"
    >
      <div className="pointer-events-auto bg-[#0d1119]/92 border border-[#38bdf8]/55 px-4 py-2.5 flex flex-wrap items-center gap-3 shadow-2xl">
        <div className="flex items-center gap-2 text-xs text-[#e0f2fe] pr-2 border-r border-white/15">
          <Eye size={14} className="text-[#38bdf8]" />
          <span className="font-display font-bold uppercase tracking-wider">
            {hud ? `${hud.player.name} vs ${hud.opponent.name}` : 'Spectator View'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Camera size={13} className="text-[#9aa4b4]" />
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'player1', label: hud?.player.name ?? 'Player 1' },
              { id: 'player2', label: hud?.opponent.name ?? 'Player 2' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectCam(item.id)}
              className={`px-2.5 py-1 text-[11px] font-display font-bold uppercase border cursor-pointer ${
                camMode === item.id
                  ? 'bg-[#38bdf8] text-[#0b0d12] border-[#7dd3fc]'
                  : 'bg-[#101824] text-[#cbd5e1] border-white/15 hover:bg-[#1f2937]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onLeave}
          data-testid="spectate-leave-btn"
          className="px-3 py-1 bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#f87171]/60 text-[#fecaca] text-[11px] font-display font-bold uppercase flex items-center gap-1 cursor-pointer"
        >
          <LogOut size={12} />
          <span>Leave</span>
        </button>
      </div>
    </div>
  );
}
