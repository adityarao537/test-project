import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('frontend', () => {
  it('contains the required frontend greeting', () => {
    const source = readFileSync(new URL('./App.jsx', import.meta.url), 'utf8');
    expect(source).toContain('Hello World');
    expect(source).toContain('from the frontend');
  });
});
