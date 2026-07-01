/**
 * seed.ts — insert a small demo dataset so the dashboard has something to show
 * before any mobile sync. Run: `npm run seed` (from backend/).
 *
 * Deliberately tiny and clearly illustrative — not real surveillance data.
 */

import { randomUUID } from 'node:crypto';
import type { Case, WaterReport } from '@jalrakshak/shared';
import { initSchema } from './db/database.js';
import { caseRepository } from './repositories/caseRepository.js';
import { waterRepository } from './repositories/waterRepository.js';

initSchema();

const REPORTER = 'seed-asha-001';

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString();
}

// A district trending toward risk: recent cases + a contaminated water source.
const cases: Case[] = [1, 2, 3, 4, 6, 8].map((d, i) => ({
  id: `seed-case-${i}`,
  patientAgeBand: i % 2 === 0 ? 'under5' : '18-45',
  sex: 'unknown',
  village: 'Demo Village',
  district: 'Cachar',
  symptoms: {
    diarrhea: true,
    vomiting: i % 2 === 0,
    fever: true,
    jaundice: false,
    dehydrationSigns: i % 3 === 0,
  },
  suspectedDisease: 'cholera',
  reportedAt: daysAgo(d),
  reporterId: REPORTER,
  synced: true,
}));

const water: WaterReport[] = [
  {
    id: randomUUID(),
    village: 'Demo Village',
    district: 'Cachar',
    sourceType: 'handpump',
    turbidity: 12,
    ph: 6.8,
    ecoliPresent: true,
    tds: 315,
    observationNotes: 'Water looks murky after rain',
    reportedAt: daysAgo(2),
    reporterId: REPORTER,
    synced: true,
  },
];

for (const c of cases) caseRepository.upsert(c);
for (const w of water) waterRepository.upsert(w);

console.log(`Seeded ${cases.length} cases + ${water.length} water report(s) for Cachar.`);
console.log('Now POST /predict {"district":"Cachar"} or run a /sync to generate risk + alerts.');
