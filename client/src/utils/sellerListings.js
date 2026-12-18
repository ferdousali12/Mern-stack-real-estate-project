export const listingStatusLabels = {
  active: "Live",
  pending: "Pending review",
  draft: "Draft",
  sold: "Sold",
  rented: "Rented",
  archived: "Archived",
};

export function myListingsPath(status) {
  const query = status ? "?" + new URLSearchParams({ listingStatus: status }) : "";
  return "/profile" + query + "#my-listings";
}

export function myListingsReturnPath(path) {
  return typeof path === "string" && /^\/profile(?:\?[^#]*)?#my-listings$/.test(path)
    ? path
    : null;
}
