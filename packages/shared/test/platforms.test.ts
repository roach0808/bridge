import { describe, expect, it } from 'vitest';
import { platformNameMatches } from '../src';

describe('platformNameMatches: finding a platform by name', () => {
  it('matches any part of the name, whatever the case', () => {
    expect(platformNameMatches('AlphaSights', 'alpha')).toBe(true);
    expect(platformNameMatches('AlphaSights', 'SIGHTS')).toBe(true);
    expect(platformNameMatches('AlphaSense / Tegus', 'tegus')).toBe(true);
    expect(platformNameMatches('VISASQ / Coleman Research', 'coleman')).toBe(true);
  });

  it('ignores spaces and punctuation on either side', () => {
    expect(platformNameMatches('Third Bridge', 'thirdbridge')).toBe(true);
    expect(platformNameMatches('Third Bridge', 'third-bridge')).toBe(true);
    expect(platformNameMatches('ThirdBridge', 'third bridge')).toBe(true);
    expect(platformNameMatches('A.Team', 'ateam')).toBe(true);
    expect(platformNameMatches('High5', 'high 5')).toBe(true);
  });

  it('leaves out names that do not contain what was typed', () => {
    expect(platformNameMatches('GLG', 'gl g x')).toBe(false);
    expect(platformNameMatches('Guidepoint', 'glg')).toBe(false);
  });

  it('matches everything while nothing (or only punctuation) is typed', () => {
    expect(platformNameMatches('GLG', '')).toBe(true);
    expect(platformNameMatches('GLG', '  ')).toBe(true);
    expect(platformNameMatches('GLG', ' / ')).toBe(true);
  });
});
