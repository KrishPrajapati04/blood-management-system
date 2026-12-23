export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function validateRegistration(values) {
  const errors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();

  if (!name) errors.name = "Please enter your full name.";
  else if (name.length < 2 || name.length > 80) errors.name = "Use 2 to 80 characters for your name.";

  if (!email) errors.email = "Please enter your email address.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";

  if (!phone) errors.phone = "Please enter your phone number.";
  else if (!/^\+?[0-9()\-\s]{7,20}$/.test(phone)) errors.phone = "Enter a valid phone number.";

  if (!values.bloodGroup) errors.bloodGroup = "Please select your blood group.";
  else if (!BLOOD_GROUPS.includes(values.bloodGroup)) errors.bloodGroup = "Select a valid blood group.";

  if (!values.password) errors.password = "Please enter a password.";
  else if (values.password.length < 8 || values.password.length > 72) errors.password = "Use 8 to 72 characters for your password.";

  if (!values.confirmPassword) errors.confirmPassword = "Please confirm your password.";
  else if (values.confirmPassword !== values.password) errors.confirmPassword = "Passwords do not match.";

  return errors;
}
