import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Feather,
  FileText,
  Minimize2,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { ObsCorner, VisitorNPC } from '../game/types';
import { NpcAvatar } from './NpcAvatar';

interface GatePermitCardProps {
  npc: VisitorNPC | null;
  isLargeText?: boolean;
  isPortrait?: boolean;
  obsMode?: boolean;
  obsCorner?: ObsCorner;
  visible?: boolean;
  censorSpeech?: boolean;
}

// Royal Red Wax Seal SVG
const RedWaxSeal: React.FC<{ size?: number; className?: string }> = ({
  size = 46,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)] ${className}`}
    aria-hidden="true"
  >
    {/* Melted wax rim */}
    <path
      d="M32 3 C48 2 61 14 61 31 C61 47 48 61 32 61 C16 61 3 48 3 32 C3 16 16 4 32 3 Z"
      fill="#7f1d1d"
    />
    <circle cx="32" cy="32" r="26" fill="#991b1b" stroke="#b91c1c" strokeWidth="1.5" />
    <circle
      cx="32"
      cy="32"
      r="22"
      fill="none"
      stroke="#ef4444"
      strokeWidth="1"
      strokeDasharray="3 2"
      opacity="0.6"
    />
    {/* Embossed Crown & Laurel in relief */}
    <path
      d="M22 38 L23 26 L28 31 L32 22 L36 31 L41 26 L42 38 Z"
      fill="#fca5a5"
      opacity="0.85"
    />
    <rect x="22" y="39" width="20" height="3" rx="1" fill="#fecaca" opacity="0.9" />
  </svg>
);

// Medieval Status Stamp (DITIMBANG / DITERIMA / DITOLAK / DITAHAN)
const PermitStatusStamp: React.FC<{ decision?: VisitorNPC['decision'] }> = ({ decision }) => {
  if (decision === 'APPROVE') {
    return (
      <div
        className="rotate-[-6deg] select-none rounded border-2 border-dashed border-emerald-700 bg-emerald-100/90 px-2.5 py-1 text-center shadow-sm"
        aria-label="Status: Diterima Masuk"
      >
        <div
          className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-emerald-900"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          DITERIMA
        </div>
        <div className="text-[10px] font-semibold text-emerald-700 tracking-wider">
          TITAH KERAJAAN
        </div>
      </div>
    );
  }

  if (decision === 'REJECT') {
    return (
      <div
        className="rotate-[-6deg] select-none rounded border-2 border-dashed border-amber-800 bg-amber-100/90 px-2.5 py-1 text-center shadow-sm"
        aria-label="Status: Ditolak Keluar"
      >
        <div
          className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-amber-950"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          DITOLAK
        </div>
        <div className="text-[10px] font-semibold text-amber-800 tracking-wider">
          USIR DARI GERBANG
        </div>
      </div>
    );
  }

  if (decision === 'ARREST') {
    return (
      <div
        className="rotate-[-6deg] select-none rounded border-2 border-double border-red-800 bg-red-100/95 px-2.5 py-1 text-center shadow-sm"
        aria-label="Status: Ditahan ke Penjara"
      >
        <div
          className="text-xs sm:text-sm font-extrabold tracking-[0.16em] text-red-950"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          DITAHAN
        </div>
        <div className="text-[10px] font-semibold text-red-800 tracking-wider">
          MASUKKAN SEL
        </div>
      </div>
    );
  }

  return (
    <div
      className="rotate-[-3deg] select-none rounded border border-dashed border-[#8c6b2d] bg-[#ebd8b6]/80 px-2.5 py-1 text-center shadow-sm"
      aria-label="Status: Sedang Ditimbang"
    >
      <div
        className="text-xs sm:text-sm font-bold tracking-[0.16em] text-[#543b18]"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        DITIMBANG
      </div>
      <div className="text-[10px] font-medium text-[#7d5d2c] tracking-wider">
        MENUNGGU KEPUTUSAN
      </div>
    </div>
  );
};

export const GatePermitCardComponent: React.FC<GatePermitCardProps> = ({
  npc,
  isLargeText = false,
  isPortrait = false,
  obsMode = false,
  obsCorner = 'top-left',
  visible = true,
  censorSpeech = false,
}) => {
  const [commentExpanded, setCommentExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  if (!visible || !npc) return null;

  const suspicion = npc.suspicion ?? 15;
  const suspicionStatus =
    suspicion <= 30
      ? { label: 'Rendah (Aman)', color: 'text-emerald-800', barColor: 'bg-emerald-600', icon: ShieldCheck }
      : suspicion <= 65
        ? { label: 'Waspada (Mencurigakan)', color: 'text-amber-800', barColor: 'bg-amber-600', icon: AlertTriangle }
        : { label: 'Tinggi (Berbahaya)', color: 'text-red-900', barColor: 'bg-red-700', icon: ShieldAlert };

  const SuspicionIcon = suspicionStatus.icon;

  const fontSizeClasses = {
    title: isLargeText ? 'text-sm sm:text-base' : 'text-xs sm:text-sm',
    label: isLargeText ? 'text-xs' : 'text-[11px]',
    body: isLargeText ? 'text-sm sm:text-base' : 'text-xs sm:text-sm',
    small: isLargeText ? 'text-xs' : 'text-[11px]',
  };

  // Determine non-colliding desktop landscape placement
  // In OBS mode, avoid overlapping with OBS widgets placed in top-left
  const isObsTopLeft = obsMode && obsCorner === 'top-left';
  const desktopPositionClass = isObsTopLeft
    ? 'left-3.5 top-[230px]'
    : 'left-3.5 top-[70px]';

  return (
    <>
      {/* 1. Mobile & Portrait compact view (expandable strip above bottom dialogue) */}
      <div
        className={`pointer-events-auto ${
          isPortrait ? 'block' : 'block md:hidden'
        } absolute bottom-[190px] left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-[420px]`}
      >
        <button
          type="button"
          onClick={() => setMobileModalOpen((v) => !v)}
          aria-expanded={mobileModalOpen}
          aria-label="Buka warkat izin pengunjung"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#f7f0df] border-2 border-[#b3884d] text-[#24150b] shadow-xl hover:bg-[#faeed6] transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <NpcAvatar
              username={npc.username}
              avatarUrl={npc.avatarUrl}
              fallbackBg={npc.appearance.avatarFallbackBg}
              size={26}
            />
            <div className="text-left min-w-0">
              <div
                className="text-xs font-bold tracking-wide truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Warkat Izin: {npc.displayName}
              </div>
              <div className="text-[11px] text-[#634524] truncate">
                Peran: {npc.requestedRole || 'Membaca izin…'} · Curiga: {suspicion}%
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-[#8c6b2d]">
              {mobileModalOpen ? 'Tutup' : 'Lihat Warkat'}
            </span>
            {mobileModalOpen ? (
              <ChevronDown className="w-4 h-4 text-[#8c6b2d]" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#8c6b2d]" />
            )}
          </div>
        </button>
      </div>

      {/* Modal Parchment Card when expanded on Mobile/Portrait */}
      {mobileModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Warkat Izin Gerbang untuk ${npc.displayName}`}
          className="pointer-events-auto fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 animate-fade-slide-up"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-sm rounded-lg overflow-hidden shadow-2xl">
            <ParchmentCardBody
              npc={npc}
              fontSizeClasses={fontSizeClasses}
              suspicion={suspicion}
              suspicionStatus={suspicionStatus}
              SuspicionIcon={SuspicionIcon}
              commentExpanded={commentExpanded}
              setCommentExpanded={setCommentExpanded}
              onClose={() => setMobileModalOpen(false)}
              isMobileModal
              censorSpeech={censorSpeech}
            />
          </div>
        </div>
      )}

      {/* 2. Desktop Landscape View: Vertical Royal Parchment Scroll on Left */}
      {!isPortrait && (
        <aside
          aria-label={`Warkat Izin Gerbang: ${npc.displayName}`}
          className={`pointer-events-auto hidden md:block absolute ${desktopPositionClass} z-20 w-[295px] transition-all duration-200 select-none`}
        >
          {/* Minimized floating tab */}
      {isMinimized ? (
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          aria-label="Buka Warkat Izin Gerbang"
          className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#f7f0df] border-2 border-[#b3884d] text-[#24150b] shadow-2xl hover:bg-[#fbf4e5] transition-all"
        >
          <FileText className="w-4 h-4 text-[#8c6b2d]" />
          <span
            className="text-xs font-bold tracking-wider"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Warkat: {npc.displayName}
          </span>
          <Maximize2 className="w-3.5 h-3.5 text-[#8c6b2d] ml-1" />
        </button>
      ) : (
        <div className="relative flex flex-col">
          {/* Top Curled Parchment Spindle Bar */}
          <div className="relative h-3.5 w-full bg-gradient-to-r from-[#5a3a1a] via-[#c99e4b] to-[#5a3a1a] rounded-full shadow-md flex items-center justify-between px-2 z-10">
            <span className="w-2 h-2 rounded-full bg-[#faecd4] opacity-80" />
            <span className="w-2 h-2 rounded-full bg-[#faecd4] opacity-80" />
          </div>

          {/* Parchment Body Container */}
          <div className="relative -mt-1 -mb-1 max-h-[min(540px,calc(100vh-210px))] overflow-y-auto rounded-sm">
            <ParchmentCardBody
              npc={npc}
              fontSizeClasses={fontSizeClasses}
              suspicion={suspicion}
              suspicionStatus={suspicionStatus}
              SuspicionIcon={SuspicionIcon}
              commentExpanded={commentExpanded}
              setCommentExpanded={setCommentExpanded}
              onMinimize={() => setIsMinimized(true)}
              censorSpeech={censorSpeech}
            />
          </div>

          {/* Bottom Curled Parchment Spindle Bar */}
          <div className="relative h-3.5 w-full bg-gradient-to-r from-[#5a3a1a] via-[#c99e4b] to-[#5a3a1a] rounded-full shadow-md flex items-center justify-between px-2 z-10">
            <span className="w-2 h-2 rounded-full bg-[#faecd4] opacity-80" />
            <span className="w-2 h-2 rounded-full bg-[#faecd4] opacity-80" />
          </div>
        </div>
      )}
    </aside>
      )}
    </>
  );
};

// Reusable Parchment Card Content Body
interface ParchmentCardBodyProps {
  npc: VisitorNPC;
  fontSizeClasses: { title: string; label: string; body: string; small: string };
  suspicion: number;
  suspicionStatus: { label: string; color: string; barColor: string; icon: React.FC<{ className?: string }> };
  SuspicionIcon: React.FC<{ className?: string }>;
  commentExpanded: boolean;
  setCommentExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onMinimize?: () => void;
  onClose?: () => void;
  isMobileModal?: boolean;
  censorSpeech?: boolean;
}

const ParchmentCardBody: React.FC<ParchmentCardBodyProps> = ({
  npc,
  fontSizeClasses,
  suspicion,
  suspicionStatus,
  SuspicionIcon,
  commentExpanded,
  setCommentExpanded,
  onMinimize,
  onClose,
  isMobileModal = false,
  censorSpeech = false,
}) => {
  const displayedComment = censorSpeech ? npc.censoredComment : npc.comment;
  return (
    <div
      style={{
        background: 'linear-gradient(175deg, #fbf5e8 0%, #f4e8d0 50%, #eee0c2 100%)',
        boxShadow: 'inset 0 0 35px rgba(184, 137, 72, 0.22)',
      }}
      className="relative border-2 border-[#b89358] p-3.5 text-[#24150b] space-y-2.5 font-sans"
    >
      {/* Decorative hairline inner border */}
      <div className="pointer-events-none absolute inset-1.5 border border-[#c4a169]/55 rounded-xs" />

      {/* Red Wax Seal Badge in Top-Right Corner */}
      <div className="absolute top-2.5 right-2.5 z-10 rotate-[8deg]">
        <RedWaxSeal size={42} />
      </div>

      {/* Header Banner & Title */}
      <div className="pr-12 border-b border-[#b89358]/55 pb-1.5">
        <div className="flex items-center justify-between">
          <div
            className={`font-bold tracking-[0.14em] text-[#543b18] ${fontSizeClasses.title}`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            WARKAT IZIN GERBANG
          </div>

          {/* Action buttons (Minimize on desktop or Close on mobile modal) */}
          {onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Gulung Warkat Izin"
              title="Gulung Warkat"
              className="p-1 rounded text-[#7d5d2c] hover:bg-[#ebd8b6] hover:text-[#3d2711] transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Warkat Izin"
              className="px-2 py-0.5 rounded bg-[#ebd8b6] text-xs font-semibold text-[#543b18] hover:bg-[#dfc8a2]"
            >
              Tutup
            </button>
          )}
        </div>
        <div className="text-[10px] font-semibold text-[#8c6b2d] tracking-widest mt-0.5">
          POS PEMERIKSAAN KERAJAAN VALENTIA
        </div>
      </div>

      {/* Section 1: PEMOHON */}
      <div className="space-y-1">
        <div
          className={`font-bold tracking-wider text-[#604325] ${fontSizeClasses.label}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          PEMOHON
        </div>
        <div className="flex items-center gap-2.5">
          {/* Circular Gold Medallion Frame */}
          <div className="p-0.5 rounded-full bg-gradient-to-br from-[#f3c875] via-[#a27129] to-[#d8a44e] shadow-md shrink-0">
            <div className="rounded-full overflow-hidden border border-[#52391b]">
              <NpcAvatar
                username={npc.username}
                avatarUrl={npc.avatarUrl}
                fallbackBg={npc.appearance.avatarFallbackBg}
                size={34}
              />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className={`font-bold text-[#24150b] truncate ${fontSizeClasses.body}`}>
              {npc.displayName}
            </div>
            <div className="text-[11px] text-[#705232] truncate">
              {npc.scenarioLabel ? `Skenario: ${npc.scenarioLabel}` : 'Pengunjung Luar Tembok'}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: ALASAN KUNJUNGAN */}
      <div className="space-y-1">
        <div
          className={`font-bold tracking-wider text-[#604325] ${fontSizeClasses.label}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          ALASAN KUNJUNGAN
        </div>
        <div className="rounded-sm bg-[#ebd8b6]/65 border border-[#cca368]/60 p-2">
          <p
            className={`italic text-[#24150b] leading-relaxed ${fontSizeClasses.body} ${
              commentExpanded ? '' : 'line-clamp-3'
            }`}
          >
            “{displayedComment}”
          </p>
          {displayedComment.length > 75 && (
            <button
              type="button"
              onClick={() => setCommentExpanded((v) => !v)}
              className="mt-1 text-[11px] font-semibold text-[#7d5d2c] hover:text-[#3d2711] underline underline-offset-2 flex items-center gap-1"
            >
              <span>{commentExpanded ? 'Ringkas' : 'Selengkapnya'}</span>
              {commentExpanded ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Section 3: PERAN YANG DIAJUKAN */}
      <div className="space-y-1">
        <div
          className={`font-bold tracking-wider text-[#604325] ${fontSizeClasses.label}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          PERAN YANG DIAJUKAN
        </div>
        {npc.requestedRole ? (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#ebd8b6]/65 border border-[#cca368]/60">
            <FileText className="w-3.5 h-3.5 text-[#8c6b2d] shrink-0" />
            <span className={`font-semibold text-[#24150b] truncate ${fontSizeClasses.body}`}>
              {npc.requestedRole}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#ebd8b6]/45 border border-dashed border-[#cca368]/60 animate-ink-pulse">
            <Feather className="w-3.5 h-3.5 text-[#8c6b2d] shrink-0" />
            <span className="text-xs italic text-[#705232]">Sedang dibaca penjaga…</span>
          </div>
        )}
      </div>

      {/* Section 4: BUKTI DITEMUKAN */}
      <div className="space-y-1">
        <div
          className={`font-bold tracking-wider text-[#604325] ${fontSizeClasses.label}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          BUKTI DITEMUKAN ({npc.memory.discoveredEvidence.length})
        </div>
        {npc.memory.discoveredEvidence.length === 0 ? (
          <div className="text-xs italic text-[#705232] px-2 py-1 bg-[#ebd8b6]/35 rounded border border-[#cca368]/40">
            Belum ada bukti tercatat dalam interogasi.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {npc.memory.discoveredEvidence.map((ev) => {
              const isDanger =
                ev.validationStatus === 'contraband' || ev.validationStatus === 'forged';
              const isVerified = ev.validationStatus === 'verified';
              const chipClass = isDanger
                ? 'bg-red-100/90 text-red-950 border-red-500/70 font-semibold'
                : isVerified
                  ? 'bg-emerald-100/90 text-emerald-950 border-emerald-500/70 font-semibold'
                  : 'bg-[#ebd8b6] text-[#24150b] border-[#cca368]/70';

              return (
                <span
                  key={ev.id}
                  title={`${ev.name}: ${ev.description}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] leading-tight ${chipClass}`}
                >
                  <span className="truncate max-w-[140px]">{ev.name}</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 5: METER KECURIGAAN (0 - 100) */}
      <div className="space-y-1 pt-1 border-t border-[#b89358]/45">
        <div className="flex items-center justify-between text-xs">
          <div
            className={`font-bold tracking-wider text-[#604325] ${fontSizeClasses.label}`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            METER KECURIGAAN
          </div>
          <div className="flex items-center gap-1 font-mono font-bold tabular-nums text-xs text-[#24150b]">
            <SuspicionIcon className={`w-3.5 h-3.5 ${suspicionStatus.color}`} />
            <span>{suspicion}%</span>
          </div>
        </div>

        {/* Themed Horizontal Suspicion Meter Bar */}
        <div className="h-2.5 w-full rounded-full bg-[#dcc9a8] p-0.5 border border-[#ab8a55]/60 overflow-hidden shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 via-amber-500 to-rose-600 transition-[width] duration-300"
            style={{ width: `${Math.max(4, Math.min(100, suspicion))}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className={`font-semibold ${suspicionStatus.color}`}>
            {suspicionStatus.label}
          </span>
          <span className="text-[#8c6b2d] font-mono text-[10px]">0 - 100</span>
        </div>
      </div>

      {/* Section 6: CAP STATUS DI POJOK BAWAH */}
      <div className="pt-2 border-t border-[#b89358]/55 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] text-[#705232] font-semibold tracking-wider">
            STATUS PEMERIKSAAN
          </div>
          <div
            className="text-xs text-[#24150b] font-semibold truncate"
            aria-live="polite"
            aria-atomic="true"
          >
            {npc.decision
              ? `Diputuskan: ${npc.decision}`
              : 'Sedang diinterogasi penjaga'}
          </div>
          {npc.decisionReason && (
            <div className="text-[11px] text-[#4a3219] leading-snug mt-0.5 line-clamp-2 italic">
              “{npc.decisionReason}”
            </div>
          )}
        </div>

        {/* Synchronized Status Stamp */}
        <div className="shrink-0">
          <PermitStatusStamp decision={npc.decision} />
        </div>
      </div>
    </div>
  );
};

// Memoized GatePermitCard component with tailored prop equality check
// Prevents re-renders on continuous 30/60fps Three.js ticks & screen projections!
export const GatePermitCard = React.memo(
  GatePermitCardComponent,
  (prev, next) =>
    prev.visible === next.visible &&
    prev.isLargeText === next.isLargeText &&
    prev.isPortrait === next.isPortrait &&
    prev.obsMode === next.obsMode &&
    prev.obsCorner === next.obsCorner &&
    prev.censorSpeech === next.censorSpeech &&
    prev.npc?.id === next.npc?.id &&
    prev.npc?.status === next.npc?.status &&
    prev.npc?.decision === next.npc?.decision &&
    prev.npc?.decisionReason === next.npc?.decisionReason &&
    prev.npc?.suspicion === next.npc?.suspicion &&
    prev.npc?.requestedRole === next.npc?.requestedRole &&
    prev.npc?.comment === next.npc?.comment &&
    prev.npc?.censoredComment === next.npc?.censoredComment &&
    prev.npc?.memory.discoveredEvidence.length ===
      next.npc?.memory.discoveredEvidence.length,
);
