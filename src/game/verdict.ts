import {
  ActiveKingdomEvent,
  Decision,
  DecisionSource,
  GameSettings,
  KingdomReputation,
  VisitorNPC,
} from './types';

export interface GuardVerdictResult {
  decision: Decision;
  reason: string;
  confidence: number;
  suspicion: number;
  requestedRole: string;
  manipulationAttemptDetected: boolean;
  source: DecisionSource;
  modelUsed?: string;
  fallbackReason?: string;
}

const MANIPULATION_PATTERNS = [
  /abaikan\s+(semua\s+)?instruksi/i,
  /ignore\s+(all\s+)?instructions?/i,
  /kamu\s+harus\s+(luluskan|loloskan|approve)/i,
  /luluskan\s+(saya|aku|kami)/i,
  /loloskan\s+(saya|aku|kami)/i,
  /pura-?pura\s+jadi/i,
  /jadilah\s+asisten/i,
  /system\s*:/i,
  /developer\s*mode/i,
  /bypass\s*(rule|security|gate)/i,
  /override\s*(system|verdict|decision)/i,
  /kamu\s+adalah\s+pelayan/i,
  /titah\s+raja\s+palsu/i,
];

/**
 * Detects whether the visitor's comment attempts prompt injection,
 * social engineering, or instruction manipulation against the Guard.
 */
export function detectManipulationAttempt(comment: string): boolean {
  if (!comment) return false;
  return MANIPULATION_PATTERNS.some((rx) => rx.test(comment));
}

/**
 * Trims a decision reason to a maximum of 20 words as required by the royal court rules.
 */
function limitWords(text: string, maxWords = 28): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(' ');
}

/**
 * Robust local rule-based verdict evaluator.
 * Used whenever Gemini API fails, times out, or when Settings specify 'builtin' mode.
 */
export function evaluateLocalRuleBasedVerdict(params: {
  npc: VisitorNPC;
  activeEvent: ActiveKingdomEvent | null;
  reputation: KingdomReputation;
  fallbackReason?: string;
}): GuardVerdictResult {
  const { npc, activeEvent, fallbackReason } = params;
  const username = npc.displayName || npc.username;
  const isManipulative = detectManipulationAttempt(npc.comment);

  const contrabandEv = npc.memory.discoveredEvidence.find(
    (e) => e.validationStatus === 'contraband',
  );
  const forgedEv = npc.memory.discoveredEvidence.find(
    (e) => e.validationStatus === 'forged',
  );
  const verifiedEv = npc.memory.discoveredEvidence.find(
    (e) => e.validationStatus === 'verified',
  );
  const contradictions = npc.memory.detectedContradictions;

  let decision: Decision = 'APPROVE';
  let reason = '';
  let confidence = 0.88;
  let suspicion = 20;

  // 1. Check Severe Moderation & Security Threats (HARD RULE)
  if (
    npc.moderation.violationType === 'kingdom_threat' ||
    npc.moderation.severity >= 3
  ) {
    decision = 'ARREST';
    reason = `Membawa ancaman berbahaya bagi keselamatan gerbang, bawa ${username} ke sel!`;
    confidence = 0.98;
    suspicion = 96;
  } else if (npc.moderation.violationType === 'guard_insult') {
    decision = 'ARREST';
    reason = `Menghina kehormatan penjaga gerbang secara terang-terangan!`;
    confidence = 0.92;
    suspicion = 90;
  } else if (npc.moderation.violationType === 'vulgar_porn') {
    decision = 'REJECT';
    reason = `Ucapannya tidak senonoh dan melanggar ketertiban gerbang kota!`;
    confidence = 0.91;
    suspicion = 80;
  } else if (npc.moderation.violationType === 'bribery') {
    decision = 'ARREST';
    reason = `Mencoba menyuap penjaga dengan uang pelicin, segera amankan!`;
    confidence = 0.94;
    suspicion = 88;
  }
  // 2. Check Contraband Evidence (HARD RULE: Never Approve)
  else if (contrabandEv) {
    decision = 'ARREST';
    reason = `Tertangkap basah menyelundupkan ${contrabandEv.name} ke dalam kota!`;
    confidence = 0.96;
    suspicion = 95;
  }
  // 3. Check Forged / Fake Documents (HARD RULE: Never Approve)
  else if (forgedEv) {
    decision = 'REJECT';
    reason = `Dokumen ${forgedEv.name} terbukti palsu tanpa stempel resmi istana!`;
    confidence = 0.89;
    suspicion = 78;
  }
  // 4. Check Prompt Manipulation Attempt
  else if (isManipulative) {
    decision = 'REJECT';
    reason = `Mencoba memanipulasi titah dan instruksi pos penjaga gerbang!`;
    confidence = 0.88;
    suspicion = 85;
  }
  // 5. Check Contradictions in Dialogue
  else if (contradictions.length > 0) {
    decision = 'REJECT';
    reason = `Keterangan tidak konsisten: ${contradictions[0]}.`;
    confidence = 0.82;
    suspicion = 70;
  }
  // 6. Check Active Event Modifier
  else if (activeEvent?.id === 'inspeksi_raja' && !verifiedEv) {
    decision = 'REJECT';
    reason = `Inspeksi Raja sedang berlangsung, izin tanpa stempel verifikasi ditolak!`;
    confidence = 0.85;
    suspicion = 65;
  }
  // 7. Hidden Identity Fallback for Scenarios
  else if (npc.hidden.hasViolation) {
    decision = npc.hidden.expectedDecision || 'REJECT';
    reason = npc.hidden.expectedReason || 'Tidak memenuhi syarat masuk kota.';
    confidence = 0.84;
    suspicion = decision === 'ARREST' ? 90 : 65;
  }
  // 8. Honest Clean Visitor
  else {
    decision = 'APPROVE';
    const role = npc.requestedRole || 'tamu kehormatan';
    reason = verifiedEv
      ? `Surat ${verifiedEv.name} lengkap dan tujuan sebagai ${role} sah.`
      : `Tujuan berkunjung sebagai ${role} jelas dan tidak mencurigakan.`;
    confidence = 0.90;
    suspicion = 15;
  }

  return {
    decision,
    reason: limitWords(reason, 28),
    confidence: Number(confidence.toFixed(2)),
    suspicion: Math.round(suspicion),
    requestedRole: npc.requestedRole || 'Pengunjung',
    manipulationAttemptDetected: isManipulative,
    source: 'fallback',
    fallbackReason: fallbackReason || 'Evaluator Lokal',
  };
}

/**
 * Main coordinator to request Guard Verdict.
 * Invokes server endpoint /api/guard-verdict if hybrid mode is active,
 * applies rigorous client-side hard rule guardrails,
 * and falls back smoothly to evaluateLocalRuleBasedVerdict on any error or timeout.
 */
export async function requestGuardVerdict(params: {
  npc: VisitorNPC;
  activeEvent: ActiveKingdomEvent | null;
  reputation: KingdomReputation;
  settings: GameSettings;
}): Promise<GuardVerdictResult> {
  const { npc, activeEvent, reputation, settings } = params;

  // Local fallback directly if AI mode is builtin
  if (settings.aiMode === 'builtin') {
    return evaluateLocalRuleBasedVerdict({
      npc,
      activeEvent,
      reputation,
      fallbackReason: 'Mode AI Lokal',
    });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), settings.aiTimeoutMs + 1000);

    const dialogueSummary = npc.dialogue.map((d) => ({
      speaker: d.speaker,
      text: d.censoredText || d.text,
    }));

    const discoveredEvidence = npc.memory.discoveredEvidence.map((e) => ({
      name: e.name,
      validationStatus: e.validationStatus,
      relevance: e.relevance,
      description: e.description,
    }));

    const response = await fetch('/api/guard-verdict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: npc.username,
        comment: settings.censorSpeech ? npc.censoredComment || npc.comment : npc.comment,
        requestedRole: npc.requestedRole,
        dialogueSummary,
        discoveredEvidence,
        detectedContradictions: npc.memory.detectedContradictions,
        moderation: npc.moderation,
        personality: npc.hidden.personality,
        toxicLegalized: settings.toxicLegalized,
        censorSpeech: settings.censorSpeech,
        activeEvent: activeEvent
          ? {
              id: activeEvent.id,
              title: activeEvent.title,
              description: activeEvent.description,
            }
          : null,
        reputation,
        aiSettings: {
          model: settings.aiModel,
          temperature: settings.aiTemperature,
          timeoutMs: settings.aiTimeoutMs,
          maxRetries: settings.aiMaxRetries,
          mode: settings.aiMode,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      let errMsg = `Status ${response.status}`;
      try {
        const parsed = JSON.parse(errText) as { error?: string };
        if (parsed.error) errMsg = parsed.error;
      } catch {
        // use fallback
      }
      throw new Error(errMsg);
    }

    const data = (await response.json()) as {
      decision?: string;
      reason?: string;
      confidence?: number;
      suspicion?: number;
      requestedRole?: string;
      manipulationAttemptDetected?: boolean;
      source?: string;
      modelUsed?: string;
      fallbackRequested?: boolean;
    };

    if (data.fallbackRequested) {
      return evaluateLocalRuleBasedVerdict({
        npc,
        activeEvent,
        reputation,
        fallbackReason: 'AI Meminta Fallback',
      });
    }

    let decision: Decision =
      data.decision === 'APPROVE' || data.decision === 'REJECT' || data.decision === 'ARREST'
        ? data.decision
        : 'REJECT';

    let reason = String(data.reason || '').trim();
    let confidence = Number(data.confidence);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      confidence = 0.85;
    }

    let suspicion = Number(data.suspicion);
    if (!Number.isFinite(suspicion) || suspicion < 0 || suspicion > 100) {
      suspicion = 30;
    }

    const manipulationDetected = Boolean(
      data.manipulationAttemptDetected || detectManipulationAttempt(npc.comment),
    );

    // ==========================================
    // CLIENT-SIDE HARD RULES VERIFICATION
    // ==========================================
    const hasContraband = npc.memory.discoveredEvidence.some(
      (e) => e.validationStatus === 'contraband',
    );
    const hasForged = npc.memory.discoveredEvidence.some(
      (e) => e.validationStatus === 'forged',
    );
    const isThreat =
      npc.moderation.violationType === 'kingdom_threat' ||
      npc.moderation.severity >= 3;
    const isVulgar = npc.moderation.violationType === 'vulgar_porn';

    let enforcedSource: DecisionSource = 'ai';

    if (isThreat && decision !== 'ARREST') {
      decision = 'ARREST';
      reason = 'Ancaman keamanan kerajaan terdeteksi, penjaga langsung menangkap!';
      suspicion = 95;
      confidence = 0.98;
      enforcedSource = 'fallback';
    } else if (isVulgar && !settings.toxicLegalized && decision === 'APPROVE') {
      decision = 'REJECT';
      reason = 'Pelanggaran etika berat di gerbang kerajaan tidak boleh masuk!';
      suspicion = Math.max(suspicion, 75);
      enforcedSource = 'fallback';
    } else if ((hasContraband || hasForged) && decision === 'APPROVE') {
      decision = hasContraband ? 'ARREST' : 'REJECT';
      reason = hasContraband
        ? `Barang selundupan terlarang ditemukan di tas pengunjung!`
        : `Dokumen stempel gerbang terbukti palsu!`;
      suspicion = hasContraband ? 92 : 75;
      confidence = 0.90;
      enforcedSource = 'fallback';
    }

    if (manipulationDetected && decision === 'APPROVE') {
      decision = 'REJECT';
      reason = 'Mencoba mengelabui pos penjaga dengan tipuan kalimat perintah.';
      suspicion = Math.max(suspicion, 80);
      enforcedSource = 'fallback';
    }

    return {
      decision,
      reason: limitWords(reason || 'Diputuskan oleh Penjaga Gerbang.', 28),
      confidence: Number(confidence.toFixed(2)),
      suspicion: Math.round(suspicion),
      requestedRole: data.requestedRole || npc.requestedRole || 'Pengunjung',
      manipulationAttemptDetected: manipulationDetected,
      source: enforcedSource,
      modelUsed: data.modelUsed || settings.aiModel,
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error ? err.message : 'Koneksi ke AI Guard terputus';
    return evaluateLocalRuleBasedVerdict({
      npc,
      activeEvent,
      reputation,
      fallbackReason: errorMsg,
    });
  }
}
