import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";

const initialFormData = {
  name: "",
  description: "",
  address: "",
  regularPrice: "",
  discountPrice: "",
  beds: "1",
  baths: "1",
  furnished: false,
  parking: false,
  type: "rent",
  offer: false,
  images: "",
};

const inputClass = (hasError) =>
  `border p-3 rounded-lg ${hasError ? "border-red-500" : ""}`;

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

  return errors;
};

export const CreateListing = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const [formData, setFormData] = useState(initialFormData);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const role = user?.role;
  const isAdmin = role === "admin";
  const canSetType = ["agent", "owner", "admin"].includes(role);
  const canCreateSale = role === "agent" || role === "admin";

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

        setFormData({
          name: data.name || "",
          description: data.description || "",
          address: data.address || "",
          regularPrice: data.regularPrice ?? "",
          discountPrice: data.discountPrice ?? "",
          beds: data.beds ?? "1",
          baths: data.baths ?? "1",
          furnished: Boolean(data.furnished),
          parking: Boolean(data.parking),
          type: data.type || "rent",
          offer: Boolean(data.offer),
          images: (data.images || []).join(", "),
        });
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
    setError(null);
    setFieldErrors((current) => {
      if (!current[e.target.id]) return current;
      const next = { ...current };
      delete next[e.target.id];
      return next;
    });
    setFormData({
      ...formData,
      [e.target.id]:
        e.target.type === "checkbox" ? e.target.checked : e.target.value,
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

      const url = id ? `/api/listing/update/${id}` : "/api/listing/create";
      const res = await fetch(url, {
        method: id ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not save listing");
      }

      navigate(`/listing/${data._id}`);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center p-10">Loading listing...</div>;
  }

  return (
    <div className="p-3 max-w-3xl mx-auto">
      <h1 className="text-3xl text-center font-semibold my-7">
        {id ? "Update listing" : "Create listing"}
      </h1>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1" htmlFor="name">
          <span className="font-medium text-slate-700">Listing name</span>
          <input
            type="text"
            id="name"
            required
            minLength={3}
            placeholder="Listing name"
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

        <label className="flex flex-col gap-1" htmlFor="description">
          <span className="font-medium text-slate-700">Description</span>
          <textarea
            placeholder="Description"
            rows="4"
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

        <label className="flex flex-col gap-1" htmlFor="address">
          <span className="font-medium text-slate-700">Address</span>
          <input
            type="text"
            placeholder="Address"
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

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1" htmlFor="regularPrice">
            <span className="font-medium text-slate-700">Regular price</span>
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

          <label className="flex flex-col gap-1" htmlFor="discountPrice">
            <span className="font-medium text-slate-700">
              Discount price (optional)
            </span>
            <input
              type="number"
              min="1"
              placeholder="Discount price (optional)"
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

          <label className="flex flex-col gap-1" htmlFor="beds">
            <span className="font-medium text-slate-700">Bedrooms</span>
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

          <label className="flex flex-col gap-1" htmlFor="baths">
            <span className="font-medium text-slate-700">Bathrooms</span>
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
        </div>

        <fieldset className="flex flex-wrap gap-6">
          <legend className="font-medium text-slate-700 mb-2">Features</legend>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              id="furnished"
              checked={formData.furnished}
              onChange={handleChange}
            />
            Furnished
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              id="parking"
              checked={formData.parking}
              onChange={handleChange}
            />
            Parking
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              id="offer"
              checked={formData.offer}
              onChange={handleChange}
            />
            Offer
          </label>
        </fieldset>

        {canSetType && (
          <fieldset className="flex flex-col gap-2">
            <legend className="font-medium text-slate-700 mb-2">
              Listing type
            </legend>
            <div className="flex gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="type"
                  value="rent"
                  checked={formData.type === "rent"}
                  onChange={handleChange}
                />
                Rent
              </label>
              {canCreateSale && (
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="type"
                    value="sale"
                    checked={formData.type === "sale"}
                    onChange={handleChange}
                  />
                  Sale
                </label>
              )}
            </div>
          </fieldset>
        )}

        <label className="flex flex-col gap-1" htmlFor="images">
          <span className="font-medium text-slate-700">
            Image URLs (optional)
          </span>
          <textarea
            rows="3"
            placeholder="Comma-separated image URLs"
            className="border p-3 rounded-lg resize-none"
            id="images"
            value={formData.images}
            onChange={handleChange}
          />
        </label>

        <button
          disabled={saving}
          className="bg-slate-700 text-white p-3 rounded-lg uppercase hover:opacity-95 disabled:opacity-80"
        >
          {saving ? "Saving..." : id ? "Update listing" : "Create listing"}
        </button>
        {error && (
          <p className="text-red-500" role="alert">
            {error}
          </p>
        )}
      </form>
    </div>
  );
};
