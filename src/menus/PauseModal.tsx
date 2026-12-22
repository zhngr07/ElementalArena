import { useI18n } from '../i18n/i18n';

interface PauseModalProps {
  isOnline?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  isOnline = false,
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}: PauseModalProps) {
  const { t } = useI18n();

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-[#070a10]/85 ea-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isOnline ? t.pause.onlineTitle : t.pause.title}
        className="w-full max-w-sm bg-[#0d1119] border border-[#d99b43]/40 p-6 sm:p-7 flex flex-col gap-3"
      >
        <h2 className="font-display text-2xl font-bold tracking-[0.14em] text-center text-[#f3f0ea] mb-1">
          {isOnline ? t.pause.onlineTitle : t.pause.title}
        </h2>

        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 font-display text-sm font-bold tracking-widest text-[#0b0d12] bg-[#d99b43] hover:bg-[#eab35e] cursor-pointer"
        >
          {t.pause.resume}
        </button>

        {!isOnline && (
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 text-sm font-semibold text-[#f3f0ea] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
          >
            {t.pause.restart}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-2.5 text-sm font-semibold text-[#f3f0ea] bg-[#161c28] hover:bg-[#1f2838] border border-white/15 cursor-pointer"
        >
          {t.pause.settings}
        </button>

        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-2.5 text-sm font-semibold text-[#cbd5e1] bg-[#0a0d14] hover:bg-[#1a1416] hover:text-[#fca5a5] border border-white/10 cursor-pointer mt-1"
        >
          {isOnline ? t.pause.leaveOnline : t.pause.returnMenu}
        </button>
      </div>
    </div>
  );
}
