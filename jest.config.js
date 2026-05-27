module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.js', '**/*.test.js'],
  collectCoverageFrom: [
    'miniprogram/utils/**/*.js',
    'cloudfunctions/**/lib/**/*.js',
    '!**/*.test.js'
  ]
};
