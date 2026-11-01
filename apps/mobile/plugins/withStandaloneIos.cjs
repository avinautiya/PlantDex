const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

/** Xcode's ordinary Run action embeds the game, matching an installed app. */
function standaloneLaunchScheme(xml) {
  const launch = /(<LaunchAction\b[^>]*\bbuildConfiguration\s*=\s*)"[^"]*"/;
  if (!launch.test(xml)) throw new Error('PlantDex could not find the Xcode Run configuration.');
  return xml.replace(launch, '$1"Release"');
}

module.exports = function withStandaloneIos(config) {
  return withDangerousMod(config, ['ios', async (mod) => {
    const root = mod.modRequest.platformProjectRoot;
    const projects = (await fs.readdir(root)).filter((name) => name.endsWith('.xcodeproj'));
    if (projects.length !== 1) throw new Error('PlantDex expects one iOS app project.');
    const name = path.basename(projects[0], '.xcodeproj');
    const scheme = path.join(root, projects[0], 'xcshareddata', 'xcschemes', `${name}.xcscheme`);
    const original = await fs.readFile(scheme, 'utf8');
    const updated = standaloneLaunchScheme(original);
    if (updated !== original) await fs.writeFile(scheme, updated);
    return mod;
  }]);
};
module.exports.standaloneLaunchScheme = standaloneLaunchScheme;
