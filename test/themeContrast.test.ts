import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function luminance(hex: string) {
  const rgb = hex.slice(1).match(/.{2}/g)!.map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((first, second) => second - first);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('dark text, reserved statuses, focus and chart marks have sufficient contrast on dark surfaces', () => {
  const css = readFileSync(new URL('../src/workspace.css', import.meta.url), 'utf8');
  const block = css.match(/:root\[data-color-mode="dark"\]\s*\{([^}]+)\}/)![1];
  const tokens = new Map([...block.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map(match => [match[1], match[2]]));
  for (const surface of ['--surface-page', '--surface-subtle', '--surface-selected']) {
    for (const ink of ['--text-primary', '--text-secondary', '--text-tertiary', '--action-primary',
      '--status-success', '--status-warning', '--status-error', '--status-inactive']) {
      assert.ok(contrast(tokens.get(ink)!, tokens.get(surface)!) >= 4.5, `${ink} on ${surface}`);
    }
    for (const mark of ['--data-fossil', '--data-biogenic', '--data-captured', '--scope-2', '--scope-3', '--focus-ring']) {
      assert.ok(contrast(tokens.get(mark)!, tokens.get(surface)!) >= 3, `${mark} on ${surface}`);
    }
  }
});
