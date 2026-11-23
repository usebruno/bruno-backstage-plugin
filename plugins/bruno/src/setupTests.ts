import '@testing-library/jest-dom';

jest.mock('@backstage/frontend-plugin-api', () =>
  jest.requireActual('./components/testUtils').frontendPluginApiMock(),
);
