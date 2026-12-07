// Lets the app bundle the backend's route + ETA engine (../backend/src) for offline mode.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders || []), path.resolve(__dirname, '../backend/src')];
module.exports = config;
