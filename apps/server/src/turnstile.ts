/** Stands in for a solved check. Anyone can read it in the source. */
export const TEST_TOKEN = "test-turnstile-token";

/**
 * Verifies a Cloudflare Turnstile token using Cloudflare's siteverify API.
 */
export async function verifyTurnstile(
  token: string,
  secret: string,
  remoteIp?: string,
  enforce = false
): Promise<boolean> {
  if (token === TEST_TOKEN) {
    return !enforce;
  }
  // Development bypass, chosen by whoever sets the secret.
  if (secret.startsWith("mock-")) {
    return true;
  }

  const formData = new FormData();
  formData.append("secret", secret);
  formData.append("response", token);
  if (remoteIp) {
    formData.append("remoteip", remoteIp);
  }

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: formData,
      }
    );
    if (!res.ok) {
      return false;
    }
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
