import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const { standaloneLaunchScheme } = createRequire(import.meta.url)('../../plugins/withStandaloneIos.cjs') as { standaloneLaunchScheme: (xml: string) => string };

test('native scheme: Xcode Run embeds the game without changing test/debug settings', () => {
  const source = '<Scheme><TestAction buildConfiguration="Debug"/><LaunchAction\n buildConfiguration = "Debug"\n launchStyle="0"></LaunchAction><ArchiveAction buildConfiguration="Release"/></Scheme>';
  const result = standaloneLaunchScheme(source);
  assert.match(result, /TestAction buildConfiguration="Debug"/);
  assert.match(result, /LaunchAction\s+buildConfiguration = "Release"/);
  assert.match(result, /ArchiveAction buildConfiguration="Release"/);
  assert.equal(standaloneLaunchScheme(result), result);
});

test('native scheme: missing Run configuration fails instead of producing a broken project', () => {
  assert.throws(() => standaloneLaunchScheme('<Scheme/>'), /Run configuration/);
});
