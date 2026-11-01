import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const h3Entry = require.resolve('h3-js');

// Metro honours h3-js's browser redirects on native too. Cover the concrete
// redirected files as well as Node entry points; testing require('h3-js') alone
// would miss the variant actually embedded in the iOS/Android application.
for (const browser of [false, true]) for (const format of ['CommonJS', 'ES module'] as const) test(`native H3 ${browser ? 'browser ' : ''}${format}: UTF-8-only TextDecoder loads H3 and produces real geometry`, () => {
  let entry = format === 'CommonJS' ? h3Entry : h3Entry.replace(/\.js$/, '.es.js');
  if (browser) entry = entry.replace(/\/dist\//, '/dist/browser/');
  // A fresh process is essential: H3 is already cached by other game tests.
  // Match React Native's decoder rejection, keeping UTF-8 decoding functional.
  const program = `
    async function verify() {
    const assert = require('node:assert/strict');
    const Decoder = global.TextDecoder;
    const requested = [];
    global.TextDecoder = class NativeUtf8OnlyDecoder {
      constructor(encoding = 'utf-8', options) {
        requested.push(encoding);
        if (!['utf8', 'utf-8'].includes(encoding.toLowerCase())) {
          throw new RangeError('Unknown encoding: ' + encoding);
        }
        this.decoder = new Decoder(encoding, options);
      }
      decode(bytes, options) { return this.decoder.decode(bytes, options); }
    };
    const decoderBeforeImport = global.TextDecoder;
    const h3 = ${format === 'CommonJS' ? `require(${JSON.stringify(entry)})` : `await import(${JSON.stringify(pathToFileURL(entry).href)})`};
    assert.equal(global.TextDecoder, decoderBeforeImport, 'H3 must not replace the global decoder');
    assert.ok(requested.includes('utf-16le'), 'exercise the exact native startup failure');
    const cell = h3.latLngToCell(37.775938728915946, -122.41795063018799, 9);
    assert.equal(cell, '8928308280fffff');
    assert.equal(h3.isValidCell(cell), true);
    assert.equal(h3.gridDisk(cell, 1).length, 7);
    const [lat, lng] = h3.cellToLatLng(cell);
    assert.ok(Math.abs(lat - 37.7759) < 0.01 && Math.abs(lng + 122.4179) < 0.01);
    const boundary = h3.cellToBoundary(cell);
    assert.equal(boundary.length, 6);
    assert.ok(boundary.every(point => point.length === 2 && point.every(Number.isFinite)));
    process.stdout.write('native-h3-ok');
    }
    verify().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  const result = spawnSync(process.execPath, ['-e', program], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'native-h3-ok');
});
