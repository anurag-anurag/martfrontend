export function usePWAInstall() {
  // Let the browser manage its native install affordance without calling beforeinstallprompt.preventDefault().
  return {
    canInstall: false,
    promptInstall: async () => false,
  };
}
