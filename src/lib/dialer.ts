export function formatTelUri(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, '')}`;
}

function fallbackCopy(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function copyPhoneAndDial(phone: string): void {
  const clean = phone.trim();
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(clean).catch(() => {
      fallbackCopy(clean);
    });
    return;
  }
  fallbackCopy(clean);
}
