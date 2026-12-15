import { useState } from "react";
import { FaHome } from "react-icons/fa";

function Photo({ src, alt, loading, decorative }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return <img src={src} alt={alt} loading={loading} onError={() => setFailed(true)} />;
  }

  return (
    <span className="property-photo-fallback" aria-hidden={decorative || undefined}>
      <FaHome aria-hidden="true" />
      {!decorative && <span>{src ? "Photo unavailable" : "No photos yet"}</span>}
    </span>
  );
}

export function PropertyPhoto({ src, alt, loading = "lazy", decorative = false, className = "" }) {
  return (
    <div className={`property-photo ${className}`}>
      <Photo key={src} src={src} alt={alt} loading={loading} decorative={decorative} />
    </div>
  );
}
