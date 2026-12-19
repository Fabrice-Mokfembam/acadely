export function normalizePhone(value: string) {
  const compact = value.trim().replace(/[\s()-]/g, '');
  const international = /^[0-9]{9}$/.test(compact) ? `+237${compact}` : compact;
  return /^\+[1-9][0-9]{7,14}$/.test(international) ? international : null;
}

export function loginCredentials(identifier: string, password: string) {
  const value = identifier.trim();
  if (/^\S+@\S+\.\S+$/.test(value)) return {email:value,password};
  const phone = normalizePhone(value);
  if (phone) return {phone,password};
  throw Error('Enter a valid email address or phone number, e.g. +237676178054.');
}
