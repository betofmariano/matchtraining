const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const aliases = {
  jspdf: path.resolve(__dirname, 'node_modules/jspdf/dist/jspdf.es.min.js'),
  html2canvas: path.resolve(__dirname, 'node_modules/html2canvas/dist/html2canvas.js'),
  dompurify: path.resolve(__dirname, 'node_modules/dompurify/dist/purify.js'),
  canvg: path.resolve(__dirname, 'node_modules/canvg/lib/umd.js'),
};

const defaultResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const arquivo = aliases[moduleName];

  if (arquivo) {
    return {
      filePath: arquivo,
      type: 'sourceFile',
    };
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
