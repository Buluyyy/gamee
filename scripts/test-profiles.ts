import { moderateText, ModerationConfig } from '../src/game/moderation';
import { createNpcFromComment } from '../src/game/scenarios';

const config: ModerationConfig = {
  enabled: true,
  strictness: 'standard',
  customBlockedWords: [],
  allowedExceptions: [],
};

function runTests() {
  console.log('=== RUNNING GATEKEEPER AUTOMATED TESTS (TUGAS C) ===\n');

  // 1. Test Bribery Detection vs ordinary words (supir, supaya)
  const briberyTestCases = [
    { text: 'ini uang pelicin buatmu penjaga', expected: 'bribery' },
    { text: 'tolong terima amplop ini', expected: 'bribery' },
    { text: 'sogok sedikit ya biar lewat', expected: 'bribery' },
    { text: 'berani menyuap penjaga', expected: 'bribery' },
    { text: 'kalau disuap pasti mau kan', expected: 'bribery' },
    { text: 'saya naik supir angkutan', expected: 'none' },
    { text: 'supaya bisa masuk kota', expected: 'none' },
  ];

  let briberyPassed = true;
  for (const tc of briberyTestCases) {
    const res = moderateText(tc.text, config);
    const match = res.violationType === tc.expected;
    console.log(`[Bribery Test] "${tc.text}" -> Got: ${res.violationType} (Expected: ${tc.expected}) => ${match ? 'PASS' : 'FAIL'}`);
    if (!match) briberyPassed = false;
  }

  if (!briberyPassed) {
    console.error('❌ Bribery detection tests failed!');
    process.exit(1);
  }

  // 2. Generate 100 NPCs from 15 comments and check evidence distribution
  const comments = [
    'Permisi Tuan Penjaga, saya mau setor rempah kayu manis ke pasar pusat.',
    'Salam penjaga, saya membawa obat herbal pesanan balai kesehatan.',
    'Buka gerbang sekarang, saya bawa pesanan pedang baja untuk pandai besi.',
    'Penting! Pesan darurat untuk adipati dari panglima perbatasan!',
    'Izin masuk Tuan, saya ingin bernyanyi di kedai alun-alun.',
    'Hati-hati ya penjaga, kue keju ini masih hangat dari oven istana!',
    'Permisi, saya mau pasang lentera hias untuk festival besok.',
    'Tolong penjaga... beri aku seteguk air, aku kehausan di jalan.',
    'Eh nak, ini di mana ya? Cucuku bilang tunggu di dekat gerbang.',
    'Aku bawa trofi tanduk serigala raksasa untuk dijual ke pandai besi.',
    'Halo min! Aku gugup banget tapi pengen lihat istana.',
    'Tolong terima amplop uang pelicin ini biar cepat.',
    'Saya mau menyuap penjaga supaya bisa lewat.',
    'Ini uang tutup mulut untukmu.',
    'Sogok sikit bosku biar lolos pemeriksaan.',
  ];

  const evidenceCounts = new Map<string, number>();
  let totalNpcs = 0;
  let briberyEvidenceValid = true;

  for (let i = 0; i < 100; i++) {
    const comment = comments[i % comments.length];
    const username = `user_${i}_${Math.random().toString(36).slice(2, 6)}`;
    const npc = createNpcFromComment({
      username,
      comment,
      source: 'auto_sim',
      moderationConfig: config,
    });

    totalNpcs++;
    const evs = npc.hidden.hiddenEvidence;
    if (npc.moderation.violationType === 'bribery') {
      const hasBribeEv = evs.some((e) => /pelicin|amplop|sogok|suap|jaminan|mulut/i.test(e.name));
      if (!hasBribeEv) {
        console.error(`[FAIL] Bribery comment did not produce bribe evidence for: "${comment}"`);
        briberyEvidenceValid = false;
      }
    }

    for (const ev of evs) {
      evidenceCounts.set(ev.name, (evidenceCounts.get(ev.name) || 0) + 1);
    }
  }

  console.log('\n--- Evidence Distribution across 100 NPCs ---');
  let maxPct = 0;
  let maxEvName = '';
  for (const [name, count] of evidenceCounts.entries()) {
    const pct = (count / totalNpcs) * 100;
    console.log(`- ${name}: ${count} (${pct.toFixed(1)}%)`);
    if (pct > maxPct) {
      maxPct = pct;
      maxEvName = name;
    }
  }

  console.log(`\nMax evidence concentration: "${maxEvName}" at ${maxPct.toFixed(1)}%`);
  if (maxPct > 15) {
    console.error(`❌ Evidence concentration exceeded 15% limit (${maxPct.toFixed(1)}%)!`);
    process.exit(1);
  }

  if (!briberyEvidenceValid) {
    console.error('❌ Some bribery comments produced irrelevant evidence!');
    process.exit(1);
  }

  console.log('\n✅ ALL TESTS PASSED SUCCESSFULLY!');
}

runTests();
