const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, '..', 'node_modules', 'expo-notifications', 'build', 'TopicSubscriptionModule.android.js');

if (fs.existsSync(targetFile)) {
  const content = `import { requireOptionalNativeModule } from 'expo-modules-core';
const nativeModule = requireOptionalNativeModule('ExpoTopicSubscriptionModule');
const fallbackModule = {
  addListener: () => {},
  removeListeners: () => {},
  subscribeToTopicAsync: () => Promise.resolve(null),
  unsubscribeFromTopicAsync: () => Promise.resolve(null),
};
export default nativeModule || fallbackModule;
//# sourceMappingURL=TopicSubscriptionModule.android.js.map
`;
  fs.writeFileSync(targetFile, content, 'utf8');
  console.log('✅ [patch-expo-notifications] Patched TopicSubscriptionModule.android.js successfully');
}
