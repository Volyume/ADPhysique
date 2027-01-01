// Internal builds opt in independently. No automatic network calls.
export const reviewFlags = {
  summary: process.env.EXPO_PUBLIC_WEEKLY_EXPLANATION === '1',
  suggestions: process.env.EXPO_PUBLIC_WEEKLY_SUGGESTIONS === '1',
  typed: process.env.EXPO_PUBLIC_WEEKLY_QUESTIONS === '1',
  compose: process.env.EXPO_PUBLIC_WEEKLY_COMPOSE === '1',
  interpret: process.env.EXPO_PUBLIC_WEEKLY_INTERPRET === '1',
};
export const reviewing = reviewFlags.summary || reviewFlags.suggestions || reviewFlags.typed;
