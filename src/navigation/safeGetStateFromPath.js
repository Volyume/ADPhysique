import { getStateFromPath as getNavigationStateFromPath } from '@react-navigation/native';

// Deep links are attacker-controlled input. React Navigation 6's query parser
// reaches decode-uri-component, whose permissive malformed-input recovery is
// super-linear. Validate and bound the path before handing it to that parser.
const MAX_DEEP_LINK_PATH_LENGTH = 4096;
const MAX_DEEP_LINK_QUERY_LENGTH = 2048;

export function safeGetStateFromPath(path, options) {
  if (typeof path !== 'string' || path.length > MAX_DEEP_LINK_PATH_LENGTH) {
    return undefined;
  }

  // React Navigation decodes the path segments as well as the query, and throws
  // on a malformed escape in either (a link like volyume://c/%E0%A4%A).
  const queryStart = path.indexOf('?');
  if (queryStart !== -1 && path.length - queryStart - 1 > MAX_DEEP_LINK_QUERY_LENGTH) return undefined;
  try {
    decodeURIComponent(path);
  } catch {
    return undefined;
  }

  return getNavigationStateFromPath(path, options);
}
