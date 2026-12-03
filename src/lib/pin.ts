import { timingSafeEqual } from "crypto";

export function getConfiguredPin(): string | null {
  const raw = process.env.APP_PIN;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isPinRequired(): boolean {
  return getConfiguredPin() !== null;
}

export function verifyPin(providedPin: string | null | undefined): boolean {
  const configured = getConfiguredPin();
  if (!configured) return true;
  if (!providedPin) return false;

  const expectedBuf = Buffer.from(configured, "utf8");
  const actualBuf = Buffer.from(providedPin.trim(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, actualBuf);
}
