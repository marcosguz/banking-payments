const serverPort = process.env.SERVER_PORT || '8080';

module.exports = {
  '/api/v1': {
    target: `http://127.0.0.1:${serverPort}`,
    secure: false,
    changeOrigin: false,
    logLevel: 'warn',
  },
};
