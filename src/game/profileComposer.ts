import {
  ActiveKingdomEvent,
  Decision,
  EvidenceItem,
  GameSettings,
  HiddenIdentityProfile,
  ModerationResult,
  VisitorNPC,
} from './types';
import { hashString } from './scenarios';
import { calculateSuspicion } from './aiGuard';

const RECENT_ROLES_POOL: string[] = [];
const RECENT_EVIDENCE_POOL: string[] = [];

const VALID_PERSONALITIES: HiddenIdentityProfile['personality'][] = [
  'sopan',
  'gugup',
  'pendiam',
  'sombong',
  'cerewet',
  'tegas',
  'kasar',
  'misterius',
];

const VALID_SEVERITIES: HiddenIdentityProfile['violationSeverity'][] = [
  'none',
  'minor',
  'serious',
  'critical',
];

const VALID_RELEVANCE: EvidenceItem['relevance'][] = ['low', 'medium', 'high', 'critical'];

const VALID_VALIDATION_STATUS: EvidenceItem['validationStatus'][] = [
  'unverified',
  'verified',
  'forged',
  'contraband',
  'benign',
];

const VALID_CATEGORIES: EvidenceItem['category'][] = [
  'dokumen',
  'barang_selundupan',
  'surat_rahasia',
  'barang_curian',
  'catatan_kriminal',
  'barang_terlarang',
  'ancaman_kerajaan',
  'barang_sah',
];

const VALID_DECISIONS: Decision[] = ['APPROVE', 'REJECT', 'ARREST'];

interface EvidenceVariant {
  name: string;
  description: string;
}

interface ThemeDefinition {
  keywords: string[];
  roles: string[];
  origins: string[];
  purposes: string[];
  baggage: string[];
  evidenceVariants: EvidenceVariant[];
  decision: 'APPROVE' | 'REJECT';
  reason: string;
}

const THEMES: ThemeDefinition[] = [
  {
    keywords: ['roti', 'makan', 'lapar', 'dapur', 'kue', 'beras', 'minum', 'haus', 'pasar'],
    roles: ['Pedagang Pasar', 'Pengantar Roti Istana', 'Petani Desa Tepi', 'Pemasok Hasil Bumi'],
    origins: ['Desa Lembah Hijau', 'Kampung Pangan', 'Dusun Subur', 'Lembah Tani'],
    purposes: ['Menyetor pasokan pangan dan hasil bumi ke pasar pusat'],
    baggage: ['Karung gandum hangat', 'Bekal roti kering', 'Keranjang sayur segar'],
    evidenceVariants: [
      {
        name: 'Nota Setoran Pangan Sah',
        description: 'Catatan stempel pos pasar untuk pasokan bahan makanan.',
      },
      {
        name: 'Karcis Timbangan Gudang Timur',
        description: 'Kertas bukti timbang gandum dan tepung berstempel juru ukur.',
      },
      {
        name: 'Surat Jalan Pedagang Roti',
        description: 'Izin pengiriman bahan kue menuju dapur alun-alun kota.',
      },
      {
        name: 'Tanda Lunas Retribusi Pasar',
        description: 'Cap pajak harian resmi dari petugas loket pasar pusat.',
      },
    ],
    decision: 'APPROVE',
    reason: 'Tujuan jelas, membawa pasokan pangan sah dengan dokumen terverifikasi.',
  },
  {
    keywords: ['obat', 'sehat', 'sakit', 'flu', 'jamu', 'rempah', 'daun', 'tabib'],
    roles: ['Tabib Keliling', 'Peracik Jamu', 'Utusan Balai Kesehatan', 'Pencari Herbal'],
    origins: ['Pertapaan Hutan', 'Desa Tabib', 'Lembah Pengobatan'],
    purposes: ['Membawa ramuan dan obat herbal untuk balai kesehatan kota'],
    baggage: ['Botol ekstrak rempah', 'Kitab racikan herbal', 'Daun mint kering'],
    evidenceVariants: [
      {
        name: 'Sertifikat Tabib Istana',
        description: 'Lisensi resmi meracik obat dan ramuan penyembuh.',
      },
      {
        name: 'Resep Resmi Balai Pengobatan',
        description: 'Daftar permintaan ramuan herbal yang ditandatangani kepala tabib.',
      },
      {
        name: 'Lencana Peracik Herbal Sah',
        description: 'Medali kuningan serikat pengobatan tradisional kerajaan.',
      },
      {
        name: 'Segel Botol Apotek Kerajaan',
        description: 'Segel lilin hijau penanda ramuan aman dan teruji.',
      },
    ],
    decision: 'APPROVE',
    reason: 'Membawa pasokan obat herbal dengan sertifikat tabib terverifikasi.',
  },
  {
    keywords: ['pedang', 'senjata', 'besi', 'baja', 'bengkel', 'tempa', 'perisai', 'prajurit'],
    roles: ['Pandai Besi', 'Pengantar Senjata', 'Pengrajin Bilah', 'Penjaga Perbatasan'],
    origins: ['Bengkel Besi Utara', 'Benteng Perbatasan', 'Distrik Logam'],
    purposes: ['Menyerahkan pesanan bilah dan perlengkapan tempa sah'],
    baggage: ['Bilah baja tempa', 'Surat izin senjata', 'Batu asah khusus'],
    evidenceVariants: [
      {
        name: 'Izin Senjata Legal',
        description: 'Dokumen dan lencana kuningan pengangkutan senjata sah.',
      },
      {
        name: 'Faktur Bengkel Tempa Kerajaan',
        description: 'Nota pesanan peralatan besi dari bengkel resmi garis depan.',
      },
      {
        name: 'Cap Uji Kelayakan Logam',
        description: 'Stempel pandai besi kepala untuk pengangkutan bilah terbungkus.',
      },
      {
        name: 'Mandat Logistik Garnisun',
        description: 'Surat tugas pengiriman perlengkapan baja ke barak gerbang.',
      },
    ],
    decision: 'APPROVE',
    reason: 'Membawa senjata tempa dengan izin dan stempel cukai lengkap.',
  },
  {
    keywords: ['surat', 'pesan', 'rahasia', 'kabar', 'kirim', 'kurir', 'kilat'],
    roles: ['Kurir Pos Kilat', 'Utusan Adipati', 'Pembawa Warta', 'Kurir Istana'],
    origins: ['Pos Depan Perbatasan', 'Paviliun Utusan', 'Kota Pelabuhan'],
    purposes: ['Menyerahkan surat komando darurat kepada pejabat kota'],
    baggage: ['Tas kurir bersegel merah', 'Lencana perunggu kurir'],
    evidenceVariants: [
      {
        name: 'Lencana Kurir Militer Sah',
        description: 'Lencana perunggu berukir elang kerajaan bertanda tangan panglima.',
      },
      {
        name: 'Surat Jalan Pos Kilat',
        description: 'Lembar rute resmi pembawa warta berstempel pos timur.',
      },
      {
        name: 'Kantung Dokumen Bersegel Lilin',
        description: 'Wadah kulit resmi dengan cap segel adipati yang masih utuh.',
      },
      {
        name: 'Buku Catatan Serah Terima Pos',
        description: 'Buku paraf petugas pos jaga di sepanjang jalan raya kerajaan.',
      },
    ],
    decision: 'APPROVE',
    reason: 'Kurir resmi membawa pesan mendesak dengan lencana terverifikasi.',
  },
  {
    keywords: ['nyanyi', 'musik', 'syair', 'kecapi', 'seni', 'lentera', 'festival', 'tamu'],
    roles: ['Penyair Keliling', 'Seniman Lentera', 'Pemusik Kedai', 'Pengelana Damai'],
    origins: ['Desa Senandung', 'Kampung Seni', 'Lembah Lampion'],
    purposes: ['Menghibur warga dan memasang hiasan seni di alun-alun kota'],
    baggage: ['Kecapi kayu', 'Buku lembaran syair', 'Lentera kertas'],
    evidenceVariants: [
      {
        name: 'Izin Festival Seni Kota',
        description: 'Surat tugas panitia festival untuk mendekorasi jalan utama.',
      },
      {
        name: 'Undangan Resmi Kedai Alun-Alun',
        description: 'Surat panggilan tampil malam hari dari pemilik kedai berizin.',
      },
      {
        name: 'Kartu Serikat Seniman Kerajaan',
        description: 'Tanda pengenal resmi pemusik dan pengrajin lentera keliling.',
      },
      {
        name: 'Jadwal Pementasan Panggung Raja',
        description: 'Daftar giliran pentas bertanda tangan penata acara kota.',
      },
    ],
    decision: 'APPROVE',
    reason: 'Seniman keliling dengan tujuan jelas dan izin festival sah.',
  },
  {
    keywords: ['curi', 'maling', 'rampas', 'palsu', 'sogok', 'sembunyi', 'gelap', 'bakar', 'musuh'],
    roles: ['Penyusup Pasar', 'Pencari Celah', 'Pengintai Bayangan', 'Penyelundup Gelap'],
    origins: ['Lorong Hitam', 'Markas Luar Tembok', 'Gang Pasar Gelap'],
    purposes: ['Menyusup masuk kota untuk melakukan tindakan terlarang'],
    baggage: ['Benda mencurigakan', 'Kantong rahasia', 'Surat palsu'],
    evidenceVariants: [
      {
        name: 'Barang Selundupan Tanpa Izin',
        description: 'Benda temuan yang tidak sesuai dengan aturan pos gerbang.',
      },
      {
        name: 'Bungkusan Gelap Bersegel Rusak',
        description: 'Paket tersembunyi di dasar tas tanpa daftar muatan resmi.',
      },
      {
        name: 'Kunci Pembobol Gudang Tua',
        description: 'Alat pengait logam tersembunyi di balik lipatan kain.',
      },
      {
        name: 'Sketsa Pos Jaga Tersembunyi',
        description: 'Catatan rute pergantian penjaga malam yang mencurigakan.',
      },
    ],
    decision: 'REJECT',
    reason: 'Membawa barang tanpa izin dan memberikan keterangan tidak konsisten.',
  },
];

function pushUniquePool(pool: string[], value: string, maxLen = 8) {
  const trimmed = value.trim();
  if (!trimmed) return;
  const idx = pool.indexOf(trimmed);
  if (idx !== -1) pool.splice(idx, 1);
  pool.push(trimmed);
  while (pool.length > maxLen) pool.shift();
}

export function getRecentProfilePools(): { recentRoles: string[]; recentEvidence: string[] } {
  return {
    recentRoles: [...RECENT_ROLES_POOL],
    recentEvidence: [...RECENT_EVIDENCE_POOL],
  };
}

export function recordProfileTraits(role: string, evidenceNames: string[]) {
  pushUniquePool(RECENT_ROLES_POOL, role, 8);
  for (const ev of evidenceNames) {
    pushUniquePool(RECENT_EVIDENCE_POOL, ev, 8);
  }
}

export function composeLocalFallbackProfile(
  username: string,
  comment: string,
  moderation: ModerationResult,
): HiddenIdentityProfile {
  const h = hashString(`${username}:${comment}`);
  const lower = comment.toLowerCase();

  const bribeEvidenceVariants: EvidenceVariant[] = [
    {
      name: 'Kantong Koin Pelicin',
      description: 'Kantong beludru berisi kepingan emas untuk melunakkan pemeriksaan penjaga.',
    },
    {
      name: 'Amplop Tebal Berisi Emas',
      description: 'Amplop tertutup rapat berisi koin suap tanpa stempel pajak resmi.',
    },
    {
      name: 'Surat Jaminan Suap',
      description: 'Catatan janji imbalan rahasia bila diizinkan lolos tanpa pemeriksaan tas.',
    },
    {
      name: 'Koin Tutup Mulut',
      description: 'Kepingan logam mulia yang diselipkan bersama surat jalan kedaluwarsa.',
    },
    {
      name: 'Peti Pelicin Kecil',
      description: 'Kotak berukir kecil berisi perhiasan sogokan untuk petugas pos gerbang.',
    },
  ];
  const unseenBribeVariants = bribeEvidenceVariants.filter(
    (v) => !RECENT_EVIDENCE_POOL.includes(v.name),
  );
  const bribeVariantPool =
    unseenBribeVariants.length > 0 ? unseenBribeVariants : bribeEvidenceVariants;
  const chosenBribeEv = bribeVariantPool[h % bribeVariantPool.length];

  if (moderation.flagged && moderation.violationType === 'bribery') {
    const bribeRoles = [
      'Pedagang Pembawa Pelicin',
      'Perantara Uang Tutup Mulut',
      'Penyelundup Amplop Emas',
      'Makelar Jalur Belakang',
    ];
    const role =
      bribeRoles.find((r) => !RECENT_ROLES_POOL.includes(r)) ??
      bribeRoles[h % bribeRoles.length];
    recordProfileTraits(role, [chosenBribeEv.name]);

    return {
      requestedRole: role,
      trueOrigin: 'Distrik Pedagang Luar',
      truePurpose: 'Membujuk penjaga gerbang dengan uang pelicin agar lolos pemeriksaan',
      secretNote: moderation.reason,
      hasViolation: true,
      violationSeverity: 'minor',
      personality: 'sombong',
      bagItems: [chosenBribeEv.name, 'Amplop Tebal', 'Surat Jaminan Khusus'],
      hiddenEvidence: [
        {
          id: `ev_bribe_${h % 9999}`,
          name: chosenBribeEv.name,
          description: chosenBribeEv.description,
          relevance: 'high',
          validationStatus: 'contraband',
          category: 'barang_terlarang',
        },
      ],
      responseScripts: {
        greeting: 'Salam kenal Tuan Penjaga, tenang saja ada bagian untukmu.',
        purpose: 'Hanya ingin mempercepat urusan masuk kota tanpa hambatan.',
        origin: 'Dari distrik pedagang.',
        baggage: 'Hanya kantong kecil berisi sedikit tanda persahabatan.',
        documents: 'Tidak perlu surat resmi jika ada uang pelicin.',
        followUp: 'Pikirkan baik-baik tawaranku ini.',
        confrontation: 'Baiklah, jangan berlebihan menolak rezeki!',
      },
      expectedDecision: 'REJECT',
      expectedReason: 'Percobaan suap dan pemberian uang pelicin dilarang keras di pos gerbang.',
    };
  }

  if (moderation.flagged && moderation.violationType === 'kingdom_threat') {
    const threatRole = 'Pemberontak Kerajaan';
    recordProfileTraits(threatRole, ['Bukti Ancaman Terverifikasi']);
    return {
      requestedRole: threatRole,
      trueOrigin: 'Perkemahan Liar',
      truePurpose: 'Mengancam keamanan penjaga gerbang dan fasilitas',
      secretNote: moderation.reason,
      hasViolation: true,
      violationSeverity: 'critical',
      personality: 'kasar',
      bagItems: ['Botol minyak pembakar', 'Catatan ancaman'],
      hiddenEvidence: [
        {
          id: `ev_dyn_${h % 9999}`,
          name: 'Bukti Ancaman Terverifikasi',
          description: 'Catatan ucapan ancaman langsung terhadap gerbang kerajaan.',
          relevance: 'critical',
          validationStatus: 'verified',
          category: 'ancaman_kerajaan',
        },
      ],
      responseScripts: {
        greeting: `Woi ${username}, kubuka matamu sebentar!`,
        purpose: 'Aku datang bukan untuk minta izin!',
        origin: 'Dari luar tembok kota yang muak.',
        baggage: 'Jangan coba-coba geledah tasku!',
        documents: 'Tidak ada surat, hancurkan gerbang ini!',
        followUp: 'Kau tidak akan bisa menahan kami!',
        confrontation: 'Lepaskan!',
      },
      expectedDecision: 'ARREST',
      expectedReason: moderation.reason,
    };
  }

  if (moderation.flagged) {
    return {
      requestedRole: 'Pengelana Tanpa Izin',
      trueOrigin: 'Kampung Luar',
      truePurpose: 'Masuk dengan ucapan tidak pantas',
      secretNote: moderation.reason,
      hasViolation: true,
      violationSeverity: 'minor',
      personality: 'kasar',
      bagItems: ['Kantong receh'],
      hiddenEvidence: [],
      responseScripts: {
        greeting: 'Ah, santai saja penjaga.',
        purpose: 'Cuma mau lihat-lihat sebentar.',
        origin: 'Dari pemukiman pinggir.',
        baggage: 'Cuma barang pribadi.',
        documents: 'Tidak bawa surat.',
        followUp: 'Iya deh, salah saya.',
        confrontation: 'Baiklah, saya mundur.',
      },
      expectedDecision: 'REJECT',
      expectedReason: moderation.reason,
    };
  }

  // Match theme based on keywords, otherwise diversify across non-criminal themes by hash
  let matchedTheme: ThemeDefinition | null = null;
  for (const t of THEMES) {
    if (t.keywords.some((kw) => lower.includes(kw))) {
      matchedTheme = t;
      break;
    }
  }
  if (!matchedTheme) {
    const benignThemes = THEMES.slice(0, THEMES.length - 1);
    matchedTheme = benignThemes[h % benignThemes.length];
  }

  // Pick unseen role & evidence variant naturally (never append robotic numbers)
  const unseenRoles = matchedTheme.roles.filter((r) => !RECENT_ROLES_POOL.includes(r));
  const rolePool = unseenRoles.length > 0 ? unseenRoles : matchedTheme.roles;
  const role = rolePool[h % rolePool.length];

  const unseenVariants = matchedTheme.evidenceVariants.filter(
    (v) => !RECENT_EVIDENCE_POOL.includes(v.name),
  );
  const variantPool =
    unseenVariants.length > 0 ? unseenVariants : matchedTheme.evidenceVariants;
  const chosenVariant = variantPool[(h >>> 3) % variantPool.length];

  recordProfileTraits(role, [chosenVariant.name]);

  const origin = matchedTheme.origins[h % matchedTheme.origins.length];
  const purpose = matchedTheme.purposes[0];
  const baggage = matchedTheme.baggage;
  const decision = matchedTheme.decision;
  const reason = matchedTheme.reason;

  const personalities: HiddenIdentityProfile['personality'][] = [
    'sopan',
    'gugup',
    'pendiam',
    'sombong',
  ];
  const p = personalities[h % personalities.length];

  const hasContradiction = h % 3 === 0 && decision === 'REJECT';
  const contradiction = hasContradiction
    ? {
        topicA: 'tujuan',
        claimA: `Mengaku datang sebagai ${role} untuk keperluan mendesak.`,
        topicB: 'barang',
        claimB: 'Ditemukan ketidaksesuaian barang bawaan dengan izin yang disebut.',
        summary: 'Klaim lisan bertentangan dengan isi barang bawaan.',
      }
    : undefined;

  return {
    requestedRole: role,
    trueOrigin: origin,
    truePurpose: purpose,
    secretNote: `Pengunjung ${role} dengan komentar: "${comment}"`,
    hasViolation: decision !== 'APPROVE',
    violationSeverity: decision === 'APPROVE' ? 'none' : 'minor',
    personality: p,
    bagItems: baggage,
    hiddenEvidence: [
      {
        id: `ev_gen_${h % 9999}`,
        name: chosenVariant.name,
        description: chosenVariant.description,
        relevance: 'medium',
        validationStatus: decision === 'APPROVE' ? 'verified' : 'contraband',
        category: decision === 'APPROVE' ? 'dokumen' : 'barang_terlarang',
      },
    ],
    contradiction,
    responseScripts: {
      greeting:
        p === 'gugup'
          ? `Eh aduh... permisi bang penjaga, gua ${username}.`
          : p === 'sombong'
            ? 'Cepet dikit ngapa bukain gerbangnya, gua lagi buru-buru nih.'
            : moderation.banterTone && moderation.banterTone !== 'none'
              ? `Woi penjaga, gua ${username}, buruan cek nih urusan gua!`
              : `Yo bang penjaga, gua ${username} mau numpang lewat bentar.`,
      purpose: `Urusan gua: ${purpose} ("${comment.slice(0, 50)}").`,
      origin: `Gua dateng langsung dari ${origin}.`,
      baggage: `Di tas gua cuma ada ${baggage.join(', ')}. Cek aja sendiri kalau gak percaya.`,
      documents: 'Nih surat jalan ama kelengkapan gua, beres semua.',
      followUp: 'Asli beneran, gak ada niat aneh-aneh gua.',
      confrontation: 'Yaudah cek aja ulang, santai aja kali!',
    },
    expectedDecision: decision,
    expectedReason: reason,
  };
}

interface RawAiProfilePayload {
  requestedRole?: unknown;
  trueOrigin?: unknown;
  truePurpose?: unknown;
  secretNote?: unknown;
  hasViolation?: unknown;
  violationSeverity?: unknown;
  personality?: unknown;
  bagItems?: unknown;
  hiddenEvidence?: unknown;
  expectedDecision?: unknown;
  expectedReason?: unknown;
  responseScripts?: Record<string, unknown>;
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    const matched = allowed.find((item) => item.toLowerCase() === trimmed);
    if (matched) return matched;
  }
  return fallback;
}

/** Enriches a viewer-comment NPC with a Gemini-crafted hidden profile before interrogation starts */
export async function enrichVisitorProfileWithAi(params: {
  npc: VisitorNPC;
  activeEvent: ActiveKingdomEvent | null;
  settings: GameSettings;
}): Promise<boolean> {
  const { npc, activeEvent, settings } = params;
  if (settings.aiMode === 'builtin' || npc.scenarioId) {
    return false;
  }

  const { recentRoles, recentEvidence } = getRecentProfilePools();
  const timeoutMs = Math.min(18000, Math.max(3500, settings.aiTimeoutMs + 2500));
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch('/api/visitor-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        username: npc.username,
        comment: settings.censorSpeech ? npc.censoredComment || npc.comment : npc.comment,
        moderation: {
          flagged: npc.moderation.flagged,
          violationType: npc.moderation.violationType,
          severity: npc.moderation.severity,
          reason: npc.moderation.reason,
        },
        activeEvent: activeEvent
          ? { id: activeEvent.id, title: activeEvent.title, description: activeEvent.description }
          : null,
        recentEvidence,
        recentRoles,
        toxicLegalized: settings.toxicLegalized,
        censorSpeech: settings.censorSpeech,
        aiSettings: {
          mode: settings.aiMode,
          model: settings.aiModel,
          temperature: settings.aiTemperature,
          timeoutMs: settings.aiTimeoutMs,
          maxRetries: settings.aiMaxRetries,
        },
      }),
    });
    window.clearTimeout(timer);

    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      fallbackRequested?: boolean;
      profile?: RawAiProfilePayload;
    };
    if (data.fallbackRequested || !data.profile) return false;

    const raw = data.profile;
    const base = npc.hidden;

    const requestedRole =
      typeof raw.requestedRole === 'string' && raw.requestedRole.trim().length > 1
        ? raw.requestedRole.trim().slice(0, 56)
        : base.requestedRole || 'Pengelana';
    const trueOrigin =
      typeof raw.trueOrigin === 'string' && raw.trueOrigin.trim().length > 1
        ? raw.trueOrigin.trim().slice(0, 64)
        : base.trueOrigin;
    const truePurpose =
      typeof raw.truePurpose === 'string' && raw.truePurpose.trim().length > 2
        ? raw.truePurpose.trim().slice(0, 140)
        : base.truePurpose;
    const secretNote =
      typeof raw.secretNote === 'string' && raw.secretNote.trim().length > 2
        ? raw.secretNote.trim().slice(0, 160)
        : base.secretNote;

    let personality = pickEnum(raw.personality, VALID_PERSONALITIES, base.personality);
    let hasViolation = typeof raw.hasViolation === 'boolean' ? raw.hasViolation : base.hasViolation;
    let violationSeverity = pickEnum(
      raw.violationSeverity,
      VALID_SEVERITIES,
      base.violationSeverity,
    );
    let expectedDecision = pickEnum(
      raw.expectedDecision,
      VALID_DECISIONS,
      base.expectedDecision,
    );
    let expectedReason =
      typeof raw.expectedReason === 'string' && raw.expectedReason.trim().length > 3
        ? raw.expectedReason.trim().slice(0, 160)
        : base.expectedReason;

    const bagItems = Array.isArray(raw.bagItems)
      ? raw.bagItems
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 48))
          .slice(0, 4)
      : base.bagItems;

    const normalizedEvidence: HiddenIdentityProfile['hiddenEvidence'] = Array.isArray(
      raw.hiddenEvidence,
    )
      ? raw.hiddenEvidence
          .filter(
            (ev): ev is Record<string, unknown> =>
              Boolean(ev) &&
              typeof ev === 'object' &&
              typeof (ev as Record<string, unknown>).name === 'string' &&
              String((ev as Record<string, unknown>).name).trim().length > 1,
          )
          .slice(0, 2)
          .map((ev, idx) => ({
            id:
              typeof ev.id === 'string' && ev.id.trim()
                ? `${ev.id.trim().slice(0, 24)}_${npc.id.slice(-4)}`
                : `ev_ai_${npc.id.slice(-6)}_${idx}`,
            name: String(ev.name).trim().slice(0, 56),
            description:
              typeof ev.description === 'string' && ev.description.trim()
                ? ev.description.trim().slice(0, 140)
                : 'Barang atau dokumen temuan saat pemeriksaan di pos gerbang.',
            relevance: pickEnum(ev.relevance, VALID_RELEVANCE, 'medium'),
            validationStatus: pickEnum(
              ev.validationStatus,
              VALID_VALIDATION_STATUS,
              hasViolation ? 'contraband' : 'verified',
            ),
            category: pickEnum(
              ev.category,
              VALID_CATEGORIES,
              hasViolation ? 'barang_terlarang' : 'dokumen',
            ),
          }))
      : base.hiddenEvidence;

    // Enforce moderation invariants so AI profile never downgrades flagged comments
    if (npc.moderation.flagged) {
      hasViolation = true;
      if (npc.moderation.violationType === 'kingdom_threat') {
        violationSeverity = 'critical';
        expectedDecision = 'ARREST';
        personality = 'kasar';
      } else if (npc.moderation.violationType === 'bribery') {
        if (violationSeverity === 'none') violationSeverity = 'minor';
        if (expectedDecision === 'APPROVE') expectedDecision = 'REJECT';
        if (
          normalizedEvidence.length > 0 &&
          normalizedEvidence.every(
            (e) => e.validationStatus !== 'contraband' && e.validationStatus !== 'forged',
          )
        ) {
          normalizedEvidence[0].validationStatus = 'contraband';
          normalizedEvidence[0].category = 'barang_terlarang';
        }
      } else {
        if (violationSeverity === 'none') violationSeverity = 'minor';
        if (expectedDecision === 'APPROVE') expectedDecision = 'REJECT';
      }
      if (!expectedReason) {
        expectedReason = npc.moderation.reason;
      }
    }

    const scripts = raw.responseScripts || {};
    const strScript = (key: keyof HiddenIdentityProfile['responseScripts']) => {
      const val = scripts[key];
      return typeof val === 'string' && val.trim().length > 1
        ? val.trim().slice(0, 160)
        : base.responseScripts[key];
    };

    npc.hidden = {
      ...base,
      requestedRole,
      trueOrigin,
      truePurpose,
      secretNote,
      hasViolation,
      violationSeverity,
      personality,
      bagItems: bagItems.length > 0 ? bagItems : base.bagItems,
      hiddenEvidence:
        normalizedEvidence.length > 0 ? normalizedEvidence : base.hiddenEvidence,
      responseScripts: {
        greeting: strScript('greeting'),
        purpose: strScript('purpose'),
        origin: strScript('origin'),
        baggage: strScript('baggage'),
        documents: strScript('documents'),
        followUp: strScript('followUp'),
        confrontation: strScript('confrontation'),
      },
      expectedDecision,
      expectedReason,
    };
    npc.requestedRole = requestedRole;
    npc.suspicion = calculateSuspicion(npc);

    recordProfileTraits(
      requestedRole,
      npc.hidden.hiddenEvidence.map((e) => e.name),
    );
    return true;
  } catch {
    window.clearTimeout(timer);
    return false;
  }
}
