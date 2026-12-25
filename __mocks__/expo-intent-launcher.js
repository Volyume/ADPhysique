// Stub for `expo-intent-launcher` (pulls expo-modules-core, which crashes in the
// node test env). Mapped in via package.json jest.moduleNameMapper.
module.exports = {
  startActivityAsync: jest.fn().mockResolvedValue({ resultCode: -1 }),
};
