const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Ensure our bundled .wav assets are picked up by Metro.
if (!config.resolver.assetExts.includes("wav")) {
  config.resolver.assetExts.push("wav");
}

module.exports = config;
