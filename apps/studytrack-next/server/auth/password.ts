import "server-only";
import bcrypt from "bcrypt";

const knownBcrypt = /^\$2[aby]\$(?:0[4-9]|1[0-5])\$[./A-Za-z0-9]{53}$/;
// A public, fixed work factor for absent or unsupported credentials.
const dummyHash = "$2b$12$jfNr8ffK2p4cbM2OFlOwoe9eKaUxWtIE2NRO/9gdD4.m3jX/UpDmm";

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  const usable = hash && knownBcrypt.test(hash);
  const candidate = usable ? hash.replace(/^\$2y\$/, "$2b$") : dummyHash;
  const matched = await bcrypt.compare(password, candidate);
  return Boolean(usable && matched);
}

export async function hashPassword(password: string): Promise<string> {
  return (await bcrypt.hash(password, 12)).replace(/^\$2b\$/, "$2y$");
}
