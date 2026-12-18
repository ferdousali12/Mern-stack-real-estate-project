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
import { myListingsReturnPath } from "../utils/sellerListings.js";
import { LocationPicker } from "../components/LocationPicker.jsx";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { roleLabel } from "../utils/roles.js";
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

const LISTING_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "sold", label: "Sold" },
  { value: "rented", label: "Rented" },
  { value: "archived", label: "Archived" },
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

  return errors;
};

const inputClass = (hasError) => `field ${hasError ? "field-error" : ""}`;

function Section({ icon: Icon, title, description, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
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
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromMyListings = myListingsReturnPath(state?.fromMyListings);
  const { user } = useUser();
  const [formData, setFormData] = useState(initialFormData);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [images, setImages] = useState([]);
  const [imageUrlText, setImageUrlText] = useState("");
  const [imageError, setImageError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);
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

        if (!isAdmin && user && ownerId !== user._id) {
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
          setError(friendlyErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchListing();

    return () => controller.abort();
  }, [id, user, isAdmin]);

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
  };

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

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

    const body = new FormData();
    files.forEach((file) => body.append("images", file));

    setImageError(null);
    setUploading(true);
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/listing/upload");
    xhr.withCredentials = true;

    xhr.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable) {
        setUploadProgress(
          Math.round((progressEvent.loaded / progressEvent.total) * 100),
        );
      }
    };

    xhr.onload = () => {
      setUploading(false);
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status < 200 || xhr.status >= 300 || !data.images) {
          throw new Error(data.message || "Could not upload images");
        }
        setImages((current) => [...current, ...data.images].slice(0, 10));
      } catch (err) {
        setImageError(friendlyErrorMessage(err));
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setImageError("Could not reach the server to upload images.");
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

    const validationErrors = validateForm(formData);

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setError("Please fix the highlighted fields.");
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

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not save listing");
      }

      navigate(`/listing/${data._id}`, { state: { fromMyListings } });
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-10 text-center text-slate-500">Loading listing…</div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <Link
        to={id ? `/listing/${id}` : "/profile"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-brand-700"
      >
        <FaArrowLeft aria-hidden="true" />
        {id ? "Back to listing" : "Back to profile"}
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
            {id ? "Update listing" : "Create a listing"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {id
              ? "Keep the details fresh so buyers always see accurate information."
              : "Add clear photos and accurate details to attract the right buyers."}
          </p>
        </div>
        <span className="chip">
          <FaCheckCircle className="text-brand-600" aria-hidden="true" />
          {roleLabel(role)}
        </span>
      </div>

      <form className="mt-6 space-y-5" onSubmit={handleSubmit} noValidate>
        <Section
          icon={FaInfoCircle}
          title="Basic information"
          description="What is the property called and how would you describe it?"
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

          <label
            className="flex flex-col gap-1.5 sm:col-span-2"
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
        </Section>

        <Section
          icon={FaMoneyBillWave}
          title="Pricing & availability"
          description="Set the price, currency, and listing status."
        >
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

          {isAdmin ? (
            <label className="flex flex-col gap-1.5" htmlFor="listingStatus">
              <FieldLabel>Listing status</FieldLabel>
              <select
                id="listingStatus"
                className="field"
                value={formData.listingStatus}
                onChange={handleChange}
              >
                {LISTING_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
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
          title="Property details"
          description="Help buyers understand the size, layout, and type of property."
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
        />

        <Section
          icon={FaCouch}
          title="Features & amenities"
          description="Highlight what makes this property comfortable and convenient."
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
        </Section>

        <Section
          icon={FaImage}
          title="Photos"
          description="Upload photos or paste image URLs. The first photo is the cover."
        >
          <div className="sm:col-span-2">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || images.length >= 10}
                className="btn-secondary flex-1 border-dashed py-6"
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
                    <div className="absolute inset-x-2 bottom-2 flex justify-between gap-1">
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => moveImage(index, -1)}
                          disabled={index === 0}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-slate-700 shadow disabled:opacity-40"
                          aria-label="Move photo earlier"
                        >
                          <FaArrowUp aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(index, 1)}
                          disabled={index === images.length - 1}
                          className="grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-slate-700 shadow disabled:opacity-40"
                          aria-label="Move photo later"
                        >
                          <FaArrowDown aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeImage(url)}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-white/90 text-red-600 shadow"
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

            <div className="mt-5 border-t border-slate-100 pt-4">
              <label className="flex flex-col gap-1.5" htmlFor="imageUrls">
                <FieldLabel>Or paste image URLs</FieldLabel>
                <textarea
                  rows="2"
                  placeholder="https://example.com/photo-1.jpg, https://example.com/photo-2.jpg"
                  className="field resize-none"
                  id="imageUrls"
                  value={imageUrlText}
                  onChange={(event) => setImageUrlText(event.target.value)}
                />
              </label>
              <button
                type="button"
                onClick={addImageUrls}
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

        <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg shadow-slate-900/5 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p className="hidden items-center gap-1.5 px-2 text-xs text-slate-500 sm:flex">
            <FaInfoCircle aria-hidden="true" />
            Fields marked with <span className="text-red-500">*</span> are
            required.
          </p>
          <div className="flex gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => fromMyListings ? navigate(fromMyListings) : navigate(-1)}
              className="btn-secondary flex-1 sm:flex-none"
            >
              Cancel
            </button>
            <button
              disabled={saving}
              type="submit"
              className="btn-primary flex-1 sm:flex-none"
            >
              {saving
                ? "Saving…"
                : id
                  ? "Update listing"
                  : "Publish listing"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
