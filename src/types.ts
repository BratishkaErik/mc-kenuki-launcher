export interface LauncherSession {
  accessToken: string;
  uuid: string;
  dashedUuid: string;
  username: string;
  skinUrl: string | null;
  skinModel: string;
  capeUrl: string | null;
  expiresAt: string;
}

export interface LauncherSettings {
  ramMb: number;
  minimizeToTray: boolean;
  themeMode: "auto" | "dark" | "light";
  paletteMode: "auto" | "emerald" | "amber" | "amethyst";
  language: "auto" | "ru" | "en";
  lastLaunchedAt: string | null;
  gameDir: string;
}

export interface SubTaskProgress {
  id: "java" | "game" | "mods" | "launch" | string;
  status: "pending" | "active" | "done" | string;
  detail: string;
}

export interface ActiveWorkerProgress {
  name: string;
  bytesDone: number;
  bytesTotal: number;
}

export interface ProgressEvent {
  stage: string;
  message: string;
  percent: number;
  bytesDone?: number | null;
  bytesTotal?: number | null;
  speedBps?: number | null;
  filesDone?: number | null;
  filesTotal?: number | null;
  tasks?: SubTaskProgress[] | null;
  activeWorkers?: ActiveWorkerProgress[] | null;
}

export interface OnlinePlayer {
  uuid: string;
  username: string;
  ping?: number;
  dimension?: string;
  skinUrl?: string | null;
}

export interface ServerStatus {
  online: boolean;
  playersOnline: number;
  maxPlayers: number;
  tps: number;
  minecraftVersion: string;
  loaderVersion: string;
  players?: OnlinePlayer[];
}

export interface NewsAttachment {
  id: string;
  sortOrder: number;
  mediaType: "IMAGE" | "VIDEO";
  url: string;
  s3Key?: string;
  mimeType: string;
  sizeBytes?: number;
  thumbnailUrl?: string | null;
  thumbnailS3Key?: string | null;
  isPrimary?: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  contentMd?: string;
  isPinned?: boolean;
  publishedAt: string;
  url?: string | null;
  primaryAttachment?: NewsAttachment | null;
  attachments?: NewsAttachment[];
}

export interface LauncherUpdateInfo {
  version: string;
  filename: string;
  url: string;
  sha256?: string | null;
}

export interface CrashDiagnosis {
  code: string;
  actionKind: "increase_ram" | "verify_files" | "open_logs" | "copy_report";
  exitCode: number;
  snippet: string;
}
