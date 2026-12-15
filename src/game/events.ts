import { ActiveKingdomEvent, KingdomEventId } from './types';

export const KINGDOM_EVENT_TEMPLATES: Record<
  KingdomEventId,
  Omit<ActiveKingdomEvent, 'remainingVisitors'>
> = {
  inspeksi_raja: {
    id: 'inspeksi_raja',
    title: 'Inspeksi Raja',
    description:
      'Utusan istana mengawasi gerbang! Salah meloloskan pelanggar kena penalti Keamanan lebih berat, tangkapan tepat beri bonus.',
  },
  kabut_tebal: {
    id: 'kabut_tebal',
    title: 'Kabut Tebal',
    description:
      'Kabut pekat turun di sekitar tembok kota. Periksa detail tas pengunjung dengan cermat!',
  },
  festival_kerajaan: {
    id: 'festival_kerajaan',
    title: 'Festival Kerajaan',
    description:
      'Kerajaan merayakan festival panen! Keputusan adil menaikkan Kepercayaan Rakyat lebih cepat.',
  },
};

export function rollRandomKingdomEvent(excludeId?: KingdomEventId): ActiveKingdomEvent {
  const keys = (Object.keys(KINGDOM_EVENT_TEMPLATES) as KingdomEventId[]).filter(
    (k) => k !== excludeId,
  );
  const chosenKey = keys[Math.floor(Math.random() * keys.length)];
  return {
    ...KINGDOM_EVENT_TEMPLATES[chosenKey],
    remainingVisitors: 3,
  };
}
