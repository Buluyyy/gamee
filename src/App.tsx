import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Check,
  XCircle,
  ShieldAlert,
  Lock,
  Radio,
  Settings,
  BarChart3,
  ListChecks,
  Volume2,
  VolumeX,
  Play,
  HelpCircle,
  MoreHorizontal,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import { GatekeeperEngine } from './game/GatekeeperEngine';
import {
  CameraPreset,
  DemoScenario,
  EngineSnapshot,
  EvidenceItem,
  GameSettings,
  ScreenProjection,
} from './game/types';
import { DEFAULT_STATS, loadSettings, saveSettings } from './game/storage';
import { NpcAvatar } from './components/NpcAvatar';
import { VerdictStamp } from './components/VerdictStamp';
import { Drawers, DrawerTab } from './components/Drawers';
import { LoadingOverlay } from './components/LoadingOverlay';
import { OnboardingModal } from './components/OnboardingModal';
import { ShortcutHelpModal } from './components/ShortcutHelpModal';
import { ObsOverlay } from './components/ObsOverlay';
import { LeaderboardWidget } from './components/LeaderboardWidget';
import { GatePermitCard } from './components/GatePermitCard';
import { SessionRecapModal } from './components/SessionRecapModal';

const INITIAL_SNAPSHOT: EngineSnapshot = {
  activeNpc: null,
  queue: [],
  prisoners: [],
  prisonCapacity: 4,
  stats: DEFAULT_STATS,
  leaderboard: [],
  reputation: { security: 75, trust: 75 },
  activeEvent: null,
  canInspectMore: false,
  sessionRecap: {
    startedAt: Date.now(),
    funniestVisitor: null,
    sneakiestCriminal: null,
    wrongApprovals: 0,
    wrongRejects: 0,
    totalAiDecisions: 0,
    fallbackDecisions: 0,
    vetoDecisions: 0,
    manipulationAttempts: 0,
    mostControversialDecision: null,
  },
  decisionHistory: [],
  currentSpeaker: null,
  currentLine: 'Gerbang siap dijaga nih! Pilih skenario atau kirim komentar buat mulai.',
  currentSubLine: '',
  interrogationPhase: 'Inisialisasi',
  awaitingDecision: false,
  autoDecisionRemainingMs: null,
  autoDecisionTotalMs: null,
  vetoCountdownRemainingMs: null,
  vetoCountdownTotalMs: null,
  pendingAiVerdict: null,
  guardMood: 'suspicious',
  verdictBanner: null,
  decisionToast: null,
  liveState: 'demo',
  reconnectAttempt: 0,
  liveError: null,
  aiStatus: 'siap',
  aiStatusDetail: 'AI Siap',
  lowFpsWarning: null,
  activeNotice: null,
  obsEventToast: null,
};

const RELEVANCE_STYLE: Record<
  EvidenceItem['relevance'],
  { chip: string; badge: string; label: string }
> = {
  critical: {
    chip: 'bg-red-950/75 border-red-500/55 text-red-100 hover:border-red-400',
    badge: 'text-red-300',
    label: 'Kritis',
  },
  high: {
    chip: 'bg-amber-950/75 border-amber-500/55 text-amber-100 hover:border-amber-400',
    badge: 'text-amber-300',
    label: 'Tinggi',
  },
  medium: {
    chip: 'bg-[#2a2216]/85 border-[#e5a93c]/50 text-[#f4e5c8] hover:border-[#e5a93c]',
    badge: 'text-[#e5a93c]',
    label: 'Sedang',
  },
  low: {
    chip: 'bg-[#1f1b26]/85 border-white/20 text-[#d4cbbd] hover:border-white/40',
    badge: 'text-[#b5aa9d]',
    label: 'Rendah',
  },
};

const VALIDATION_LABEL: Record<EvidenceItem['validationStatus'], string> = {
  verified: 'Terverifikasi',
  forged: 'Palsu',
  contraband: 'Terlarang',
  benign: 'Aman',
  unverified: 'Belum Diverifikasi',
};

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GatekeeperEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(INITIAL_SNAPSHOT);
  const [projection, setProjection] = useState<ScreenProjection | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>(null);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [activeCam, setActiveCam] = useState<CameraPreset>('gate');
  const [autoSimRunning, setAutoSimRunning] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);

  // Loading & WebGL state
  const [engineBootKey, setEngineBootKey] = useState(0);
  const [engineReady, setEngineReady] = useState(false);
  const [initProgress, setInitProgress] = useState(8);
  const [initStage, setInitStage] = useState('Memulai mesin 3D...');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Modals, dropdowns & interactive dialogue helpers
  const [onboardingOpen, setOnboardingOpen] = useState(() => !loadSettings().onboardingDismissed);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);

  // Skippable typewriter effect state
  const [typedCount, setTypedCount] = useState(0);
  const currentLineRef = useRef(snapshot.currentLine);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    setEngineReady(false);
    setWebglError(null);
    setInitProgress(10);
    setInitStage('Menyiapkan panggung kerajaan 3D...');

    let engine: GatekeeperEngine | null = null;
    try {
      engine = new GatekeeperEngine(mount, {
        onSnapshot: (snap) => setSnapshot(snap),
        onProjection: (proj) => setProjection(proj),
        onContextLost: (lost) => setContextLost(lost),
        onInitProgress: (pct, stage) => {
          setInitProgress(pct);
          setInitStage(stage);
          if (pct >= 100) {
            setEngineReady(true);
          }
        },
        onInitError: (message) => {
          setWebglError(message);
        },
      });
      engineRef.current = engine;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Browser gagal menginisialisasi tampilan 3D WebGL.';
      setWebglError(msg);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, [engineBootKey]);

  // Trigger Three.js resize cleanly when toggling Portrait 9:16 preview
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      engineRef.current?.resize();
    });
    return () => cancelAnimationFrame(raf);
  }, [settings.portraitMode]);

  // Reset selected evidence whenever active NPC changes
  useEffect(() => {
    setSelectedEvidenceId(null);
  }, [snapshot.activeNpc?.id]);

  // Skippable typewriter effect
  useEffect(() => {
    const fullLine = snapshot.currentLine || '';
    currentLineRef.current = fullLine;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || fullLine.length <= 2) {
      setTypedCount(fullLine.length);
      return;
    }

    setTypedCount(0);
    const timer = window.setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= fullLine.length) {
          window.clearInterval(timer);
          return prev;
        }
        return Math.min(fullLine.length, prev + 2);
      });
    }, 24);

    return () => window.clearInterval(timer);
  }, [snapshot.currentLine]);

  const skipTypewriter = () => {
    setTypedCount(currentLineRef.current.length);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setShortcutHelpOpen((prev) => !prev);
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setDrawerTab(null);
        setShortcutHelpOpen(false);
        setMoreMenuOpen(false);
        if (onboardingOpen) {
          setOnboardingOpen(false);
        }
      } else if (e.key === ' ') {
        if (typedCount < currentLineRef.current.length) {
          e.preventDefault();
          skipTypewriter();
        }
      } else if (e.key === '1') {
        if (settings.decisionMode === 'ai_full') return;
        if (snapshot.pendingAiVerdict) {
          void engineRef.current?.vetoOverrideDecision('APPROVE');
        } else {
          void engineRef.current?.decide('APPROVE');
        }
      } else if (e.key === '2') {
        if (settings.decisionMode === 'ai_full') return;
        if (snapshot.pendingAiVerdict) {
          void engineRef.current?.vetoOverrideDecision('REJECT');
        } else {
          void engineRef.current?.decide('REJECT');
        }
      } else if (e.key === '3') {
        if (settings.decisionMode === 'ai_full') return;
        if (snapshot.pendingAiVerdict) {
          void engineRef.current?.vetoOverrideDecision('ARREST');
        } else {
          void engineRef.current?.decide('ARREST');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboardingOpen, typedCount, settings.decisionMode, snapshot.pendingAiVerdict]);

  const updateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleCloseOnboarding = (dontShowAgain: boolean) => {
    setOnboardingOpen(false);
    if (dontShowAgain !== settings.onboardingDismissed) {
      updateSettings({ ...settings, onboardingDismissed: dontShowAgain });
    }
  };

  const handleRetryLowQuality = () => {
    updateSettings({ ...settings, graphicsQuality: 'low' });
    setEngineBootKey((k) => k + 1);
  };

  const handleCamera = (preset: CameraPreset) => {
    setActiveCam(preset);
    engineRef.current?.setCameraPreset(preset);
  };

  const handleTriggerScenario = (scenario: DemoScenario) => {
    engineRef.current?.enqueueDemoScenario(scenario, false);
  };

  const handleManualComment = (username: string, comment: string) => {
    engineRef.current?.handleIncomingComment({
      username,
      comment,
      source: 'manual',
    });
  };

  const handleToggleAutoSim = () => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.isAutoSimulatorRunning()) {
      eng.stopAutoSimulator();
      setAutoSimRunning(false);
    } else {
      eng.startAutoSimulator();
      setAutoSimRunning(true);
    }
  };

  const speakerLabel =
    snapshot.currentSpeaker === 'GUARD'
      ? 'Penjaga'
      : snapshot.currentSpeaker === 'NPC'
        ? snapshot.activeNpc?.displayName ?? 'Orang Asing'
        : 'Gerbang Kerajaan';

  const isGuardAngry =
    snapshot.guardMood === 'furious' || snapshot.guardMood === 'annoyed';

  const moodTag =
    snapshot.guardMood === 'furious'
      ? 'Geram'
      : snapshot.guardMood === 'annoyed'
        ? 'Kesal'
        : snapshot.guardMood === 'friendly'
          ? 'Santai'
          : 'Waspada';

  const dialogueBorderClass = isGuardAngry
    ? 'border-red-500/60'
    : 'border-[#e5a93c]/30';

  const discoveredEvidence = snapshot.activeNpc?.memory.discoveredEvidence ?? [];
  const selectedEvidence =
    discoveredEvidence.find((ev) => ev.id === selectedEvidenceId) ?? null;

  const isTyping = typedCount < snapshot.currentLine.length;
  const visibleDialogueLine = snapshot.currentLine.slice(0, typedCount);

  const secondarySize = settings.largeTextMode ? 'text-xs sm:text-sm' : 'text-xs';
  const bodySize = settings.largeTextMode
    ? 'text-base sm:text-lg leading-snug'
    : 'text-sm sm:text-base leading-snug';

  const vetoPct =
    snapshot.vetoCountdownRemainingMs !== null &&
    snapshot.vetoCountdownTotalMs &&
    snapshot.vetoCountdownTotalMs > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (snapshot.vetoCountdownRemainingMs / snapshot.vetoCountdownTotalMs) * 100,
          ),
        )
      : null;

  const stageWrapperClass = settings.portraitMode
    ? 'relative aspect-[9/16] h-[min(96vh,900px)] max-w-full rounded-xl border border-[#e5a93c]/40 shadow-2xl overflow-hidden bg-[#0e0c12]'
    : 'relative w-full h-full overflow-hidden bg-[#0e0c12]';

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#09070c] flex items-center justify-center"
      onClick={() => engineRef.current?.unlockAudio()}
    >
      <div className={stageWrapperClass}>
        {/* Dedicated Isolated 3D WebGL Canvas Mount */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Floating Screen-Space TikTok Username & Avatar over active 3D NPC */}
        {projection && projection.visible && (
          <div
            style={{
              transform: `translate(${Math.round(projection.x)}px, ${Math.round(projection.y)}px) translate(-50%, -100%)`,
            }}
            className="pointer-events-none absolute left-0 top-0 z-10 flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-[#e5a93c]/55 shadow-lg"
          >
            <NpcAvatar
              username={projection.username}
              avatarUrl={projection.avatarUrl}
              fallbackBg={projection.avatarFallbackBg}
              size={28}
            />
            <div className="leading-tight">
              <div className="text-xs font-semibold text-[#f4ece0] whitespace-nowrap">
                {projection.username}
              </div>
              {projection.statusText && (
                <div className="text-xs text-[#e5a93c] whitespace-nowrap">
                  {projection.statusText}
                </div>
              )}
            </div>
          </div>
        )}

        {/* OBS Spectator Corner Overlay */}
        <ObsOverlay
          snapshot={snapshot}
          settings={settings}
          liveEventToast={snapshot.obsEventToast || snapshot.activeNotice}
        />

        {/* Auto-Rotating Viewer Leaderboard */}
        <LeaderboardWidget
          entries={snapshot.leaderboard}
          visible={settings.showLeaderboard && !settings.obsMode}
        />

        {/* Warkat Izin Gerbang (Gate Permit Parchment Card) */}
        <GatePermitCard
          npc={snapshot.activeNpc}
          isLargeText={settings.largeTextMode}
          isPortrait={settings.portraitMode}
          obsMode={settings.obsMode}
          obsCorner={settings.obsCorner}
          visible={settings.showPermitCard}
          censorSpeech={settings.censorSpeech}
        />

        {/* Dramatic Verdict Stamp Overlay */}
        <VerdictStamp banner={snapshot.verdictBanner} />

        {/* Top Overlay Header */}
        <header className="pointer-events-none absolute top-0 left-0 right-0 z-20 flex items-start justify-between gap-2 px-3 py-2.5">
          <div className="pointer-events-auto bg-[#121016]/88 border border-[#e5a93c]/25 rounded-md px-3 py-1.5 shadow-lg min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div
                className="text-sm sm:text-base font-bold tracking-[0.08em] text-[#e5a93c] whitespace-nowrap leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                The Gatekeeper
              </div>
              {snapshot.activeEvent && (
                <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-[10px] text-amber-200 font-medium whitespace-nowrap">
                  Event: {snapshot.activeEvent.title}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#c9bfb2] font-mono tabular-nums flex-wrap">
              <span>Antrean {snapshot.queue.length}</span>
              <span aria-hidden="true">·</span>
              <span>Masuk {snapshot.stats.totalApproved}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">Ditolak {snapshot.stats.totalRejected}</span>
              <span aria-hidden="true">·</span>
              <span>Sel {snapshot.prisoners.length}/{snapshot.prisonCapacity}</span>
            </div>
            {/* Kingdom Reputation Slim Meters */}
            <div className="flex items-center gap-3 pt-0.5 text-[10px] font-mono">
              <div className="flex items-center gap-1 min-w-[90px]">
                <span className="text-[#a89e92]">Keamanan:</span>
                <span className="font-bold text-emerald-400">
                  {snapshot.reputation.security}%
                </span>
              </div>
              <div className="flex items-center gap-1 min-w-[90px]">
                <span className="text-[#a89e92]">Kepercayaan:</span>
                <span className="font-bold text-[#e5a93c]">
                  {snapshot.reputation.trust}%
                </span>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto relative flex items-center gap-1.5 shrink-0">
            {!settings.obsMode && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setDrawerTab('demo');
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-[#e5a93c]/40 text-[#e5a93c] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Demo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setDrawerTab('queue');
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  Antrean
                </button>

                {/* Desktop expanded toolbar */}
                {!settings.portraitMode && (
                  <div className="hidden md:flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDrawerTab('prison')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Penjara
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab('tiktok')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      {snapshot.liveState === 'connected' ? 'LIVE' : 'TikTok'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab('stats')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Statistik
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab('history')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <History className="w-3.5 h-3.5" />
                      Riwayat
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab('settings')}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Pengaturan
                    </button>
                  </div>
                )}

                {/* Compact dropdown trigger for mobile or Portrait 9:16 */}
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  aria-expanded={moreMenuOpen}
                  aria-label="Menu lainnya"
                  className={`${
                    settings.portraitMode ? 'flex' : 'flex md:hidden'
                  } min-h-[38px] min-w-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium items-center gap-1 transition-colors`}
                >
                  <MoreHorizontal className="w-4 h-4" />
                  <span className="hidden sm:inline">Menu</span>
                </button>
              </>
            )}

            {settings.obsMode && (
              <button
                type="button"
                onClick={() => setDrawerTab('settings')}
                className="min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#121016]/90 border border-white/15 text-[#f4ece0] hover:bg-[#1f1a24] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
                OBS
              </button>
            )}

            <button
              type="button"
              onClick={() => setShortcutHelpOpen(true)}
              aria-label="Bantuan pintasan keyboard"
              title="Pintasan & Panduan (?)"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md bg-[#121016]/90 border border-white/15 text-[#e5a93c] hover:bg-[#1f1a24] transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* More Dropdown Popover */}
            {moreMenuOpen && !settings.obsMode && (
              <div
                role="menu"
                className="absolute right-0 top-[44px] w-48 rounded-md bg-[#141118]/98 border border-[#e5a93c]/35 shadow-2xl p-1.5 space-y-1 z-30"
              >
                {(
                  [
                    { tab: 'prison', label: 'Penjara Kerajaan', icon: Lock },
                    {
                      tab: 'tiktok',
                      label:
                        snapshot.liveState === 'connected'
                          ? 'TikTok (LIVE)'
                          : 'Integrasi TikTok',
                      icon: Radio,
                    },
                    { tab: 'stats', label: 'Statistik Siaran', icon: BarChart3 },
                    { tab: 'history', label: 'Riwayat Keputusan', icon: History },
                    { tab: 'settings', label: 'Pengaturan', icon: Settings },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setDrawerTab(item.tab);
                      }}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded text-left text-xs text-[#f4ece0] hover:bg-[#241e2c] flex items-center gap-2 transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#e5a93c]" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        {/* Post-Decision Summary Toast */}
        {snapshot.decisionToast && !settings.obsMode && (
          <div
            key={snapshot.decisionToast.key}
            className="pointer-events-none absolute left-3 top-[74px] z-20 max-w-[min(300px,86%)] rounded-md bg-[#141118]/94 border border-[#e5a93c]/40 px-3 py-2 shadow-xl animate-fade-slide-up"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#e5a93c]">
              <span>
                {snapshot.decisionToast.username}{' '}
                {snapshot.decisionToast.decision === 'APPROVE'
                  ? 'diizinkan masuk'
                  : snapshot.decisionToast.decision === 'REJECT'
                    ? 'ditolak keluar'
                    : 'dijebloskan ke penjara'}
              </span>
            </div>
            {snapshot.decisionToast.reason && (
              <div className="text-xs text-[#d4cbbd] mt-0.5 line-clamp-2">
                {snapshot.decisionToast.reason}
              </div>
            )}
          </div>
        )}

        {/* Brief Transient Notice */}
        {snapshot.activeNotice && !settings.obsMode && (
          <div className="pointer-events-none absolute left-1/2 top-[68px] -translate-x-1/2 z-20 px-3.5 py-1.5 rounded bg-[#141118]/92 border border-[#e5a93c]/35 text-xs text-[#f4ece0] shadow-lg animate-fade-slide-up max-w-[90%] truncate">
            {snapshot.activeNotice}
          </div>
        )}

        {/* Low FPS Suggestion Banner */}
        {snapshot.lowFpsWarning && (
          <div className="pointer-events-auto absolute left-1/2 top-[104px] -translate-x-1/2 z-20 flex items-center gap-2.5 flex-wrap justify-center px-3.5 py-2 rounded-md bg-[#1a1420]/95 border border-amber-500/45 text-xs text-[#f4ece0] shadow-xl max-w-[92%]">
            <span>
              FPS rendah terdeteksi. Turunkan kualitas grafis ke{' '}
              <strong className="text-[#e5a93c]">
                {snapshot.lowFpsWarning === 'medium' ? 'Sedang' : 'Rendah'}
              </strong>
              ?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (snapshot.lowFpsWarning) {
                    updateSettings({
                      ...settings,
                      graphicsQuality: snapshot.lowFpsWarning,
                    });
                  }
                }}
                className="min-h-[34px] px-2.5 py-1 rounded bg-[#e5a93c] text-[#141118] font-semibold hover:bg-[#f0bd5e] transition-colors"
              >
                Turunkan
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.dismissLowFpsWarning()}
                className="min-h-[34px] px-2 py-1 rounded bg-white/10 text-[#c9bfb2] hover:text-white transition-colors"
              >
                Abaikan
              </button>
            </div>
          </div>
        )}

        {/* Bottom Dialogue + Decision Card + Collapsible Control Dock */}
        <div
          className={`absolute bottom-2 left-1/2 -translate-x-1/2 z-20 ${
            settings.portraitMode ? 'w-[94%]' : 'w-[min(700px,94vw)]'
          } flex flex-col items-center gap-1.5 pointer-events-none`}
        >
          <div
            className={`pointer-events-auto w-full rounded-md bg-[#121016]/92 border ${dialogueBorderClass} px-3.5 py-2.5 shadow-2xl transition-colors`}
          >
            {/* AI + Veto Streamer 5s countdown bar */}
            {vetoPct !== null && snapshot.pendingAiVerdict && (
              <div className="mb-2.5 p-2.5 rounded-md bg-[#1b1623] border border-[#e5a93c]/50 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs text-[#f4ece0] flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-[#e5a93c]">
                      Usulan AI Guard:
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                        snapshot.pendingAiVerdict.decision === 'APPROVE'
                          ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-500/40'
                          : snapshot.pendingAiVerdict.decision === 'REJECT'
                            ? 'bg-amber-900/70 text-amber-200 border border-amber-500/40'
                            : 'bg-red-900/70 text-red-200 border border-red-500/40'
                      }`}
                    >
                      {snapshot.pendingAiVerdict.decision}
                    </span>
                    <span className="text-[11px] text-[#c9bfb2] font-mono">
                      ({Math.round(snapshot.pendingAiVerdict.confidence * 100)}%) ·{' '}
                      {Math.ceil((snapshot.vetoCountdownRemainingMs ?? 0) / 1000)} dtk
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cancelVetoToManual()}
                    className="min-h-[34px] px-3 py-1 rounded bg-[#e5a93c] hover:bg-[#f0bd5e] text-[#141118] text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Batalkan &amp; Ubah
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#241e2c] overflow-hidden">
                  <div
                    className="h-full bg-[#e5a93c] transition-[width] duration-100"
                    style={{ width: `${vetoPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Header Metadata + Decision Action Strip */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 mb-2 border-b border-white/10">
              <div
                className={`flex items-center gap-1.5 ${secondarySize} text-[#e5a93c] flex-wrap min-w-0`}
              >
                <span className="font-semibold truncate max-w-[160px]">
                  {speakerLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#c9bfb2] truncate">
                  {snapshot.interrogationPhase}
                </span>
                {snapshot.currentSpeaker === 'GUARD' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        isGuardAngry ? 'text-red-400 font-semibold' : 'text-[#d4cbbd]'
                      }
                    >
                      {moodTag}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {snapshot.activeNpc &&
                  snapshot.canInspectMore &&
                  (snapshot.awaitingDecision || snapshot.pendingAiVerdict) && (
                    <button
                      type="button"
                      aria-label="Geledah tas pengunjung"
                      onClick={() => void engineRef.current?.inspectBaggage()}
                      className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded bg-[#231d2c] hover:bg-[#2f263b] border border-[#e5a93c]/45 text-[#f4d799] text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Search className="w-3.5 h-3.5 shrink-0" />
                      <span>Geledah Tas</span>
                    </button>
                  )}

                {settings.decisionMode === 'ai_full' ? (
                  <div className="px-2.5 py-1 rounded bg-[#1d1924] border border-[#e5a93c]/30 text-[11px] font-medium text-[#e5a93c] shrink-0 whitespace-nowrap">
                    Mode AI Penuh · Penjaga Memutuskan
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label="Approve pengunjung (Pintasan 1)"
                      disabled={
                        (!snapshot.awaitingDecision && !snapshot.pendingAiVerdict) ||
                        !snapshot.activeNpc
                      }
                      onClick={() => {
                        if (snapshot.pendingAiVerdict) {
                          void engineRef.current?.vetoOverrideDecision('APPROVE');
                        } else {
                          void engineRef.current?.decide('APPROVE');
                        }
                      }}
                      className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Approve</span>
                      <span className="hidden sm:inline opacity-80">(1)</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Reject pengunjung (Pintasan 2)"
                      disabled={
                        (!snapshot.awaitingDecision && !snapshot.pendingAiVerdict) ||
                        !snapshot.activeNpc
                      }
                      onClick={() => {
                        if (snapshot.pendingAiVerdict) {
                          void engineRef.current?.vetoOverrideDecision('REJECT');
                        } else {
                          void engineRef.current?.decide('REJECT');
                        }
                      }}
                      className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Reject</span>
                      <span className="hidden sm:inline opacity-80">(2)</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Penjarakan pengunjung (Pintasan 3)"
                      disabled={
                        (!snapshot.awaitingDecision && !snapshot.pendingAiVerdict) ||
                        !snapshot.activeNpc
                      }
                      onClick={() => {
                        if (snapshot.pendingAiVerdict) {
                          void engineRef.current?.vetoOverrideDecision('ARREST');
                        } else {
                          void engineRef.current?.decide('ARREST');
                        }
                      }}
                      className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded bg-red-600 hover:bg-red-500 disabled:opacity-35 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Penjara</span>
                      <span className="hidden sm:inline opacity-80">(3)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Dialogue Body (click to skip typewriter) */}
            <div
              onClick={skipTypewriter}
              role={isTyping ? 'button' : undefined}
              tabIndex={isTyping ? 0 : undefined}
              onKeyDown={(e) => {
                if (isTyping && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  skipTypewriter();
                }
              }}
              title={isTyping ? 'Klik atau tekan Spasi untuk tampilkan seluruh teks' : undefined}
              className={`flex items-start gap-2.5 ${isTyping ? 'cursor-pointer' : ''}`}
            >
              {snapshot.activeNpc ? (
                <NpcAvatar
                  username={snapshot.activeNpc.username}
                  avatarUrl={snapshot.activeNpc.avatarUrl}
                  fallbackBg={snapshot.activeNpc.appearance.avatarFallbackBg}
                  size={34}
                />
              ) : (
                <div className="w-[34px] h-[34px] rounded-full bg-[#2a2330] border border-[#e5a93c]/40 flex items-center justify-center text-[#e5a93c] text-xs font-semibold shrink-0">
                  AI
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className={`${bodySize} text-[#f4ece0]`}>
                  {visibleDialogueLine}
                  {isTyping && (
                    <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#e5a93c]/80" />
                  )}
                </div>
                {snapshot.currentSubLine && (
                  <div
                    className={`${secondarySize} mt-1 ${
                      isGuardAngry ? 'text-red-300' : 'text-[#d4b47c]'
                    }`}
                  >
                    {snapshot.currentSubLine}
                  </div>
                )}
              </div>
            </div>

            {/* Expandable Evidence Chips */}
            {discoveredEvidence.length > 0 && (
              <div className="mt-2.5 pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs text-[#b5aa9d] mr-1">Bukti:</span>
                  {discoveredEvidence.map((ev) => {
                    const style = RELEVANCE_STYLE[ev.relevance];
                    const isOpen = selectedEvidenceId === ev.id;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() =>
                          setSelectedEvidenceId((prev) => (prev === ev.id ? null : ev.id))
                        }
                        className={`min-h-[32px] px-2.5 py-1 rounded border text-xs flex items-center gap-1.5 transition-colors ${
                          style.chip
                        } ${isOpen ? 'ring-1 ring-[#e5a93c]' : ''}`}
                      >
                        <span className="font-medium truncate max-w-[180px]">
                          {ev.name}
                        </span>
                        <span className={`text-[11px] font-mono ${style.badge}`}>
                          · {style.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedEvidence && (
                  <div className="p-2.5 rounded bg-[#1a1621] border border-[#e5a93c]/30 text-xs space-y-1 animate-fade-slide-up">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#f4ece0]">
                        {selectedEvidence.name}
                      </span>
                      <span className="font-mono text-[#e5a93c]">
                        Status: {VALIDATION_LABEL[selectedEvidence.validationStatus]}
                      </span>
                    </div>
                    <p className="text-[#d4cbbd] leading-relaxed">
                      {selectedEvidence.description}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Collapse / Expand Control Dock */}
          {!settings.obsMode && (
            <div className="pointer-events-auto flex flex-col items-center w-full gap-1">
              <button
                type="button"
                onClick={() => setDockCollapsed((v) => !v)}
                className="min-h-[30px] px-3 py-1 rounded bg-[#121016]/90 border border-white/15 text-xs text-[#c9bfb2] hover:text-[#e5a93c] flex items-center gap-1 transition-colors"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    Kontrol (H)
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    Tutup Kontrol (H)
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="w-full rounded-md bg-[#121016]/92 border border-white/15 px-2.5 py-2 flex items-center justify-between gap-2 flex-wrap shadow-xl">
                  <div className="flex items-center gap-1 flex-wrap">
                    <Camera className="w-3.5 h-3.5 text-[#a89e92] mr-0.5 shrink-0" />
                    {(
                      [
                        { id: 'gate', label: 'Gerbang' },
                        { id: 'guard', label: 'Penjaga' },
                        { id: 'prison', label: 'Penjara' },
                        { id: 'overview', label: 'Udara' },
                      ] as { id: CameraPreset; label: string }[]
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => handleCamera(cam.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded text-xs whitespace-nowrap transition-colors ${
                          activeCam === cam.id
                            ? 'bg-[#e5a93c] text-[#141118] font-semibold'
                            : 'text-[#d4cbbd] hover:bg-white/10'
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleAutoSim}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs border whitespace-nowrap transition-colors ${
                        autoSimRunning
                          ? 'bg-emerald-900/50 border-emerald-500/50 text-emerald-200'
                          : 'bg-[#1f1a26] border-white/15 text-[#d4cbbd] hover:border-[#e5a93c]/50'
                      }`}
                    >
                      {autoSimRunning ? 'Live Sim: Aktif' : 'Mulai Simulasi'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSettings({
                          ...settings,
                          audioEnabled: !settings.audioEnabled,
                        })
                      }
                      aria-label={settings.audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded bg-[#1f1a26] border border-white/15 text-[#d4cbbd] hover:text-[#e5a93c] transition-colors"
                      title={settings.audioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
                    >
                      {settings.audioEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals & Drawers */}
      <LoadingOverlay
        ready={engineReady}
        progress={initProgress}
        stage={initStage}
        webglError={webglError}
        contextLost={contextLost}
        onRetryLowQuality={handleRetryLowQuality}
      />

      <OnboardingModal open={onboardingOpen} onClose={handleCloseOnboarding} />

      <ShortcutHelpModal
        open={shortcutHelpOpen}
        onClose={() => setShortcutHelpOpen(false)}
        onOpenOnboarding={() => setOnboardingOpen(true)}
      />

      <SessionRecapModal
        open={recapOpen}
        onClose={() => setRecapOpen(false)}
        snapshot={snapshot}
      />

      <Drawers
        activeTab={drawerTab}
        onClose={() => setDrawerTab(null)}
        snapshot={snapshot}
        settings={settings}
        autoSimRunning={autoSimRunning}
        onUpdateSettings={updateSettings}
        onTriggerScenario={handleTriggerScenario}
        onManualComment={handleManualComment}
        onToggleAutoSim={handleToggleAutoSim}
        onConnectTikTok={(url) => engineRef.current?.connectTikTok(url)}
        onRetryTikTok={() => engineRef.current?.retryTikTok()}
        onDisconnectTikTok={() => engineRef.current?.disconnectTikTok()}
        onReleasePrisoner={(id) => engineRef.current?.releasePrisoner(id)}
        onReleaseAllPrisoners={() => engineRef.current?.releaseAllPrisoners()}
        onResetStats={() => engineRef.current?.resetStats()}
        onOpenDemoTab={() => setDrawerTab('demo')}
        onTestLiveEvent={(evt) => engineRef.current?.handleLiveEvent(evt)}
        onOpenRecap={() => setRecapOpen(true)}
        onPlayVoiceSample={(voiceId) => void engineRef.current?.playVoiceSample(voiceId)}
        onTestCharacterVoice={(voiceId) => void engineRef.current?.testCharacterVoice(voiceId)}
      />
    </div>
  );
}

export default App;
