import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = fileURLToPath(new URL('../', import.meta.url));
const tasks = process.argv.slice(2);
const project = tasks[0] === '--admin' ? (tasks.shift(), 'android-admin') : 'android';
const androidDir = path.join(frontendDir, project);
if (!tasks.length) tasks.push('assembleDebug');
const supported = new Set(['assembleDebug', 'assembleRelease', 'bundleRelease']);
if (tasks.some(task => !supported.has(task))) throw new Error('Unsupported Android build task.');
const gradlew = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');

if (!existsSync(gradlew)) {
  console.error('Android Gradle wrapper not found. Run `npm run cap:sync` first.');
  process.exit(1);
}

const javaExecutable = process.platform === 'win32' ? 'java.exe' : 'java';
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', javaExecutable) : javaExecutable;
const javaCheck = spawnSync(java, ['-version'], { stdio: 'ignore' });
const sdkPath = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
const hasSdk = Boolean(sdkPath && existsSync(sdkPath));

if (javaCheck.status !== 0 || !hasSdk) {
  console.error('Android build prerequisites are incomplete on this machine:');
  if (javaCheck.status !== 0) console.error(' - Missing JDK 17+ (`java` not found in PATH / JAVA_HOME).');
  if (!hasSdk) console.error(` - Missing Android SDK (checked ANDROID_HOME / ANDROID_SDK_ROOT / ${sdkPath}).`);
  console.error('\nInstall Android Studio + JDK 17+ (see ANDROID_APP_GUIDE.md), then re-run this script.');
  process.exit(1);
}

if (tasks.includes('assembleRelease') || tasks.includes('bundleRelease')) {
  const props = path.join(androidDir, 'keystore.properties');
  if (!existsSync(props)) {
    throw new Error(`Configure Frontend/${project}/keystore.properties before building a signed release.`);
  }
}

const result = spawnSync(gradlew, [...tasks, '--no-daemon'], {
  cwd: androidDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.status === 0) {
  const outputs = {
    assembleDebug: path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
    assembleRelease: path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
    bundleRelease: path.join(androidDir, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab'),
  };
  for (const task of tasks) if (existsSync(outputs[task])) {
    console.log(`\nBuilt Android artifact: ${outputs[task]}`);
  }
}

process.exit(result.status ?? 1);
