export const maskMobileNumber = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 2) return '••••';
  return `${'•'.repeat(Math.max(4, digits.length - 2))}${digits.slice(-2)}`;
};

export const maskEmail = (value) => {
  const [localPart, domain] = String(value || '').split('@');
  if (!localPart || !domain) return value ? '••••' : '';
  return `${localPart[0]}•••@${domain}`;
};
