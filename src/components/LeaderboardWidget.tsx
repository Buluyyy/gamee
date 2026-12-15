import React, { useEffect, useState } from 'react';
import { Award, Gift, ShieldAlert, UserCheck } from 'lucide-react';
import { LeaderboardEntry } from '../game/types';

interface LeaderboardWidgetProps {
  entries: LeaderboardEntry[];
  visible: boolean;
}

const BOARDS = [
  { id: 'arrests', title: 'Penjahat Terbanyak Dipenjara', icon: ShieldAlert },
  { id: 'approvals', title: 'Pengunjung Paling Sering Masuk', icon: UserCheck },
  { id: 'gifts', title: 'Top Gifter Kerajaan', icon: Gift },
] as const;

export const LeaderboardWidget: React.FC<LeaderboardWidgetProps> = ({
  entries,
  visible,
}) => {
  const [boardIdx, setBoardIdx] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const id = window.setInterval(() => {
      setBoardIdx((prev) => (prev + 1) % BOARDS.length);
    }, 8000);
    return () => window.clearInterval(id);
  }, [visible]);

  if (!visible || entries.length === 0) return null;

  const board = BOARDS[boardIdx];
  const Icon = board.icon;

  const topList =
    board.id === 'arrests'
      ? [...entries]
          .filter((e) => e.arrests > 0)
          .sort((a, b) => b.arrests - a.arrests)
          .slice(0, 3)
      : board.id === 'approvals'
        ? [...entries]
            .filter((e) => e.approvals > 0)
            .sort((a, b) => b.approvals - a.approvals)
            .slice(0, 3)
        : [...entries]
            .filter((e) => e.giftCoins > 0)
            .sort((a, b) => b.giftCoins - a.giftCoins)
            .slice(0, 3);

  return (
    <aside
      aria-label="Papan Peringkat Penonton"
      className="pointer-events-auto hidden sm:block absolute right-3 top-[66px] z-10 w-[238px] rounded-md bg-[#121016]/88 border border-[#e5a93c]/25 px-3 py-2 shadow-xl"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[#e5a93c] shrink-0" />
          <span className="text-xs font-semibold text-[#e5a93c] truncate">
            {board.title}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {BOARDS.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBoardIdx(i)}
              aria-label={`Tampilkan ${b.title}`}
              className={`h-1.5 rounded-full transition-all ${
                i === boardIdx ? 'w-3.5 bg-[#e5a93c]' : 'w-1.5 bg-white/25 hover:bg-white/45'
              }`}
            />
          ))}
        </div>
      </div>

      {topList.length === 0 ? (
        <div className="py-2 text-xs text-[#a89e92] flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 opacity-60 shrink-0" />
          <span>Belum ada catatan di papan ini.</span>
        </div>
      ) : (
        <ul className="mt-1.5 space-y-1">
          {topList.map((row, idx) => (
            <li
              key={row.username}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="text-[#f4ece0] truncate">
                <span className="font-mono text-[#e5a93c] mr-1.5">{idx + 1}.</span>
                @{row.username}
              </span>
              <span className="font-mono tabular-nums text-[#c9bfb2] shrink-0">
                {board.id === 'arrests'
                  ? `${row.arrests} sel`
                  : board.id === 'approvals'
                    ? `${row.approvals}x`
                    : `${row.giftCoins} koin`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
};
