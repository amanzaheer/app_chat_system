// RFC 5322-compliant email validation regex (adapted from emailregex.com and SO)
// Source reference: https://stackoverflow.com/questions/201323/how-can-i-validate-an-email-address-using-a-regular-expression
// Note: This aims to be robust for client-side validation; server-side should still verify.
// Robust but maintainable email validation. Inspired by RFC 5322 guidance and
// community recommendations. Reference: https://stackoverflow.com/questions/201323/how-can-i-validate-an-email-address-using-a-regular-expression
// Notes:
// - Allows common local-part characters and dotted atoms
// - Requires at least one dot in the domain and a 2+ letter TLD
// - Case-insensitive
export const EMAIL_REGEX =
  /^(?:[a-z0-9_'^&+/=-]+(?:\.[a-z0-9_'^&+/=-]+)*)@(?:[a-z0-9-]+\.)+[a-z]{2,}$/i;

export default EMAIL_REGEX;
