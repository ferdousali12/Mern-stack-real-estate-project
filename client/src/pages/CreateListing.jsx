import { useEffect, useRef, useState } from "react";
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowUp,
  FaBuilding,
  FaCheckCircle,
  FaCloudUploadAlt,
  FaCouch,
  FaImage,
  FaInfoCircle,
  FaMoneyBillWave,
  FaParking,
  FaRulerCombined,
  FaStar,
  FaTrash,
} from "react-icons/fa";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { listingStatusLabels, myListingsPath, myListingsReturnPath } from "../utils/sellerListings.js";
import { ListingStatusBadge } from "../components/ListingStatusBadge.jsx";
import { LocationPicker } from "../components/LocationPicker.jsx";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  AREA_UNIT_OPTIONS,
  fromSquareMeters,
  SUPPORTED_CURRENCIES,
  toSquareMeters,
} from "../utils/format.js";

const initialFormData = {
  name: "",
  description: "",
  address: "",
  location: {},
  regularPrice: "",
  rentalDeposit: "",
  rentalAgentFee: "",
  discountPrice: "",
  currency: "USD",
  beds: "1",
  baths: "1",
  areaValue: "",
  areaUnit: "sqm",
  floors: "",
  yearBuilt: "",
  propertyKind: "house",
  furnishing: "unfurnished",
  amenities: "",
  listingStatus: "active",
  rentPeriod: "month",
  furnished: false,
  parking: false,
  type: "rent",
  offer: false,
};

const PROPERTY_KINDS = [
  { value: "house", label: "House" },
  { value: "apartment", label: "Apartment" },
  { value: "villa", label: "Villa" },
  { value: "townhouse", label: "Townhouse" },
  { value: "plot", label: "Plot / Land" },
  { value: "commercial", label: "Commercial" },
  { value: "office", label: "Office" },
  { value: "shop", label: "Shop" },
  { value: "warehouse", label: "Warehouse" },
];

const FURNISHING_OPTIONS = [
  { value: "unfurnished", label: "Unfurnished" },
  { value: "semi", label: "Semi-furnished" },
  { value: "furnished", label: "Furnished" },
];

const RENT_PERIODS = [
  { value: "month", label: "Per month" },
  { value: "week", label: "Per week" },
  { value: "year", label: "Per year" },
  { value: "night", label: "Per night" },
];

const validateForm = (formData) => {
  const errors = {};

  if (!formData.name.trim()) {
    errors.name = "Listing name is required.";
  }

  if (!formData.description.trim()) {
    errors.description = "Description is required.";
  }

  if (!formData.address.trim()) {
    errors.address = "Address is required.";
  }

  if (!formData.location?.country) {
    errors.locationCountry = "Country is required.";
  }

  const regularPrice = Number(formData.regularPrice);

  if (
    formData.regularPrice === "" ||
    !Number.isFinite(regularPrice) ||
    regularPrice <= 0
  ) {
    errors.regularPrice = "Enter a price greater than 0.";
  }

  if (formData.discountPrice !== "") {
    const discountPrice = Number(formData.discountPrice);

    if (!Number.isFinite(discountPrice) || discountPrice <= 0) {
      errors.discountPrice = "Discount price must be greater than 0.";
    } else if (discountPrice >= regularPrice) {
      errors.discountPrice = "Discount price must be less than the regular price.";
    }
  }

  const beds = Number(formData.beds);
  if (!Number.isFinite(beds) || beds < 1) {
    errors.beds = "Bedrooms must be at least 1.";
  }

  const baths = Number(formData.baths);
  if (!Number.isFinite(baths) || baths < 1) {
    errors.baths = "Bathrooms must be at least 1.";
  }

  if (formData.areaValue !== "") {
    const area = Number(formData.areaValue);
    if (!Number.isFinite(area) || area <= 0) {
      errors.areaValue = "Area must be greater than 0.";
    }
  }

  if (formData.floors !== "") {
    const floors = Number(formData.floors);
    if (!Number.isInteger(floors) || floors < 0) {
      errors.floors = "Floors must be a whole number (0 or more).";
    }
  }

  if (formData.yearBuilt !== "") {
    const year = Number(formData.yearBuilt);
    const maxYear = new Date().getUTCFullYear() + 1;
    if (!Number.isInteger(year) || year < 1800 || year > maxYear) {
      errors.yearBuilt = `Year built must be between 1800 and ${maxYear}.`;
    }
  }

  if (formData.type === "rent") {
    for (const [field, label] of [["rentalDeposit", "deposit"], ["rentalAgentFee", "agent fee"]]) {
      if (formData[field] !== "" && (!Number.isFinite(Number(formData[field])) || Number(formData[field]) < 0)) {
        errors[field] = `Enter a ${label} of zero or more.`;
      }
    }
  }
  return errors;
};

const inputClass = (hasError) => `field ${hasError ? "field-error" : ""}`;

const FORM_SECTIONS = [
  ["listing-information", "Listing information"],
  ["listing-pricing", "Pricing and availability"],
  ["listing-details", "Property details"],
  ["listing-location-title", "Location"],
  ["listing-features", "Features & amenities"],
  ["listing-photos", "Photos"],
  ["listing-submit", "Review and save"],
];

function Section({ icon: Icon, heading, title, description, children }) {
  return (
    <section aria-labelledby={heading} className="card p-4 sm:p-6">
      <div className="mb-5 flex items-start gap-3 border-b border-[var(--courtyard-border)] pb-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h2 id={heading} className="listing-form-section-title">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-sm text-slate-500">{description}</p>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function FieldLabel({ children, required = false }) {
  return (
    <span className="field-label">
      {children}
      {required && <span className="ml-0.5 text-red-500">*</span>}
    </span>
  );
}

export const CreateListing = () => {
  const { id } = useParams();
  return <ListingForm key={id ?? "new"} id={id} />;
};

function ListingForm({ id }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromMyListings = myListingsReturnPath(state?.fromMyListings);
  const { user } = useUser();
  const [formData, setFormData] = useState(initialFormData);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [images, setImages] = useState([]);
  const [imageUrlText, setImageUrlText] = useState("");
  const [imageError, setImageError] = useState(null);
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);
  const formRef = useRef(null);
  const uploadRequest = useRef(null);
  const userId = user?._id;
  const role = user?.role;
  const isAdmin = role === "admin";
  const canSetType = ["agent", "owner", "company", "admin"].includes(role);
  const canCreateSale = ["agent", "company", "admin"].includes(role);

  useEffect(() => {
    if (!id) return;

    const controller = new AbortController();

    const fetchListing = async () => {
      try {
        const res = await fetch(`/api/listing/${id}`, {
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error("Listing not found");
        }

        const data = await res.json();
        const ownerId =
          typeof data.userRef === "string"
            ? data.userRef
            : data.userRef?._id?.toString();

        if (!isAdmin && userId && ownerId !== userId) {
          throw new Error("You can only edit your own listings");
        }

        const areaUnit = "sqm";
        const areaValue =
          data.areaSqm !== undefined && data.areaSqm !== null
            ? String(fromSquareMeters(data.areaSqm, areaUnit) ?? "")
            : "";

        setFormData({
          name: data.name || "",
          description: data.description || "",
          address: data.address || "",
          location: data.location || {},
          regularPrice: data.regularPrice ?? "",
          rentalDeposit: data.rentalDeposit ?? "",
          rentalAgentFee: data.rentalAgentFee ?? "",
          discountPrice: data.discountPrice ?? "",
          currency: data.currency || "USD",
          beds: data.beds ?? "1",
          baths: data.baths ?? "1",
          areaValue,
          areaUnit,
          floors: data.floors ?? "",
          yearBuilt: data.yearBuilt ?? "",
          propertyKind: data.propertyKind || "house",
          furnishing:
            data.furnishing || (data.furnished ? "furnished" : "unfurnished"),
          amenities: Array.isArray(data.amenities)
            ? data.amenities.join(", ")
            : "",
          listingStatus: data.listingStatus || "active",
          rentPeriod: data.rentPeriod || "month",
          furnished: Boolean(data.furnished),
          parking: Boolean(data.parking),
          type: data.type || "rent",
          offer: Boolean(data.offer),
        });
        setImages(Array.isArray(data.images) ? data.images.filter(Boolean) : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setLoadError(friendlyErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchListing();

    return () => controller.abort();
  }, [id, userId, isAdmin, loadAttempt]);

  useEffect(() => () => {
    const request = uploadRequest.current;
    uploadRequest.current = null;
    request?.abort();
  }, []);

  const handleChange = (e) => {
    const { id, name, type, checked, value } = e.target;
    const field = id || name;

    setError(null);
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });

    setFormData((current) => {
      const next = {
        ...current,
        [field]: type === "checkbox" ? checked : value,
      };

      // Keep legacy furnished boolean in sync with furnishing selector.
      if (field === "furnishing") {
        next.furnished = value === "furnished";
      }
      if (field === "furnished") {
        next.furnishing = checked ? "furnished" : "unfurnished";
      }

      return next;
    });
  };

  const handleLocationChange = (nextLocation) => {
    setError(null);
    setFieldErrors((current) => {
      if (!current.locationCountry) return current;
      const next = { ...current };
      delete next.locationCountry;
      return next;
    });
    setFormData((current) => ({ ...current, location: nextLocation }));
  };

  const addImageUrls = () => {
    if (uploadRequest.current) return;
    const parsed = imageUrlText
      .split(/[\n,]+/)
      .map((url) => url.trim())
      .filter(Boolean);

    if (parsed.length === 0) return;

    setImageError(null);
    setImages((current) => {
      const merged = [...current];
      for (const url of parsed) {
        if (!merged.includes(url)) merged.push(url);
      }
      return merged.slice(0, 10);
    });
    setImageUrlText("");
    setFieldErrors((current) => ({ ...current, imageUrls: undefined }));
  };

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0 || uploadRequest.current || pendingPhotos.length > 0) return;

    if (images.length + files.length > 10) {
      setImageError("You can have at most 10 photos per listing.");
      return;
    }

    const invalid = files.find(
      (file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type),
    );
    if (invalid) {
      setImageError("Only JPG, PNG, and WEBP images are allowed.");
      return;
    }

    const tooBig = files.find((file) => file.size > 5 * 1024 * 1024);
    if (tooBig) {
      setImageError("Each image must be 5 MB or smaller.");
      return;
    }

    uploadPhotos(files);
  };

  const uploadPhotos = (files) => {
    if (uploadRequest.current) return;
    if (images.length + files.length > 10) {
      setImageError("Remove a photo before retrying. You can have at most 10 photos.");
      return;
    }

    const body = new FormData();
    files.forEach((file) => body.append("images", file));
    setPendingPhotos(files);

    setImageError(null);
    setUploading(true);
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    uploadRequest.current = xhr;
    xhr.open("POST", "/api/listing/upload");
    xhr.responseType = "json";
    xhr.withCredentials = true;

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable && progressEvent.total > 0) {
        setUploadProgress(
          Math.round((progressEvent.loaded / progressEvent.total) * 100),
        );
      }
    };

    xhr.onload = () => {
      const data = xhr.response;
      if (
        xhr.status < 200 ||
        xhr.status >= 300 ||
        !Array.isArray(data?.images) ||
        data.images.length !== files.length
      ) {
        setImageError(friendlyErrorMessage(data?.message || "Could not upload photos."));
        return;
      }

      setImages((current) => [...current, ...data.images]);
      setPendingPhotos([]);
    };

    xhr.onerror = () => setImageError("Could not reach the server to upload photos.");

    xhr.onloadend = () => {
      if (uploadRequest.current !== xhr) return;
      uploadRequest.current = null;
      setUploading(false);
    };

    xhr.send(body);
  };

  const removeImage = (url) => {
    setImages((current) => current.filter((image) => image !== url));
  };

  const moveImage = (index, direction) => {
    setImages((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || uploadRequest.current || pendingPhotos.length > 0) return;

    const validationErrors = validateForm(formData);
    if (imageUrlText.trim()) {
      validationErrors.imageUrls = "Add the pasted photo URLs or clear the field before saving.";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError("Please fix the highlighted fields.");
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    setFieldErrors({});

    try {
      setSaving(true);
      setError(null);

      const areaSqm =
        formData.areaValue === ""
          ? undefined
          : toSquareMeters(formData.areaValue, formData.areaUnit);

      const payload = {
        ...formData,
        images,
        areaSqm,
        floors: formData.floors === "" ? undefined : Number(formData.floors),
        yearBuilt:
          formData.yearBuilt === "" ? undefined : Number(formData.yearBuilt),
        amenities: formData.amenities,
      };

      delete payload.areaValue;
      delete payload.areaUnit;

      const url = id ? `/api/listing/update/${id}` : "/api/listing/create";
      const res = await fetch(url, {
        method: id ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok || data?.success === false || !data?._id) {
        throw new Error(data?.message || "Could not save listing. Please try again.");
      }

      navigate(`/listing/${data._id}`, {
        state: {
          savedListingId: data._id,
          fromMyListings: fromMyListings || (isAdmin ? null : myListingsPath()),
        },
      });
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-slate-500">Loading listing…</div>;
  }

  const backPath = fromMyListings || (id ? `/listing/${id}` : isAdmin ? "/dashboard" : myListingsPath());

  return (
    <div className="marketplace listing-form listing-editor mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <Link to={backPath} className="listing-back">
        <FaArrowLeft aria-hidden="true" />
        {fromMyListings || (!id && !isAdmin) ? "Back to My Listings" : id ? "Back to listing" : "Back to dashboard"}
      </Link>

      <header className="workspace-header mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="market-section-title">{id ? "Update listing" : "Create a listing"}</h1>
          <p className="market-muted mt-2 text-sm">
            {id
              ? "Save changes to the property details and photos."
              : isAdmin
                ? "Add the details buyers will see in search."
                : "Submit your property for review before it appears in search."}
          </p>
        </div>
        {id && !loadError && <ListingStatusBadge status={formData.listingStatus} />}
      </header>

      {loadError ? (
        <section className="card mt-5 space-y-3 p-4">
          <p role="alert" className="text-sm text-red-800">{loadError}</p>
          <button type="button" className="btn-secondary" onClick={() => {
            setLoadError(null);
            setLoading(true);
            setLoadAttempt((attempt) => attempt + 1);
          }}>Try again</button>
        </section>
      ) : (
        <form ref={formRef} className="listing-editor-layout mt-5" onSubmit={handleSubmit} noValidate>
          <nav className="listing-editor-nav card" aria-label="Listing form sections">
            {FORM_SECTIONS.map(([target, label]) => (
              <a
                key={target}
                href={`#${target}`}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  const section = document.getElementById(target);
                  if (!section) return;
                  event.preventDefault();
                  section.tabIndex = -1;
                  section.focus({ preventScroll: true });
                  section.scrollIntoView({ block: "start" });
                }}
              >
                {label}
              </a>
            ))}
          </nav>
          <fieldset disabled={saving} className="min-w-0 space-y-5">
            <Section
              icon={FaInfoCircle}
              heading="listing-information"
              title="Listing information"
            >
              <label className="flex flex-col gap-1.5 sm:col-span-2" htmlFor="name">
                <FieldLabel required>Listing name</FieldLabel>
                <input
                  type="text"
                  id="name"
                  required
                  minLength={3}
                  placeholder="e.g. Spacious 3-bed apartment in University Town"
                  className={inputClass(fieldErrors.name)}
                  value={formData.name}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "name-error" : undefined}
                />
                {fieldErrors.name && (
                  <p id="name-error" className="text-sm text-red-600" role="alert">
                    {fieldErrors.name}
                  </p>
                )}
              </label>

              <label
                className="flex flex-col gap-1.5 sm:col-span-2"
                htmlFor="description"
              >
                <FieldLabel required>Description</FieldLabel>
                <textarea
                  placeholder="Describe the property, its condition, and what makes it special…"
                  rows="5"
                  className={`${inputClass(fieldErrors.description)} resize-none`}
                  id="description"
                  required
                  minLength={10}
                  value={formData.description}
                  onChange={handleChange}
                  aria-invalid={Boolean(fieldErrors.description)}
                  aria-describedby={
                    fieldErrors.description ? "description-error" : undefined
                  }
                />
                {fieldErrors.description && (
                  <p
                    id="description-error"
                    className="text-sm text-red-600"
                    role="alert"
                  >
                    {fieldErrors.description}
                  </p>
                )}
              </label>

            </Section>

            <Section
              icon={FaMoneyBillWave}
              heading="listing-pricing"
              title="Pricing and availability"
            >
              {canSetType && (
                <fieldset className="sm:col-span-2">
                  <legend className="field-label mb-2">Listing type</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/60">
                      <input
                        type="radio"
                        name="type"
                        value="rent"
                        checked={formData.type === "rent"}
                        onChange={handleChange}
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span className="text-sm font-semibold text-slate-800">
                        Rent
                      </span>
                    </label>
                    {canCreateSale && (
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50/60">
                        <input
                          type="radio"
                          name="type"
                          value="sale"
                          checked={formData.type === "sale"}
                          onChange={handleChange}
                          className="h-4 w-4 accent-brand-600"
                        />
                        <span className="text-sm font-semibold text-slate-800">
                          Sale
                        </span>
                      </label>
                    )}
                  </div>
                  </fieldset>
            )}
          <label className="flex flex-col gap-1.5" htmlFor="regularPrice">
            <FieldLabel required>Regular price</FieldLabel>
            <input
              type="number"
              min="1"
              placeholder="Regular price"
              className={inputClass(fieldErrors.regularPrice)}
              id="regularPrice"
              required
              value={formData.regularPrice}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.regularPrice)}
              aria-describedby={
                fieldErrors.regularPrice ? "regularPrice-error" : undefined
              }
            />
            {fieldErrors.regularPrice && (
              <p
                id="regularPrice-error"
                className="text-sm text-red-600"
                role="alert"
              >
                {fieldErrors.regularPrice}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="currency">
            <FieldLabel>Currency</FieldLabel>
            <select
              id="currency"
              className="field"
              value={formData.currency}
              onChange={handleChange}
            >
              {SUPPORTED_CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>
                  {currency}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="discountPrice">
            <FieldLabel>Discount price (optional)</FieldLabel>
            <input
              type="number"
              min="1"
              placeholder="Discounted price"
              className={inputClass(fieldErrors.discountPrice)}
              id="discountPrice"
              value={formData.discountPrice}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.discountPrice)}
              aria-describedby={
                fieldErrors.discountPrice ? "discountPrice-error" : undefined
              }
            />
            {fieldErrors.discountPrice && (
              <p
                id="discountPrice-error"
                className="text-sm text-red-600"
                role="alert"
              >
                {fieldErrors.discountPrice}
              </p>
            )}
          </label>

          {formData.type === "rent" && (
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
              <p className="market-muted text-sm sm:col-span-2">Use the listing currency. Enter 0 if there is no charge, or leave blank if it’s unknown.</p>
              {[["rentalDeposit", "Deposit"], ["rentalAgentFee", "Agent fee"]].map(([field, label]) => (
                <label key={field} className="flex flex-col gap-1.5">
                  <FieldLabel>{label} (optional)</FieldLabel>
                  <input id={field} className={inputClass(fieldErrors[field])} type="number" min="0" step="any"
                    value={formData[field]} onChange={handleChange} aria-invalid={Boolean(fieldErrors[field])} />
                  {fieldErrors[field] && <span className="text-sm text-red-700" role="alert">{fieldErrors[field]}</span>}
                </label>
              ))}
            </div>
          )}

          {isAdmin ? (
            <label className="flex flex-col gap-1.5" htmlFor="listingStatus">
              <FieldLabel>Listing status</FieldLabel>
              <select
                id="listingStatus"
                className="field"
                value={formData.listingStatus}
                onChange={handleChange}
              >
                {Object.entries(listingStatusLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs text-brand-800 sm:col-span-2">
              <FaCheckCircle className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
              <p>
                {id
                  ? "Lifecycle changes (sold, rented, archived) are available from My listings. Edits keep the current status."
                  : "New listings are reviewed by an admin before they go live. You can track the status from My listings."}
              </p>
            </div>
          )}

          {formData.type === "rent" && (
            <label className="flex flex-col gap-1.5" htmlFor="rentPeriod">
              <FieldLabel>Rent period</FieldLabel>
              <select
                id="rentPeriod"
                className="field"
                value={formData.rentPeriod}
                onChange={handleChange}
              >
                {RENT_PERIODS.map((period) => (
                  <option key={period.value} value={period.value}>
                    {period.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </Section>

        <Section
          icon={FaBuilding}
          heading="listing-details"
          title="Property details"
        >
          <label className="flex flex-col gap-1.5" htmlFor="beds">
            <FieldLabel required>Bedrooms</FieldLabel>
            <input
              type="number"
              min="1"
              placeholder="Bedrooms"
              className={inputClass(fieldErrors.beds)}
              id="beds"
              required
              value={formData.beds}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.beds)}
              aria-describedby={fieldErrors.beds ? "beds-error" : undefined}
            />
            {fieldErrors.beds && (
              <p id="beds-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.beds}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="baths">
            <FieldLabel required>Bathrooms</FieldLabel>
            <input
              type="number"
              min="1"
              placeholder="Bathrooms"
              className={inputClass(fieldErrors.baths)}
              id="baths"
              required
              value={formData.baths}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.baths)}
              aria-describedby={fieldErrors.baths ? "baths-error" : undefined}
            />
            {fieldErrors.baths && (
              <p id="baths-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.baths}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="areaValue">
            <FieldLabel>Area (optional)</FieldLabel>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Area"
                className={`${inputClass(fieldErrors.areaValue)} w-full`}
                id="areaValue"
                value={formData.areaValue}
                onChange={handleChange}
                aria-invalid={Boolean(fieldErrors.areaValue)}
                aria-describedby={
                  fieldErrors.areaValue ? "areaValue-error" : undefined
                }
              />
              <select
                id="areaUnit"
                className="field w-auto"
                value={formData.areaUnit}
                onChange={handleChange}
                aria-label="Area unit"
              >
                {AREA_UNIT_OPTIONS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </div>
            {fieldErrors.areaValue && (
              <p id="areaValue-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.areaValue}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="propertyKind">
            <FieldLabel>Property kind</FieldLabel>
            <select
              id="propertyKind"
              className="field"
              value={formData.propertyKind}
              onChange={handleChange}
            >
              {PROPERTY_KINDS.map((kind) => (
                <option key={kind.value} value={kind.value}>
                  {kind.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="furnishing">
            <FieldLabel>Furnishing</FieldLabel>
            <select
              id="furnishing"
              className="field"
              value={formData.furnishing}
              onChange={handleChange}
            >
              {FURNISHING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="floors">
            <FieldLabel>Floors (optional)</FieldLabel>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="Floors"
              className={inputClass(fieldErrors.floors)}
              id="floors"
              value={formData.floors}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.floors)}
              aria-describedby={fieldErrors.floors ? "floors-error" : undefined}
            />
            {fieldErrors.floors && (
              <p id="floors-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.floors}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="yearBuilt">
            <FieldLabel>Year built (optional)</FieldLabel>
            <input
              type="number"
              min="1800"
              max={new Date().getUTCFullYear() + 1}
              step="1"
              placeholder="Year built"
              className={inputClass(fieldErrors.yearBuilt)}
              id="yearBuilt"
              value={formData.yearBuilt}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.yearBuilt)}
              aria-describedby={
                fieldErrors.yearBuilt ? "yearBuilt-error" : undefined
              }
            />
            {fieldErrors.yearBuilt && (
              <p
                id="yearBuilt-error"
                className="text-sm text-red-600"
                role="alert"
              >
                {fieldErrors.yearBuilt}
              </p>
            )}
          </label>
        </Section>

        <LocationPicker
          value={formData.location}
          onChange={handleLocationChange}
          errors={{ country: fieldErrors.locationCountry }}
        >
          <label
            className="flex flex-col gap-1.5"
            htmlFor="address"
          >
            <FieldLabel required>Address</FieldLabel>
            <input
              type="text"
              placeholder="Street, area, city"
              className={inputClass(fieldErrors.address)}
              id="address"
              required
              value={formData.address}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.address)}
              aria-describedby={fieldErrors.address ? "address-error" : undefined}
            />
            {fieldErrors.address && (
              <p id="address-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.address}
              </p>
            )}
          </label>
        </LocationPicker>

        <Section
          icon={FaCouch}
          heading="listing-features"
          title="Features & amenities"
        >
          <label className="flex flex-col gap-1.5 sm:col-span-2" htmlFor="amenities">
            <FieldLabel>Amenities (comma-separated)</FieldLabel>
            <input
              type="text"
              placeholder="e.g. pool, gym, security, elevator, backup power"
              className="field"
              id="amenities"
              value={formData.amenities}
              onChange={handleChange}
            />
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50">
            <input
              type="checkbox"
              id="parking"
              checked={formData.parking}
              onChange={handleChange}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <FaParking className="text-slate-400" aria-hidden="true" />
                Parking
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                A dedicated parking space is available.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50">
            <input
              type="checkbox"
              id="offer"
              checked={formData.offer}
              onChange={handleChange}
              className="mt-0.5 h-4 w-4 accent-brand-600"
            />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <FaCheckCircle className="text-slate-400" aria-hidden="true" />
                Special offer
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Show the discount price with an offer badge.
              </span>
            </span>
          </label>

        </Section>

        <Section
          icon={FaImage}
          heading="listing-photos"
          title="Photos"
          description="Upload photos or paste image URLs. The first photo is the cover."
        >
          <div className="sm:col-span-2">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || pendingPhotos.length > 0 || images.length >= 10}
                className="listing-editor-upload btn-secondary flex-1 border-dashed py-5"
              >
                <FaCloudUploadAlt className="h-5 w-5" aria-hidden="true" />
                {uploading
                  ? `Uploading… ${uploadProgress}%`
                  : images.length >= 10
                    ? "10 photos added"
                    : "Choose photos"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            <p className="mt-2 text-xs text-slate-500">
              JPG, PNG, or WEBP · up to 5 MB each · maximum 10 photos.
            </p>

            {uploading && (
              <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Photo upload progress"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            {images.length > 0 && (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((url, index) => (
                  <li
                    key={`${url}-${index}`}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <img
                      src={url}
                      alt={`Listing photo ${index + 1}`}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    {index === 0 && (
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        <FaStar aria-hidden="true" />
                        Cover
                      </span>
                    )}
                    <div className="grid grid-cols-3 gap-1 border-t border-[var(--courtyard-border)] bg-[var(--courtyard-paper)] p-1">
                      <button
                        type="button"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        className="grid min-h-11 place-items-center rounded-lg text-[var(--courtyard-ink)] hover:bg-white disabled:opacity-40"
                        aria-label="Move photo earlier"
                      >
                        <FaArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        className="grid min-h-11 place-items-center rounded-lg text-[var(--courtyard-ink)] hover:bg-white disabled:opacity-40"
                        aria-label="Move photo later"
                      >
                        <FaArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(url)}
                        className="grid min-h-11 place-items-center rounded-lg text-red-700 hover:bg-red-50"
                        aria-label="Remove photo"
                      >
                        <FaTrash aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {imageError && (
              <p className="mt-3 text-sm text-red-600" role="alert">
                {imageError}
              </p>
            )}

            {pendingPhotos.length > 0 && !uploading && (
              <div className="listing-editor-recovery mt-3 flex flex-wrap items-center gap-2">
                <p className="w-full text-sm">{pendingPhotos.length === 1 ? "1 photo is" : `${pendingPhotos.length} photos are`} ready to retry.</p>
                <button type="button" className="btn-secondary" onClick={() => uploadPhotos(pendingPhotos)}>
                  Retry upload
                </button>
                <button type="button" className="btn-secondary" onClick={() => {
                  setPendingPhotos([]);
                  setImageError(null);
                }}>Discard failed photos</button>
              </div>
            )}

            <div className="mt-5 border-t border-[var(--courtyard-border)] pt-4">
              <label className="flex flex-col gap-1.5" htmlFor="imageUrls">
                <FieldLabel>Or paste image URLs</FieldLabel>
                <textarea
                  rows="2"
                  placeholder="https://example.com/photo-1.jpg, https://example.com/photo-2.jpg"
                  className="field resize-none"
                  id="imageUrls"
                  value={imageUrlText}
                  aria-invalid={Boolean(fieldErrors.imageUrls)}
                  aria-describedby={fieldErrors.imageUrls ? "image-urls-error" : undefined}
                  onChange={(event) => {
                    setImageUrlText(event.target.value);
                    if (!event.target.value.trim()) {
                      setFieldErrors((current) => ({ ...current, imageUrls: undefined }));
                    }
                  }}
                />
              </label>
              {fieldErrors.imageUrls && (
                <p id="image-urls-error" className="mt-1 text-sm text-red-700" role="alert">{fieldErrors.imageUrls}</p>
              )}
              <button
                type="button"
                onClick={addImageUrls}
                disabled={uploading}
                className="btn-secondary mt-2 px-3 py-1.5 text-xs"
              >
                Add image URLs
              </button>
              <span className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <FaRulerCombined aria-hidden="true" />
                Use landscape images for the best card and gallery results.
              </span>
            </div>
          </div>
        </Section>

        {error && (
          <p
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        <div id="listing-submit" className="listing-editor-save scroll-mt-24 flex flex-col gap-2 rounded-xl border border-[var(--courtyard-border)] p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="market-muted text-sm" aria-live="polite">
            {uploading
              ? "Wait for the photo upload to finish."
              : pendingPhotos.length
                ? "Retry or discard the failed photos to continue."
                : "Fields marked * are required."}
          </p>
          <div className="flex gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => navigate(backPath)}
              className="btn-secondary flex-1 sm:flex-none"
            >
              Cancel
            </button>
            <button
              disabled={saving || uploading || pendingPhotos.length > 0}
              type="submit"
              className="btn-primary flex-1 sm:flex-none"
            >
              {saving
                ? "Saving…"
                : id
                  ? "Save changes"
                  : isAdmin
                    ? "Publish listing"
                    : "Submit for review"}
            </button>
          </div>
        </div>
        </fieldset>
      </form>
      )}
    </div>
  );
}
