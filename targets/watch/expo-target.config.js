/*
 * The Apple Watch app: a native SwiftUI target, generated into ios/ by @bacons/apple-targets
 * at prebuild. Edit the Swift files here, never the generated Xcode project.
 * Changes to this file need `npx expo prebuild -p ios --clean`.
 */
const fs = require('fs');
const path = require('path');

/*
 * The iPhone app's fonts, copied from node_modules into Fonts/ (git-ignored) so the watch app
 * bundles the same files. Listed in Info.plist under UIAppFonts.
 */
const FONTS = [
  '@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf',
  '@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf',
  '@expo-google-fonts/bricolage-grotesque/700Bold/BricolageGrotesque_700Bold.ttf',
];
const fontsDir = path.join(__dirname, 'Fonts');
fs.mkdirSync(fontsDir, { recursive: true });
for (const font of FONTS) {
  fs.copyFileSync(require.resolve(font), path.join(fontsDir, path.basename(font)));
}

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'watch',
  name: 'HabitsWatch',
  displayName: config.name,
  // com.arnaudetienne.habitudes.watchkitapp: Apple expects the watch app's id under the iPhone app's.
  bundleIdentifier: '.watchkitapp',
  icon: '../../assets/images/icon.png',
  deploymentTarget: '11.0',
  colors: {
    // The app's tint (screen titles): amber. The other tokens are in Theme.swift.
    $accent: '#F0B35A',
  },
});
