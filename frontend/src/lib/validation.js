// Client-side form validation matching the backend rules.
export const USM_STUDENT_DOMAIN = '@student.usm.my';
export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 -]{7,20}$/;

export function isUsmStudentEmail(email) {
  return typeof email === 'string' && email.trim().toLowerCase().endsWith(USM_STUDENT_DOMAIN);
}

export function validateLogin({ email, password }) {
  const errors = {};
  const trimmedEmail = (email || '').trim();

  if (!trimmedEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Please enter your password.';
  }

  return errors;
}

export function validateRegistration({ fullName, email, password, confirmPassword, role }) {
  const errors = {};
  const trimmedName = (fullName || '').trim();
  const trimmedEmail = (email || '').trim();

  if (!role || !['student', 'vendor'].includes(role)) {
    errors.role = 'Please choose Student or Vendor.';
  }

  if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (trimmedName.length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer.';
  }

  if (!trimmedEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'Password must include both letters and numbers.';
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateProfileUpdate({ fullName, phone }) {
  const errors = {};
  const trimmedName = (fullName || '').trim();
  const trimmedPhone = (phone || '').trim();

  if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (trimmedName.length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer.';
  }

  if (trimmedPhone && !PHONE_PATTERN.test(trimmedPhone)) {
    errors.phone = 'Enter a valid phone number, e.g. +60 12-345 6789';
  }

  return errors;
}
