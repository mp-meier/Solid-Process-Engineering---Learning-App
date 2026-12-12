import { describe, expect, it } from 'vitest';
import { textToSpeech } from '../ui/speech';
import { formatNumber, isWithinTolerance, parseNumeric } from './NumericView';

describe('Zahleneingabe', () => {
  it('akzeptiert Dezimalkomma, Vorzeichen und Zehnerpotenz', () => {
    expect(parseNumeric({ mantissa: '0,02' })).toBeCloseTo(0.02);
    expect(parseNumeric({ mantissa: '-1,5' })).toBeCloseTo(-1.5);
    expect(parseNumeric({ mantissa: '6,5', exponent: '-9' })).toBeCloseTo(6.5e-9);
    expect(parseNumeric({ mantissa: '' })).toBeUndefined();
    expect(parseNumeric({ mantissa: '1,', exponent: '' })).toBeUndefined();
  });
  it('prüft relative Toleranz', () => {
    expect(isWithinTolerance(0.024, 0.02, 0.25)).toBe(true);
    expect(isWithinTolerance(0.026, 0.02, 0.25)).toBe(false);
  });
  it('formatiert kleine Zahlen mit Zehnerpotenz', () => {
    expect(formatNumber(6.5e-9)).toBe('6,5 · 10^-9');
    expect(formatNumber(0.02)).toBe('0,02');
  });
});

describe('Vorlesen', () => {
  it('übersetzt einfache Formeln', () => {
    expect(textToSpeech('Es gilt $r_c \\propto 1/d^2$.')).toContain('proportional zu');
    expect(textToSpeech('$\\frac{\\varepsilon^3}{(1-\\varepsilon)^2}$')).toContain('Epsilon hoch 3 durch');
  });
});
