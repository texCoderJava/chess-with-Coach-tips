export type CoachTipRequestItem = {
  id: string; // stateIndex
  ply: number;
  side: 'White' | 'Black';
  playedSan: string | null;
  evalBeforeCp: number | null;
  evalAfterCp: number | null;
  bestMoveUci: string | null;
  pvLines: Array<{
    scoreCpWhite: number;
    pvUci: string[];
  }>;
  classification: string | null;
};

export type CoachTipResponseItem = {
  id: string;
  coachTip: string;
  whyBullets: string[];
};

export async function generateCoachTips(
  items: CoachTipRequestItem[]
): Promise<CoachTipResponseItem[]> {
  const resp = await fetch('/api/coach-tip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Coach tip API failed: ${resp.status} ${text}`.trim());
  }

  const data = (await resp.json()) as { items: CoachTipResponseItem[] };
  return data.items || [];
}


