const FALLBACK_MESSAGE =
  "Something went wrong. Please try again.";

export const friendlyErrorMessage = (error, fallback = FALLBACK_MESSAGE) => {
  if (!error) return fallback;

  const message = typeof error === "string" ? error : error.message;

  if (!message) return fallback;

  if (
    message === "Failed to fetch" ||
    message === "NetworkError when attempting to fetch resource." ||
    message === "Load failed"
  ) {
    return "We could not reach the server. Make sure the API is running (npm run dev) and try again.";
  }

  return message;
};
