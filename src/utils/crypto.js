import CryptoJS from "crypto-js";

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY;

console.log("ENCRYPTION KEY =", ENCRYPTION_KEY);

export function encrypt(text) {
  if (typeof text !== "string") {
    return "";
  }

  return CryptoJS.AES.encrypt(text, ENCRYPTION_KEY).toString();
}

export function decrypt(ciphertext) {
  if (!ciphertext || typeof ciphertext !== "string") {
    return "";
  }

  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);

    return decrypted ? decrypted : "[Unable to decrypt]";
  } catch (error) {
    return "";
  }
}