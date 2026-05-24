module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  moduleNameMapper: {
    '^@quotemate/shared-schemas$': '<rootDir>/../../../packages/shared-schemas/src/index.ts',
    '^@quotemate/utils$': '<rootDir>/../../../packages/utils/src/index.ts',
  },
  testEnvironment: 'node',
};
