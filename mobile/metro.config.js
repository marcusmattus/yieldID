// Metro config: the app imports the web app's pure TypeScript modules
// (net-rate ranking, policy checks, SIWS message, YieldID record) from ../lib,
// so the phone and the web compute the same numbers from the same code.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedRoot = path.resolve(projectRoot, '../lib');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [sharedRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.extraNodeModules = { '@shared': sharedRoot };
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('@shared/')) {
    return context.resolveRequest(context, path.join(sharedRoot, moduleName.slice('@shared/'.length)), platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
