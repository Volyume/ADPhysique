// Stub for `expo-clipboard` (pulls expo-modules-core, which crashes in the node
// test env). Mapped in via package.json jest.moduleNameMapper.
module.exports = {
  setStringAsync: jest.fn().mockResolvedValue(true),
};
