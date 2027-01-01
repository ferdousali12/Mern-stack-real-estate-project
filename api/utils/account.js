const accountEmailPattern = /^[^\s@<>,;:"\\()[\]\p{Cc}]+@[^\s@<>,;:"\\()[\]\p{Cc}]+\.[^\s@<>,;:"\\()[\]\p{Cc}]+$/u;

export const normalizeAccountEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

export const isAccountEmail = (email) =>
  email.length <= 254 && accountEmailPattern.test(email);

const accountFields = [
  "_id", "username", "email", "role", "status", "preferredCurrency", "phone",
  "agencyName", "languages", "favorites", "savedSearches", "createdAt", "updatedAt", "__v",
];

export function accountResponse(user) {
  const data = {};
  for (const field of accountFields) data[field] = user.get(field);
  data.role ||= "buyer";
  return data;
}
