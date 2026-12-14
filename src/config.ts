export const SITE_HOST = "mc.kenuki.dev";
export const SITE_URL = `https://${SITE_HOST}`;
export const API_URL = `${SITE_URL}/api`;

export const BLUEMAP_URL = `${SITE_URL}/bluemap/`;
export const PROFILE_URL = `${SITE_URL}/profile`;
export const DOWNLOAD_URL = `${SITE_URL}/download`;

export function skinUrlForUuid(uuid: string): string {
  return `${API_URL}/skins/${uuid.replace(/-/g, "")}`;
}
