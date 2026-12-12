export const PROVIDER_CATEGORIES = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  painting: "Painting",
  cleaning: "Cleaning",
  carpentry: "Carpentry",
  hvac: "Heating and cooling",
  moving: "Moving",
  other: "Other",
};

export const providerCategoryLabels = (categories = []) =>
  categories.map((category) => PROVIDER_CATEGORIES[category] || category).join(", ");
