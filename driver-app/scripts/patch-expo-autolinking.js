const fs = require('fs');
const path = require('path');

console.log('🔧 [patch-expo-autolinking] Running Expo Autolinking patches...');

// 1. Patch mirrorKotlinInlineModulesCommand.js
const mirrorCommandPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo-modules-autolinking',
  'build',
  'commands',
  'mirrorKotlinInlineModulesCommand.js'
);

if (fs.existsSync(mirrorCommandPath)) {
  let content = fs.readFileSync(mirrorCommandPath, 'utf8');

  // Change requiredOption to option with default '[]'
  content = content.replace(
    /\.requiredOption\('--watched-directories-serialized <watchedDirectories>', 'JSON serialized watched directories array'\)/g,
    ".option('--watched-directories-serialized [watchedDirectories]', 'JSON serialized watched directories array', '[]')"
  );

  // Make JSON.parse safe
  if (!content.includes('// PATCHED FOR WATCHED DIRECTORIES')) {
    content = content.replace(
      /const watchedDirectories = JSON\.parse\(watchedDirectoriesSerialized\);/,
      `// PATCHED FOR WATCHED DIRECTORIES
        let watchedDirectories = [];
        try {
          watchedDirectories = JSON.parse(watchedDirectoriesSerialized || '[]');
        } catch {
          watchedDirectories = [];
        }`
    );
  }

  // Wrap action body to prevent process termination
  if (!content.includes('// PATCHED ERROR HANDLING')) {
    content = content.replace(
      /const \{ kotlinFilesMirrorDirectory/g,
      `// PATCHED ERROR HANDLING\n        try {\n        const { kotlinFilesMirrorDirectory`
    );
    content = content.replace(
      /await Promise\.all\(\[createMirrorStructurePromise, generateInlineModulesListPromise\]\);\s*\}/g,
      `await Promise.all([createMirrorStructurePromise, generateInlineModulesListPromise]);
        } catch (err) {
          console.warn('[patch-expo-autolinking] Handled mirror inline modules gracefully:', err.message);
        }
      }`
    );
  }

  fs.writeFileSync(mirrorCommandPath, content, 'utf8');
  console.log('✅ [patch-expo-autolinking] Patched mirrorKotlinInlineModulesCommand.js successfully');
} else {
  console.log('ℹ️ [patch-expo-autolinking] mirrorKotlinInlineModulesCommand.js not found, skipping JS patch');
}

// 2. Patch ExpoAutolinkingPlugin.kt
const pluginKtPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo-modules-autolinking',
  'android',
  'expo-gradle-plugin',
  'expo-autolinking-plugin',
  'src',
  'main',
  'kotlin',
  'expo',
  'modules',
  'plugin',
  'ExpoAutolinkingPlugin.kt'
);

if (fs.existsSync(pluginKtPath)) {
  let content = fs.readFileSync(pluginKtPath, 'utf8');

  // Replace emptyList<String>() with "[]" so Gradle does not spread empty collection to 0 args
  content = content.replace(
    /val watchedDirectoriesSerialized = project\.findProperty\("expo\.inlineModules\.watchedDirectories"\) \?: emptyList<String>\(\)/g,
    'val watchedDirectoriesSerialized = (project.findProperty("expo.inlineModules.watchedDirectories") as? String) ?: "[]"'
  );

  // Add ignoreExitValue = true
  if (!content.includes('spec.isIgnoreExitValue = true')) {
    content = content.replace(
      /spec\.commandLine\(/g,
      'spec.isIgnoreExitValue = true\n        spec.commandLine('
    );
  }

  fs.writeFileSync(pluginKtPath, content, 'utf8');
  console.log('✅ [patch-expo-autolinking] Patched ExpoAutolinkingPlugin.kt successfully');
} else {
  console.log('ℹ️ [patch-expo-autolinking] ExpoAutolinkingPlugin.kt not found, skipping Kotlin patch');
}
