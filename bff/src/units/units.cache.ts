import { Inject, Injectable } from '@nestjs/common';

import { TWENTY, type Twenty, type TwentyUnit } from '../twenty/types.js';

const MAX_AGE_MS = 30_000;

// Twenty allows about 100 API calls a minute by default, shared by the whole
// team, so agents browsing units share one copy of the list. Who holds what is
// never cached: it comes from our own database on every request.
@Injectable()
export class UnitsCache {
  private entry: { at: number; units: Promise<TwentyUnit[]> } | null = null;

  constructor(@Inject(TWENTY) private readonly twenty: Twenty) {}

  get(): Promise<TwentyUnit[]> {
    if (this.entry && Date.now() - this.entry.at < MAX_AGE_MS) return this.entry.units;
    const entry = { at: Date.now(), units: this.twenty.listUnits() };
    this.entry = entry;
    entry.units.catch(() => {
      if (this.entry === entry) this.entry = null;
    });
    return entry.units;
  }

  clear() {
    this.entry = null;
  }
}
