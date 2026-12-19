const normalized = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

function matchesArea(values, location, coversAllWhenEmpty) {
  if (!normalized(location)) return true;
  return values?.length
    ? values.some((value) => normalized(value) === normalized(location))
    : coversAllWhenEmpty;
}

export function providerCoversRequest(profile, request) {
  return Boolean(profile.categories?.includes(request.category)) &&
    matchesArea(profile.serviceAreas, request.city, false) &&
    matchesArea(profile.neighborhoods, request.neighborhood, true);
}

export function exactAreaPatterns(values) {
  return (values || []).map((value) => {
    const escaped = normalized(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("^\\s*" + escaped + "\\s*$", "i");
  });
}

export function requestCoverageQuery(profile) {
  const missing = [null, ""];
  return {
    category: { $in: profile.categories || [] },
    city: { $in: [...missing, ...exactAreaPatterns(profile.serviceAreas)] },
    ...(profile.neighborhoods?.length
      ? { neighborhood: { $in: [...missing, ...exactAreaPatterns(profile.neighborhoods)] } }
      : {}),
  };
}
