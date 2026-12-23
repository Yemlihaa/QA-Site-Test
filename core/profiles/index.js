import { OS2_PROFILE } from './os2.js';
import { V5_PROFILE } from './v5.js';

export const PROFILES = { os2: OS2_PROFILE, v5: V5_PROFILE };

export function profileFor(det) {
  if (det?.os2) return OS2_PROFILE;
  if (det?.v5) return V5_PROFILE;
  return null;
}

export function platformName(det) {
  if (det?.os2) return `OS2${det.theme ? ` (${det.theme})` : ''}`;
  if (det?.v5) return `v5${det.theme ? ` (${det.theme})` : ''}`;
  if (det?.v4) return 'v4 (desteklenmiyor)';
  return 'tanınmadı';
}
