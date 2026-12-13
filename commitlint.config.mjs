export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Agents and CI tools often produce a single long body line; wrapping is
    // cosmetic and the subject still carries the conventional format.
    'body-max-line-length': [0, 'always'],
    'footer-max-line-length': [0, 'always'],
  },
};
