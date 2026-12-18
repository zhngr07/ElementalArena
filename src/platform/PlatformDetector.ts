import type { GraphicsQuality, TouchControlMode } from '../core/types.ts';

export type DetectedPlatform = 'desktop' | 'android' | 'ios' | 'mobile_web';

export interface PlatformInfo {
  platform: DetectedPlatform;
  isMobile: boolean;
  hasTouch: boolean;
  isLandscape: boolean;
  isNativeCapacitor: boolean;
  recommendedQuality: GraphicsQuality;
  recommendedResolutionScale: 0.75 | 1.0 | 1.25 | 1.5;
}

export function detectPlatform(env?: {
  userAgent?: string;
  maxTouchPoints?: number;
  width?: number;
  height?: number;
  hardwareConcurrency?: number;
  deviceMemory?: number;
  hasCapacitor?: boolean;
}): PlatformInfo {
  const ua = env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const maxTouch =
    env?.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const width = env?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 1280);
  const height = env?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 720);
  const cores =
    env?.hardwareConcurrency ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4);
  const mem =
    env?.deviceMemory ??
    (typeof navigator !== 'undefined'
      ? ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4)
      : 4);
  const isNativeCapacitor =
    env?.hasCapacitor ??
    (typeof window !== 'undefined' &&
      Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()));

  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1);
  const hasTouch =
    maxTouch > 0 ||
    (typeof window !== 'undefined' &&
      ('ontouchstart' in window ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)));

  const isMobileUa = isAndroid || isIOS || /Mobile|Tablet|Silk|Kindle/i.test(ua);
  const isMobile = isMobileUa || (hasTouch && Math.min(width, height) <= 680);

  let platform: DetectedPlatform = 'desktop';
  if (isAndroid) platform = 'android';
  else if (isIOS) platform = 'ios';
  else if (isMobile) platform = 'mobile_web';

  let recommendedQuality: GraphicsQuality = 'high';
  let recommendedResolutionScale: 0.75 | 1.0 | 1.25 | 1.5 = 1.0;

  if (isMobile) {
    if (cores <= 4 || mem <= 3) {
      recommendedQuality = 'low';
      recommendedResolutionScale = 0.75;
    } else if (cores >= 8 && mem >= 6) {
      recommendedQuality = 'medium';
      recommendedResolutionScale = 1.0;
    } else {
      recommendedQuality = 'medium';
      recommendedResolutionScale = 0.75;
    }
  } else if (cores <= 2) {
    recommendedQuality = 'medium';
  }

  return {
    platform,
    isMobile,
    hasTouch,
    isLandscape: width >= height,
    isNativeCapacitor,
    recommendedQuality,
    recommendedResolutionScale,
  };
}

export function shouldShowTouchControls(
  mode: TouchControlMode | undefined,
  info: PlatformInfo,
): boolean {
  if (mode === 'always') return true;
  if (mode === 'off') return false;
  return info.isMobile || info.hasTouch;
}
