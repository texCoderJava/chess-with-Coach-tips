import express from 'express';
import cors from 'cors';
import OpenAI from 'openai';

const PORT = process.env.PORT ? Number(process.env.PORT) : 8787;

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function nowIso() {
  return new Date().toISOString();
}

function safeJsonPreview(value: unknown, maxLen = 800) {
  try {
    const s = JSON.stringify(value);
    if (s.length <= maxLen) return s;
    return s.slice(0, maxLen) + `…(truncated ${s.length - maxLen} chars)`;
  } catch {
    return '[unserializable]';
  }
}

type CoachTipRequestItem = {
  id: string;
  ply: number;
  side: 'White' | 'Black';
  playedSan: string | null;
  evalBeforeCp: number | null;
  evalAfterCp: number | null;
  bestMoveUci: string | null;
  pvLines: Array<{ scoreCpWhite: number; pvUci: string[] }>;
  classification: string | null;
};

app.post('/api/coach-tip', async (req, res) => {
  const start = Date.now();
  const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error(`[${nowIso()}] [${requestId}] /api/coach-tip missing OPENAI_API_KEY`);
      return res.status(500).send('Missing OPENAI_API_KEY');
    }
    const client = new OpenAI({ apiKey });

    const items = (req.body?.items ?? []) as CoachTipRequestItem[];
    if (!Array.isArray(items) || items.length === 0) {
      console.log(
        `[${nowIso()}] [${requestId}] /api/coach-tip empty items; durationMs=${Date.now() - start}`
      );
      return res.json({ items: [] });
    }

    console.log(
      `[${nowIso()}] [${requestId}] /api/coach-tip start items=${items.length} firstItem=${safeJsonPreview(
        items[0]
      )}`
    );

    const system = [
      'You are a chess coach.',
      'You receive engine analysis data (evals and PV lines in UCI).',
      'Return strict JSON only. No markdown.',
      'For each input item, produce:',
      '- coachTip: max 2 sentences, actionable, specific (not generic), grounded in PV.',
      '- whyBullets: array of 1-3 bullets, each <= 90 chars, explaining the mistake and fix.',
      'Do not hallucinate pieces or moves not present in PV.',
    ].join(' ');

    const user = {
      task: 'Generate coaching tips for the following positions/moves.',
      // Avoid excessive logs / sensitive payloads; we still send the full items to the model
      items,
      output_schema: {
        items: [{ id: 'string', coachTip: 'string', whyBullets: ['string'] }],
      },
    };

    console.log(`[${nowIso()}] [${requestId}] calling OpenAI model=gpt-4o-mini`);
    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: JSON.stringify(user) },
      ],
    });
    console.log(
      `[${nowIso()}] [${requestId}] OpenAI ok durationMs=${Date.now() - start} finishReason=${completion.choices?.[0]?.finish_reason}`
    );

    const content = completion.choices[0]?.message?.content || '{"items":[]}';
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error(
        `[${nowIso()}] [${requestId}] JSON parse failed; modelContentPreview=${String(content).slice(
          0,
          500
        )}`
      );
      parsed = { items: [] };
    }

    // Basic shape guard
    const out = Array.isArray(parsed?.items) ? parsed.items : [];
    console.log(
      `[${nowIso()}] [${requestId}] /api/coach-tip done itemsOut=${out.length} durationMs=${Date.now() - start}`
    );
    return res.json({ items: out });
  } catch (e: any) {
    const status = e?.status ?? e?.response?.status;
    const message = e?.message || 'Server error';
    const name = e?.name;
    const stackPreview = typeof e?.stack === 'string' ? e.stack.split('\n').slice(0, 6).join('\n') : '';
    const detailsPreview = safeJsonPreview(e?.response?.data ?? e?.error ?? null);
    console.error(
      `[${nowIso()}] [${requestId}] /api/coach-tip error status=${status ?? 'n/a'} name=${name ?? 'n/a'} msg=${message}\n` +
        (detailsPreview ? `details=${detailsPreview}\n` : '') +
        (stackPreview ? `stack=${stackPreview}\n` : '') +
        `durationMs=${Date.now() - start}`
    );
    return res.status(500).send(e?.message || 'Server error');
  }
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`Coach tip server listening on http://127.0.0.1:${PORT}`);
});


