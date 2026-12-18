export class ByokKeyRequiredError extends Error {
  constructor(message = 'No personal AI provider key connected. Connect a provider API key in Settings -> AI Connections to run this feature.') {
    super(message);
    this.name = 'ByokKeyRequiredError';
  }
}

/**
 * Strict BYOK key resolver: NEVER falls back to any server/platform key.
 * If loading the user's encrypted credential fails (e.g. encryption misconfiguration),
 * that error surfaces directly. If the user simply has no saved key, fails closed.
 */
export async function resolveGeminiApiKey(
  userId: number | undefined,
  loadUserKey: (userId: number) => Promise<string | null>,
): Promise<string> {
  if (userId === undefined) {
    throw new ByokKeyRequiredError('Sign in and connect your own Gemini API key to continue.');
  }

  const userKey = await loadUserKey(userId);
  if (userKey && userKey.trim().length > 0) {
    return userKey;
  }

  throw new ByokKeyRequiredError(
    'No Google Gemini API key connected. Open AI Connections to save your own Gemini key.',
  );
}
