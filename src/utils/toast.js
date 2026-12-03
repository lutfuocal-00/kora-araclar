export function showToast(message, tone = 'success') {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(
    new CustomEvent('kora:toast', {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        message,
        tone,
      },
    })
  );
}
