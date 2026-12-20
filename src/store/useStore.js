import { create } from 'zustand';
import { detectDeviceTier } from '../hooks/useDeviceDetect';

// Shared mouse/touch position — mutable ref avoids re-renders on every interaction
const sharedMouse = { x: 0, y: 0 };
let listenersAttached = false;

let winWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
let winHeight = typeof window !== 'undefined' ? window.innerHeight : 1080;

function attachInteractionListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  const updateDims = () => {
    winWidth = window.innerWidth || 1920;
    winHeight = window.innerHeight || 1080;
  };
  window.addEventListener('resize', updateDims, { passive: true });
  updateDims();

  // Desktop mouse parallax
  window.addEventListener(
    'mousemove',
    (e) => {
      sharedMouse.x = (e.clientX / winWidth - 0.5) * 2;
      sharedMouse.y = (e.clientY / winHeight - 0.5) * 2;
    },
    { passive: true }
  );

  // Mobile/tablet touch parallax
  let touchDecayAnim = null;
  const startDecay = () => {
    if (touchDecayAnim) cancelAnimationFrame(touchDecayAnim);
    const decay = () => {
      sharedMouse.x *= 0.92;
      sharedMouse.y *= 0.92;
      if (Math.abs(sharedMouse.x) > 0.001 || Math.abs(sharedMouse.y) > 0.001) {
        touchDecayAnim = requestAnimationFrame(decay);
      } else {
        sharedMouse.x = 0;
        sharedMouse.y = 0;
        touchDecayAnim = null;
      }
    };
    touchDecayAnim = requestAnimationFrame(decay);
  };

  window.addEventListener(
    'touchmove',
    (e) => {
      if (touchDecayAnim) {
        cancelAnimationFrame(touchDecayAnim);
        touchDecayAnim = null;
      }
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        sharedMouse.x = (touch.clientX / winWidth - 0.5) * 2;
        sharedMouse.y = (touch.clientY / winHeight - 0.5) * 2;
      }
    },
    { passive: true }
  );

  window.addEventListener('touchend', startDecay, { passive: true });
  window.addEventListener('touchcancel', startDecay, { passive: true });
}
attachInteractionListeners();

export { sharedMouse };

const ROLE_THEMES = {
  student: {
    primary: '#00f0ff',
    secondary: '#0088ff',
    glow: 'rgba(0, 240, 255, 0.4)',
    gradient: 'linear-gradient(135deg, #00f0ff, #0088ff)',
  },
  entrepreneur: {
    primary: '#ffb800',
    secondary: '#ff6b00',
    glow: 'rgba(255, 184, 0, 0.4)',
    gradient: 'linear-gradient(135deg, #ffb800, #ff6b00)',
  },
};

function applyRoleTheme(role) {
  if (typeof document === 'undefined') return;
  const theme = ROLE_THEMES[role];
  if (!theme) return;
  const root = document.documentElement;
  root.style.setProperty('--color-accent-primary', theme.primary);
  root.style.setProperty('--color-accent-secondary', theme.secondary);
  root.style.setProperty('--color-accent-glow', theme.glow);
  root.style.setProperty('--color-accent-gradient', theme.gradient);
}

// Safe storage helpers that gracefully handle restricted or disabled localStorage
const isValidRole = (role) => role === 'student' || role === 'entrepreneur';

const getStoredRole = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = window.localStorage.getItem('portfolio-role');
      return isValidRole(stored) ? stored : null;
    }
  } catch {
    // Graceful fallback if localStorage is blocked
  }
  return null;
};

const setStoredRole = (role) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('portfolio-role', role);
    }
  } catch {
    // Graceful fallback if localStorage is blocked
  }
};

const removeStoredRole = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('portfolio-role');
    }
  } catch {
    // Graceful fallback if localStorage is blocked
  }
};

function applyDeviceTierAttr(tier) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.deviceTier = tier;
}

const initialDeviceTier = detectDeviceTier();
applyDeviceTierAttr(initialDeviceTier);

const initialRole = getStoredRole();
if (initialRole) {
  applyRoleTheme(initialRole);
}

const useStore = create((set, get) => ({
  selectedRole: initialRole,
  recentSwitchRole: null, // Role just switched from (powers smooth arrival in RoleSelection)
  setSelectedRole: (role) => {
    if (!isValidRole(role)) return;
    setStoredRole(role);
    applyRoleTheme(role);
    set({ selectedRole: role, recentSwitchRole: null });
  },

  // Smooth outcoming transition when switching path
  isSwitchingPath: false,
  switchPath: () => {
    const currentRole = get().selectedRole;
    if (get().isSwitchingPath) return;
    set({
      isSwitchingPath: true,
      recentSwitchRole: currentRole,
    });

    setTimeout(() => {
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      removeStoredRole();
      set({ selectedRole: null, isSwitchingPath: false });

      // Keep recentSwitchRole active for 450ms so arrival in RoleSelection settles smoothly
      setTimeout(() => {
        set({ recentSwitchRole: null });
      }, 450);
    }, 380);
  },

  // Hardware-detected ceiling and runtime adaptive tier ('high' | 'medium' | 'low')
  initialDeviceTier,
  deviceTier: initialDeviceTier,
  setDeviceTier: (tier) => {
    applyDeviceTierAttr(tier);
    set({ deviceTier: tier });
  },

  // Transition state (for portal warp effect entering a role)
  isTransitioning: false,
  transitionRole: null,
  setTransitioning: (transitioning, role = null) =>
    set({ isTransitioning: transitioning, transitionRole: role }),
}));

export default useStore;
