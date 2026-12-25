/**
 * Afinity Security & Cryptographic Utilities
 * Provides CSPRNG salt generation, versioned PBKDF2-SHA256 passcode hashing
 * (with backward-compatible legacy SHA-256 verification), and WebAuthn helpers.
 */

const PBKDF2_PREFIX = 'pbkdf2-sha256:v1:';
export const PBKDF2_DEFAULT_ITERATIONS = 120_000;

function getCryptoObject(): Crypto | null {
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto;
  }
  if (typeof window !== 'undefined' && window.crypto) {
    return window.crypto;
  }
  return null;
}

function getRandomBytes(byteLength: number): Uint8Array<ArrayBuffer> {
  const cryptoObj = getCryptoObject();
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Cryptographically secure random number generation is unavailable in this environment.');
  }
  const bytes = new Uint8Array(new ArrayBuffer(byteLength));
  cryptoObj.getRandomValues(bytes);
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Constant-time string comparison to avoid trivial timing differences.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/**
 * Returns true when a stored passcode hash uses the versioned PBKDF2-SHA256 format.
 */
export function isPbkdf2Hash(storedHash: string): boolean {
  return typeof storedHash === 'string' && storedHash.startsWith(PBKDF2_PREFIX);
}

/**
 * Returns true when a stored legacy hash should be transparently upgraded to PBKDF2-SHA256.
 */
export function needsPasscodeHashUpgrade(storedHash: string): boolean {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const cryptoObj = getCryptoObject();
  if (!cryptoObj?.subtle) return false;
  return !isPbkdf2Hash(storedHash);
}

/**
 * Generate a cryptographically secure random hex salt (fails closed without CSPRNG).
 */
export function generateSalt(length = 16): string {
  if (!Number.isInteger(length) || length < 8 || length > 128) {
    throw new Error('Invalid salt length requested.');
  }
  return bytesToHex(getRandomBytes(length));
}

async function deriveLegacySha256Hash(passcode: string, salt: string): Promise<string> {
  const combined = `${passcode}::afinity_salt::${salt}`;
  const cryptoObj = getCryptoObject();

  if (cryptoObj?.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(combined);
      const hashBuffer = await cryptoObj.subtle.digest('SHA-256', data);
      return bytesToHex(new Uint8Array(hashBuffer));
    } catch {
      // Fall through to pure JS SHA-256 only for legacy verification in non-subtle contexts
    }
  }

  return simpleSha256Fallback(combined);
}

async function derivePbkdf2Sha256Hash(
  passcode: string,
  salt: string,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS
): Promise<string> {
  const cryptoObj = getCryptoObject();
  if (!cryptoObj?.subtle) {
    throw new Error('Web Crypto PBKDF2 is unavailable in this environment.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await cryptoObj.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await cryptoObj.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(`afinity_pbkdf2_v1::${salt}`),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `${PBKDF2_PREFIX}${iterations}:${bytesToHex(new Uint8Array(derivedBits))}`;
}

/**
 * Hash a passcode with a salt using PBKDF2-SHA256 (120,000 iterations) when Web Crypto
 * SubtleCrypto is available; falls back to salted SHA-256 only if SubtleCrypto is unavailable.
 */
export async function hashPasscode(
  passcode: string,
  salt: string,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS
): Promise<string> {
  if (!passcode || !salt) {
    throw new Error('Passcode and salt are required.');
  }
  const cryptoObj = getCryptoObject();
  if (cryptoObj?.subtle) {
    try {
      return await derivePbkdf2Sha256Hash(passcode, salt, iterations);
    } catch {
      // Fall through to legacy SHA-256 if browser blocks SubtleCrypto PBKDF2
    }
  }
  return deriveLegacySha256Hash(passcode, salt);
}

/**
 * Verify an entered passcode against a stored hash (supports PBKDF2-SHA256 v1 and legacy SHA-256).
 */
export async function verifyPasscode(
  inputPasscode: string,
  salt: string,
  storedHash: string
): Promise<boolean> {
  if (!inputPasscode || !salt || !storedHash) return false;

  if (isPbkdf2Hash(storedHash)) {
    const parts = storedHash.slice(PBKDF2_PREFIX.length).split(':');
    if (parts.length !== 2) return false;
    const iterations = Number(parts[0]);
    if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 2_000_000) {
      return false;
    }
    try {
      const computed = await derivePbkdf2Sha256Hash(inputPasscode, salt, iterations);
      return constantTimeEqual(computed, storedHash);
    } catch {
      return false;
    }
  }

  const computedLegacy = await deriveLegacySha256Hash(inputPasscode, salt);
  return constantTimeEqual(computedLegacy, storedHash);
}

/**
 * Check if the current device/browser supports WebAuthn Biometrics safely
 */
export async function checkBiometricsSupport(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    // WebAuthn requires a secure context (HTTPS or localhost)
    if (window.isSecureContext === false) {
      return false;
    }

    if (
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      const available = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      return Boolean(available);
    }
  } catch (err) {
    console.warn('Biometric support check notice:', err);
  }
  return false;
}

/**
 * Get current origin / RP ID for WebAuthn scoping
 */
export function getWebAuthnRpId(): string {
  if (typeof window === 'undefined') return 'localhost';
  return window.location.hostname || 'localhost';
}

/**
 * Retrieve registered credential ID for the current origin/device
 */
export function getRegisteredBiometricCredentialId(savedCredentialId?: string): string | null {
  if (typeof window === 'undefined') return null;
  const rpId = getWebAuthnRpId();
  try {
    // 1. Check origin-scoped storage
    const originCred = localStorage.getItem(`afinity_biometric_cred_${rpId}`);
    if (originCred) return originCred;

    // 2. Check explicitly provided credential ID from user settings if valid
    if (savedCredentialId && typeof savedCredentialId === 'string' && savedCredentialId.trim().length > 0) {
      return savedCredentialId.trim();
    }

    // 3. Fallback check for legacy storage key
    const legacyCred = localStorage.getItem('afinity_biometric_cred_id');
    if (legacyCred) return legacyCred;
  } catch {
    // Storage access blocked or restricted
  }
  return null;
}

/**
 * Check if a valid biometric credential is registered for this device and origin
 */
export function isBiometricCredentialRegistered(savedCredentialId?: string): boolean {
  return Boolean(getRegisteredBiometricCredentialId(savedCredentialId));
}

/**
 * Clear stored biometric credential metadata for this origin
 */
export function clearRegisteredBiometricCredential(): void {
  if (typeof window === 'undefined') return;
  const rpId = getWebAuthnRpId();
  try {
    localStorage.removeItem(`afinity_biometric_cred_${rpId}`);
    localStorage.removeItem('afinity_biometric_cred_id');
  } catch {
    // Storage access fallback
  }
}

/**
 * Helper to encode ArrayBuffer to Base64
 */
export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

/**
 * Helper to decode Base64 to ArrayBuffer
 */
export function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Register a local WebAuthn platform biometric credential for the vault
 */
export async function registerBiometricCredential(): Promise<{
  success: boolean;
  credentialId?: string;
  rpId?: string;
  error?: string;
}> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return { success: false, error: 'WebAuthn passkeys are not supported on this browser' };
  }

  if (window.isSecureContext === false) {
    return { success: false, error: 'Biometric passkeys require a secure connection (HTTPS)' };
  }

  try {
    const challenge = getRandomBytes(32);
    const userId = getRandomBytes(16);

    const rpId = getWebAuthnRpId();

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Afinity Financial Vault',
          id: rpId,
        },
        user: {
          id: userId,
          name: 'afinity_vault_owner',
          displayName: 'Afinity Vault Owner',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },   // ES256
          { type: 'public-key', alg: -257 }, // RS256
          { type: 'public-key', alg: -8 },   // Ed25519
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'preferred',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (credential && credential.rawId) {
      const credIdBase64 = bufferToBase64(credential.rawId);
      try {
        localStorage.setItem(`afinity_biometric_cred_${rpId}`, credIdBase64);
        localStorage.setItem('afinity_biometric_cred_id', credIdBase64);
      } catch {
        // LocalStorage fallback
      }
      return { success: true, credentialId: credIdBase64, rpId };
    }

    return { success: false, error: 'Authenticator did not return a credential' };
  } catch (err: any) {
    console.warn('Biometric credential registration info:', err);
    if (err?.name === 'NotAllowedError') {
      return { success: false, error: 'Biometric registration was cancelled or timed out' };
    }
    if (err?.name === 'InvalidStateError') {
      return { success: false, error: 'A biometric passkey is already registered on this device' };
    }
    if (err?.name === 'SecurityError') {
      return { success: false, error: 'Biometrics blocked by browser or iframe security policy' };
    }
    return { success: false, error: err?.message || 'Failed to initialize biometric hardware' };
  }
}

/**
 * Verify Biometrics using WebAuthn Assertion
 * Safe execution: only calls navigator.credentials.get if a credential has previously been registered.
 */
export async function verifyBiometricsCredential(
  savedCredentialId?: string
): Promise<{ success: boolean; error?: string; noCredential?: boolean }> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
    return {
      success: false,
      error: 'Biometric authentication is not supported on this device/browser',
    };
  }

  // Pre-check: Ensure a credential ID exists for this origin before invoking WebAuthn
  const credId = getRegisteredBiometricCredentialId(savedCredentialId);
  if (!credId) {
    return {
      success: false,
      noCredential: true,
      error:
        'No biometric passkey is registered on this device. Use your 6-digit passcode or set up biometric unlock in Security Settings.',
    };
  }

  try {
    const challenge = getRandomBytes(32);

    const rpId = getWebAuthnRpId();

    const allowCredentials = [
      {
        type: 'public-key' as const,
        id: base64ToBuffer(credId),
        transports: ['internal' as const],
      },
    ];

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId,
        allowCredentials,
        userVerification: 'preferred',
        timeout: 60000,
      },
    });

    if (assertion) {
      return { success: true };
    }
    return { success: false, error: 'Biometric verification did not return assertion' };
  } catch (err: any) {
    console.warn('Biometric assertion attempt:', err);
    if (err?.name === 'NotAllowedError') {
      return { success: false, error: 'Biometric scan was cancelled or timed out' };
    }
    if (err?.name === 'InvalidStateError') {
      return {
        success: false,
        noCredential: true,
        error:
          'No matching passkey found on this device. Use your passcode or re-register biometrics in Settings.',
      };
    }
    if (err?.name === 'SecurityError') {
      return { success: false, error: 'Biometrics restricted by browser security policy' };
    }
    return { success: false, error: err?.message || 'Biometric verification failed' };
  }
}

/**
 * Fallback SHA-256 implementation for environments without WebCrypto subtle
 */
function simpleSha256Fallback(ascii: string): string {
  function rightRotate(value: number, amount: number) {
    return (value >>> amount) | (value << (32 - amount));
  }

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  const lengthProperty = 'length';
  let i = 0, j = 0;
  let result = '';

  const words: number[] = [];
  const asciiBitLength = ascii[lengthProperty] * 8;

  let hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5,
    0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
    0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
    0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
    0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  words[asciiBitLength >> 5] |= 0x80 << (24 - (asciiBitLength % 32));
  words[(((asciiBitLength + 64) >> 9) << 4) + 15] = asciiBitLength;

  for (i = 0; i < ascii[lengthProperty]; i++) {
    const charCode = ascii.charCodeAt(i);
    words[i >> 2] |= charCode << ((3 - (i % 4)) * 8);
  }

  const w: number[] = new Array(64);

  for (let block = 0; block < words.length; block += 16) {
    const oldHash = hash.slice(0);

    for (i = 0; i < 64; i++) {
      if (i < 16) {
        w[i] = words[block + i] | 0;
      } else {
        const gamma0 =
          rightRotate(w[i - 15], 7) ^
          rightRotate(w[i - 15], 18) ^
          (w[i - 15] >>> 3);
        const gamma1 =
          rightRotate(w[i - 2], 17) ^
          rightRotate(w[i - 2], 19) ^
          (w[i - 2] >>> 10);
        w[i] = ((w[i - 16] + gamma0 + w[i - 7] + gamma1) | 0);
      }

      const s1 =
        rightRotate(hash[4], 6) ^
        rightRotate(hash[4], 11) ^
        rightRotate(hash[4], 25);
      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
      const temp1 = (hash[7] + s1 + ch + k[i] + w[i]) | 0;
      const s0 =
        rightRotate(hash[0], 2) ^
        rightRotate(hash[0], 13) ^
        rightRotate(hash[0], 22);
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
      const temp2 = (s0 + maj) | 0;

      hash = [
        (temp1 + temp2) | 0,
        hash[0],
        hash[1],
        hash[2],
        (hash[3] + temp1) | 0,
        hash[4],
        hash[5],
        hash[6],
      ];
    }

    for (j = 0; j < 8; j++) {
      hash[j] = (hash[j] + oldHash[j]) | 0;
    }
  }

  for (i = 0; i < 8; i++) {
    for (j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }

  return result;
}
