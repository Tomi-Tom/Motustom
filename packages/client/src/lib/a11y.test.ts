// packages/client/src/lib/a11y.test.ts
import { describe, expect, it } from 'vitest';

import { caseLabel } from './a11y.js';

describe('le nom d’une case pour un lecteur d’écran', () => {
  it('dit la lettre et la marque', () => {
    expect(caseLabel('P', 'right')).toBe('P, bien placée');
    expect(caseLabel('L', 'moved')).toBe('L, présente ailleurs');
    expect(caseLabel('A', 'none')).toBe('A, absente');
  });

  it('ne décrit rien pour une case sans lettre', () => {
    expect(caseLabel('', 'none')).toBeUndefined();
  });
});
