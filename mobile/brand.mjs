/**
 * Turns the project that `cap add android` generates into this app:
 * icon, splash colour, permissions, version and signing.
 * Runs in the root of the project, right after `npx cap add android`.
 */
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const main = 'android/app/src/main';
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const build = Number(process.env.GITHUB_RUN_NUMBER ?? 1);

/** Replaces text, and stops the build if a new Capacitor version has moved it. */
async function patch(file, pairs) {
  let text = await readFile(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!text.includes(from)) throw new Error(`${file} does not contain: ${from}`);
    text = text.replace(from, () => to);
  }
  await writeFile(file, text);
}

await patch(`${main}/AndroidManifest.xml`, [
  ['<manifest xmlns:android="http://schemas.android.com/apk/res/android"', '<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools"'],
  // Everything is inside the app, so it does not even ask for the internet.
  ['<uses-permission android:name="android.permission.INTERNET" />', '<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />\n    <uses-permission android:name="android.permission.VIBRATE" />'],
]);

await patch('android/app/build.gradle', [
  ['versionCode 1\n', `versionCode ${build}\n`],
  ['versionName "1.0"', `versionName "${version}"`],
  [
    '    buildTypes {\n        release {\n            minifyEnabled true',
    `    signingConfigs {
        quix {
            storeFile file(System.getenv('KEYSTORE_FILE') ?: '../../mobile/testing.keystore')
            storePassword System.getenv('KEYSTORE_PASSWORD') ?: 'quixquix'
            keyAlias System.getenv('KEY_ALIAS') ?: 'quix'
            keyPassword System.getenv('KEY_PASSWORD') ?: 'quixquix'
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.quix
            minifyEnabled false`,
  ],
]);

await patch(`${main}/res/values/styles.xml`, [
  [
    '<item name="android:background">@drawable/splash</item>',
    `<item name="windowSplashScreenBackground">#1747a6</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/quix_icon</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`,
  ],
  // Older phones show the window behind the status bar. White would look like a mistake.
  ['<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">@color/mat</item>'],
]);
await patch(`${main}/res/values/ic_launcher_background.xml`, [['#FFFFFF', '#1747a6']]);
await writeFile(`${main}/res/values/colors.xml`, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="mat">#c5dcf2</color>\n</resources>\n');

// The gold ring from public/icon.svg, in the safe zone of an adaptive icon. Its trace runs off the edge.
const vector = (tail) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <group android:scaleX="1.3" android:scaleY="1.3" android:translateX="13.6" android:translateY="13.6">
        <path android:strokeColor="#e6b450" android:strokeWidth="7" android:strokeLineJoin="round" android:pathData="M38,38l10,10h${tail}" />
        <path android:fillColor="#0f3683" android:strokeColor="#e6b450" android:strokeWidth="7" android:pathData="M29,14.5a14.5,14.5 0 1 1 0,29a14.5,14.5 0 1 1 0,-29z" />
        <path android:fillColor="#35d08a" android:pathData="M29,24.5a4.5,4.5 0 1 1 0,9a4.5,4.5 0 1 1 0,-9z" />
    </group>
</vector>
`;
await writeFile(`${main}/res/drawable/quix_icon.xml`, vector(30));

const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/quix_icon" />
</adaptive-icon>
`;
for (const name of ['ic_launcher', 'ic_launcher_round']) await writeFile(`${main}/res/mipmap-anydpi-v26/${name}.xml`, adaptive);

// The generated pictures are Capacitor's own logo. Android 8 and later only use the icon above.
for (const folder of await readdir(`${main}/res`)) {
  if (/^mipmap-(m|h|xh|xxh|xxxh)dpi$/.test(folder)) await rm(join(main, 'res', folder), { recursive: true });
  if (folder.startsWith('drawable')) {
    for (const f of await readdir(join(main, 'res', folder))) if (f === 'splash.png' || f.startsWith('ic_launcher')) await rm(join(main, 'res', folder, f));
  }
}
// Only for the test on a virtual phone: lets a script look inside the running app.
if (process.env.TRY === 'true') {
  const file = `${main}/assets/capacitor.config.json`;
  const config = JSON.parse(await readFile(file, 'utf8'));
  await writeFile(file, JSON.stringify({ ...config, android: { ...config.android, webContentsDebuggingEnabled: true } }));
}
console.log(`Android project is ready: version ${version}, build ${build}`);
