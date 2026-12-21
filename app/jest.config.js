module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '^react-native$': '<rootDir>/__mocks__/react-native.ts',
    '^react-native-safe-area-context$': '<rootDir>/__mocks__/safe-area.ts',
    '^expo-linking$': '<rootDir>/__mocks__/expo-linking.ts',
    '^expo-status-bar$': '<rootDir>/__mocks__/expo-status-bar.ts',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          esModuleInterop: true,
          strict: true,
          types: ['jest'],
        },
      },
    ],
  },
};
