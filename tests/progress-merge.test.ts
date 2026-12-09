import { describe, expect, it } from 'vitest';
import { mergeProgress, type Progress } from '@domain/progress-merge';

const base: Progress = { best: {}, wallet: 0, owned: [], decor: [], mode: 'normal', name: '', cookbook: {} };

describe('progress saved on two devices', () => {
  it('keeps the best stars and every item from both, and the latest wallet', () => {
    const phone: Progress = { ...base, best: { 1: 3, 2: 1 }, wallet: 40, decor: ['plant'] };
    const tablet: Progress = { ...base, best: { 2: 3, 3: 2 }, wallet: 90, owned: ['fast-grill'], decor: ['plant', 'rug'] };
    expect(mergeProgress(phone, tablet)).toEqual({ ...base, best: { 1: 3, 2: 3, 3: 2 }, wallet: 40, owned: ['fast-grill'], decor: ['plant', 'rug'] });
  });
});
