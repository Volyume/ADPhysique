// Shared Jest stub for @react-native-community/netinfo (LOC-852). The real
// module loads in Jest but has no native interface, so NetInfo.getCurrentState
// is missing and the redesigned Today's useIsOffline listener rejects. This is
// an always-online connection with the calls the app makes. A suite that needs
// another state calls jest.mock('@react-native-community/netinfo', ...) itself;
// that call wins over this mapping.
const online = {
  type: 'wifi',
  isConnected: true,
  isInternetReachable: true,
  details: { isConnectionExpensive: false },
};

const NetInfo = {
  addEventListener: () => () => {},
  fetch: async () => online,
  refresh: async () => online,
  getCurrentState: () => online,
  configure: () => {},
};

module.exports = {
  __esModule: true,
  default: NetInfo,
  ...NetInfo,
  useNetInfo: () => online,
  NetInfoStateType: {
    unknown: 'unknown', none: 'none', cellular: 'cellular', wifi: 'wifi',
    bluetooth: 'bluetooth', ethernet: 'ethernet', wimax: 'wimax', vpn: 'vpn', other: 'other',
  },
};
