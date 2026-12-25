export function getTierDpr(deviceTier) {
  if (deviceTier === 'low') return 1;
  if (deviceTier === 'medium') return [1, 1.25];
  if (deviceTier === 'high') return [1, 2];
  return 1;
}

let cachedCapabilities = null;

function probeDeviceCapabilities() {
  if (cachedCapabilities) return cachedCapabilities;

  const hardwareConcurrency =
    typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const deviceMemory =
    typeof navigator !== 'undefined' ? navigator.deviceMemory || 4 : 4;
  const isLowEndHardware = hardwareConcurrency <= 2 || deviceMemory <= 2;
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const screenWidth =
    typeof window !== 'undefined' && window.screen ? window.screen.width : 1024;
  const isPhysicalMobile =
    typeof navigator !== 'undefined' &&
    (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) ||
      (navigator.maxTouchPoints > 1 && screenWidth < 768));

  let isSoftwareRenderer = false;
  let isBudgetGpu = false;
  let hasWebGl = typeof document !== 'undefined';

  if (hasWebGl) {
    try {
      const testCanvas = document.createElement('canvas');
      const gl =
        testCanvas.getContext('webgl2') ||
        testCanvas.getContext('webgl') ||
        testCanvas.getContext('experimental-webgl');

      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          const renderer = (
            gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
          ).toLowerCase();
          if (/swiftshader|llvmpipe|software|mesa|microsoft basic render|warp/i.test(renderer)) {
            isSoftwareRenderer = true;
          } else if (
            (!/iris|arc/i.test(renderer) && /intel.*(hd|uhd)\s*graphics/i.test(renderer)) ||
            /mali-(400|450|t6|t7|t8|g31|g51|g52|g57|g68)/i.test(renderer) ||
            /adreno\s*(\(tm\)\s*)?(2|3|4|505|506|508|509|510|512|530|610|612|616|618|619|620)/i.test(
              renderer
            ) ||
            /powervr|virgl/i.test(renderer)
          ) {
            isBudgetGpu = true;
          }
        }

        // Free the temporary context immediately to avoid exhausting WebGL context quota
        const loseContext = gl.getExtension('WEBGL_lose_context');
        if (loseContext) {
          loseContext.loseContext();
        }
      } else {
        hasWebGl = false;
      }
    } catch {
      hasWebGl = false;
    }
  }

  let tier = 'high';
  if (
    !hasWebGl ||
    prefersReducedMotion ||
    isLowEndHardware ||
    isSoftwareRenderer ||
    (isPhysicalMobile && (hardwareConcurrency <= 4 || deviceMemory <= 3))
  ) {
    tier = 'low';
  } else if (isBudgetGpu || isPhysicalMobile) {
    tier = 'medium';
  }

  cachedCapabilities = { tier, hasWebGl };
  return cachedCapabilities;
}

export function isWebGlAvailable() {
  return probeDeviceCapabilities().hasWebGl;
}

export function detectDeviceTier() {
  return probeDeviceCapabilities().tier;
}
