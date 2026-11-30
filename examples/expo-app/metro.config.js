const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Optional peers (AsyncStorage, expo-localization) are loaded inside try/catch by @generic-translation/react-native.
config.resolver.allowOptionalDependencies = true;

// @generic-translation/* are linked from sibling directories (they are not published yet). Watch it, and resolve every
// import, including its own, from this app's node_modules so there is exactly one React.
config.watchFolders = ["../..", "../../../core", "../../../react"].map((p) => path.resolve(__dirname, p));
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
