export async function resolveGeminiApiKey(
  userId: number | undefined,
  managedKey: string | undefined,
  loadUserKey: (userId: number) => Promise<string | null>,
): Promise<string> {
  if (userId !== undefined) {
    // A connection or KMS/database failure must surface. Only the absence of a
    // saved user key permits the managed key to be used.
    const userKey = await loadUserKey(userId);
    if (userKey) return userKey;
  }

  if (managedKey) return managedKey;
  throw new Error('Gemini API key is not configured.');
}

export function creditsForGeneration(hasUserCredential: boolean, standardCost: number): number {
  return hasUserCredential ? 0 : standardCost;
}
