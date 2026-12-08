import { describe, expect, it } from 'vitest';
import { LAB_IDS } from './types';

describe('types', () => {
  it('tem 6 labs', () => expect(LAB_IDS).toHaveLength(6));
});
