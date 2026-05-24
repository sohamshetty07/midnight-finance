/**
 * Browser-native AES-GCM cryptographic utilities for backup files (British English).
 * Utilises Web Crypto API to derive keys from passcode PINs and encrypt/decrypt JSON payloads.
 */

/**
 * Derives a cryptographic key from a plain text passcode PIN and salt using PBKDF2.
 */
async function deriveKey(passcode: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as any,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a plain text string using AES-GCM with a derived key from the provided passcode.
 * Returns a base64 encoded string containing the salt, IV, and encrypted payload.
 */
export async function encryptData(plainText: string, passcode: string): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('Encryption is only available in browser context.');
  }

  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passcode, salt);

  const encoder = new TextEncoder();
  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as any },
    key,
    encoder.encode(plainText)
  );

  // Combine salt (16 bytes), IV (12 bytes), and ciphertext buffer
  const combinedBuffer = new Uint8Array(salt.length + iv.length + encryptedBuffer.byteLength);
  combinedBuffer.set(salt, 0);
  combinedBuffer.set(iv, salt.length);
  combinedBuffer.set(new Uint8Array(encryptedBuffer), salt.length + iv.length);

  // Convert to binary string, then base64
  let binaryString = '';
  for (let i = 0; i < combinedBuffer.length; i++) {
    binaryString += String.fromCharCode(combinedBuffer[i]);
  }

  return btoa(binaryString);
}

/**
 * Decrypts a base64 encoded payload using the passcode derived key.
 * Throws an error if the passcode is incorrect or the payload is malformed.
 */
export async function decryptData(encryptedBase64: string, passcode: string): Promise<string> {
  if (typeof window === 'undefined') {
    throw new Error('Decryption is only available in browser context.');
  }

  // Convert base64 to binary array
  const binaryString = atob(encryptedBase64);
  const combinedBuffer = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    combinedBuffer[i] = binaryString.charCodeAt(i);
  }

  if (combinedBuffer.length < 28) {
    throw new Error('Invalid backup file payload format.');
  }

  const salt = combinedBuffer.slice(0, 16);
  const iv = combinedBuffer.slice(16, 28);
  const ciphertext = combinedBuffer.slice(28);

  const key = await deriveKey(passcode, salt);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as any },
    key,
    ciphertext
  );

  const decoder = new TextDecoder();
  return decoder.decode(decryptedBuffer);
}
