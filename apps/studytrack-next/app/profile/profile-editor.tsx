"use client";

import { Camera } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { FloatingField } from "@/components/auth/floating-field";
import { FormSelect } from "@/components/shared/form-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { saveProfile } from "./actions";

const unspecifiedEducation = "Not specified";
const photoTypes = ["image/jpeg", "image/png", "image/webp"];

export function ProfileEditor({ firstName, lastName, email, age, education, options, hasAvatar, photoLimit, saved, error }: {
  firstName: string;
  lastName: string;
  email: string;
  age: number | null;
  education: string;
  options: readonly string[];
  hasAvatar: boolean;
  photoLimit: number;
  saved: boolean;
  error?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const reader = useRef<FileReader | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState("");
  const [savedPhotoFailed, setSavedPhotoFailed] = useState(false);
  const [legacyEducation, setLegacyEducation] = useState("");
  const initials = [firstName, lastName].map((name) => Array.from(name)[0] ?? "").join("").toUpperCase();
  const photo = preview ?? (hasAvatar && !savedPhotoFailed ? "/profile/avatar" : null);

  useEffect(() => () => reader.current?.abort(), []);

  function clearPreview() {
    reader.current?.abort();
    setPreview(null);
    setPhotoError("");
  }

  function rejectPhoto(message: string) {
    if (photoInput.current) photoInput.current.value = "";
    setPreview(null);
    setPhotoError(message);
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    clearPreview();
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!file.size || file.size > photoLimit || (file.type && !photoTypes.includes(file.type))) {
      rejectPhoto(`Choose a valid JPG, PNG, or WebP image up to ${photoLimit / 1_000_000} MB.`);
      return;
    }
    const nextReader = new FileReader();
    reader.current = nextReader;
    // A data URL keeps the preview local and uses the existing image policy.
    nextReader.onload = () => {
      if (typeof nextReader.result === "string") setPreview(nextReader.result);
    };
    nextReader.onerror = () => rejectPhoto("This photo could not be read. Choose another file.");
    nextReader.readAsDataURL(file);
  }

  return (
    <form className="profile-editor" ref={form} action={saveProfile} onReset={clearPreview}>
      <div className="profile-identity">
        <div className="profile-identity-summary">
          <div className="profile-editor-avatar">
            {photo ? (
              <Image key={photo === preview ? "preview" : "saved"} src={photo}
                alt={preview ? "Selected profile photo preview" : "Saved profile photo"}
                width={88} height={88} unoptimized onError={() => {
                  if (preview) rejectPhoto("This photo could not be previewed. Choose another file.");
                  else setSavedPhotoFailed(true);
                }} />
            ) : <span aria-hidden="true">{initials}</span>}
          </div>
          <div className="profile-identity-text">
            <p className="profile-saved-name">{firstName} {lastName}</p>
            <p>{email}</p>
            {preview && <p className="profile-preview-label" role="status">Unsaved preview</p>}
          </div>
        </div>
        <div className="profile-photo-controls">
          <label className="profile-photo-picker">
            <input ref={photoInput} type="file" name="avatar" accept={photoTypes.join(",")}
              aria-describedby={photoError ? "profile-photo-help profile-photo-error" : "profile-photo-help"}
              onChange={choosePhoto} />
            <span className="btn btn-outline btn-small"><Camera size={16} aria-hidden="true" /> Choose photo</span>
          </label>
          <p id="profile-photo-help">JPG, PNG, or WebP · up to {photoLimit / 1_000_000} MB</p>
          {photoError && <p className="profile-form-error" id="profile-photo-error" role="alert">{photoError}</p>}
        </div>
      </div>
      <section className="profile-personal" aria-labelledby="profile-personal-title">
        <h2 id="profile-personal-title">Personal information</h2>
        <div className="profile-field-row">
          <FloatingField label="First name" name="first_name" autoComplete="given-name" defaultValue={firstName} required maxLength={80} />
          <FloatingField label="Last name" name="last_name" autoComplete="family-name" defaultValue={lastName} required maxLength={80} />
        </div>
        <div className="profile-field-row profile-field-row-study">
          <FloatingField label="Age" name="age" type="number" min={13} max={120} defaultValue={age ?? undefined} required />
          {education ? (
            <FormSelect label="Education level" name="education_level" defaultValue={education} options={options}
              container={() => form.current} />
          ) : (
            <div className="profile-legacy-education">
              <input type="hidden" name="education_level" value={legacyEducation} />
              <FormSelect label="Education level" defaultValue={unspecifiedEducation} options={[unspecifiedEducation, ...options]}
                container={() => form.current}
                onValueChange={(value) => setLegacyEducation(value === unspecifiedEducation ? "" : value)} />
            </div>
          )}
        </div>
        <div className="profile-save">
          {error && <p className="profile-form-error" role="alert">{error}</p>}
          {saved && <p className="profile-save-status" role="status">Profile updated successfully.</p>}
          <SubmitButton className="btn btn-white btn-small">Save profile</SubmitButton>
        </div>
      </section>
    </form>
  );
}
