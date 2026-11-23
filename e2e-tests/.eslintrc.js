module.exports = require('@backstage/cli/config/eslint-factory').createConfig(
  __dirname,
  {
    extends: ['plugin:playwright/recommended'],
    rules: {
      'jest/no-standalone-expect': 'off',
      'jest/valid-title': 'off',
      'jest/no-done-callback': 'off',
      'playwright/expect-expect': [
        'warn',
        {
          assertFunctionNames: [
            'expectAccess',
            'expectDocsFor',
            'expectFound',
            'expectDeleteRefused',
            'expectEditRefused',
          ],
        },
      ],
    },
  },
);
