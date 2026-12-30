import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://apexskillsinstitute.co.za",
  "https://www.apexskillsinstitute.co.za",
  "http://localhost:3000",
  "http://localhost:5173",
]);

const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_REQUEST_BYTES = 50 * 1024 * 1024;

const jsonHeaders = (origin: string | null) => ({
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://apexskillsinstitute.co.za",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
});

function response(status: number, body: Record<string, unknown>, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders(origin) });
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function asString(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function asStringArray(value: unknown, maxItems = 30): string[] {
  return Array.isArray(value)
    ? value.filter((x) => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, maxItems)
    : [];
}

function collectFiles(form: FormData, keys: string[]): File[] {
  const files: File[] = [];
  for (const key of keys) {
    for (const item of form.getAll(key)) {
      if (item instanceof File && item.size > 0) files.push(item);
    }
  }
  return files;
}

function extForMime(mime: string) {
  if (mime === "application/pdf") return "pdf";
  if (mime === "application/msword") return "doc";
  return "docx";
}

function validateFile(file: File) {
  if (!allowedMimeTypes.has(file.type)) return `Unsupported file type for ${file.name}`;
  if (file.size > MAX_FILE_BYTES) return `${file.name} exceeds the 15 MB file limit`;
  return null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");

  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return response(403, { error: "Origin not permitted" }, origin);
    return new Response(null, { status: 204, headers: jsonHeaders(origin) });
  }

  if (req.method !== "POST") return response(405, { error: "Method not allowed" }, origin);
  if (origin && !allowedOrigins.has(origin)) return response(403, { error: "Origin not permitted" }, origin);

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength && contentLength > MAX_REQUEST_BYTES) return response(413, { error: "Application payload is too large" }, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return response(500, { error: "Service configuration error" }, origin);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) return response(415, { error: "Expected multipart form data" }, origin);

    const form = await req.formData();
    const honeypot = asString(form.get("website"), 200);
    if (honeypot) return response(200, { ok: true, message: "Application received" }, origin);

    const rawPayload = form.get("payload");
    if (typeof rawPayload !== "string") return response(400, { error: "Missing application payload" }, origin);

    let p: Record<string, unknown>;
    try { p = JSON.parse(rawPayload); }
    catch { return response(400, { error: "Invalid application payload" }, origin); }

    const email = asString(p.email, 320).toLowerCase();
    const requiredStrings: Array<[string, string]> = [
      ["first_name", asString(p.first_name, 120)], ["surname", asString(p.surname, 120)],
      ["email", email], ["mobile", asString(p.mobile, 80)], ["city", asString(p.city, 120)],
      ["province", asString(p.province, 120)], ["primary_school", asString(p.primary_school, 120)],
      ["primary_expertise", asString(p.primary_expertise, 250)], ["current_position", asString(p.current_position, 250)],
      ["professional_experience_years", asString(p.professional_experience_years, 40)],
      ["highest_qualification", asString(p.highest_qualification, 250)], ["qualification_field", asString(p.qualification_field, 250)],
      ["motivation", asString(p.motivation, 1000)],
    ];
    const missing = requiredStrings.filter(([, v]) => !v).map(([k]) => k);
    if (missing.length) return response(400, { error: "Required fields are missing", fields: missing }, origin);
    if (!/^\S+@\S+\.\S+$/.test(email)) return response(400, { error: "Please provide a valid email address" }, origin);

    const roleTypes = asStringArray(p.role_types);
    const deliveryMethods = asStringArray(p.delivery_methods);
    if (!roleTypes.length) return response(400, { error: "Select at least one Faculty Network role" }, origin);
    if (!deliveryMethods.length) return response(400, { error: "Select at least one delivery method" }, origin);

    if (p.accuracy_declaration !== true || p.privacy_consent !== true || p.no_employment_guarantee_declaration !== true) {
      return response(400, { error: "All required declarations must be accepted" }, origin);
    }

    const cvFiles = collectFiles(form, ["cv", "cv_file"]);
    if (cvFiles.length !== 1) return response(400, { error: "One CV or professional profile is required" }, origin);

    const fileGroups: Array<{ type: string; files: File[] }> = [
      { type: "cv", files: cvFiles },
      { type: "qualification", files: collectFiles(form, ["qualification", "qualification_files"]) },
      { type: "professional_registration", files: collectFiles(form, ["professional_registration", "professional_registration_files"]) },
      { type: "supporting", files: collectFiles(form, ["supporting", "supporting_files"]) },
    ];
    for (const group of fileGroups) {
      for (const file of group.files) {
        const problem = validateFile(file);
        if (problem) return response(400, { error: problem }, origin);
      }
    }

    const forwarded = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
    const ipHash = await sha256(forwarded);
    const emailHash = await sha256(email);
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const [{ count: ipCount }, { count: emailCount }] = await Promise.all([
      supabase.from("faculty_submission_events").select("event_id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", oneHourAgo),
      supabase.from("faculty_submission_events").select("event_id", { count: "exact", head: true }).eq("email_hash", emailHash).gte("created_at", oneHourAgo),
    ]);
    if ((ipCount ?? 0) >= 5 || (emailCount ?? 0) >= 3) {
      return response(429, { error: "Too many application attempts. Please try again later." }, origin);
    }

    const facultyId = crypto.randomUUID();
    const application = {
      faculty_id: facultyId,
      first_name: requiredStrings.find(([k]) => k === "first_name")![1],
      surname: requiredStrings.find(([k]) => k === "surname")![1],
      email,
      mobile: requiredStrings.find(([k]) => k === "mobile")![1],
      city: requiredStrings.find(([k]) => k === "city")![1],
      province: requiredStrings.find(([k]) => k === "province")![1],
      linkedin: asString(p.linkedin, 500) || null,
      role_types: roleTypes,
      primary_school: requiredStrings.find(([k]) => k === "primary_school")![1],
      additional_schools: asStringArray(p.additional_schools, 9),
      primary_expertise: requiredStrings.find(([k]) => k === "primary_expertise")![1],
      additional_expertise: asStringArray(p.additional_expertise),
      current_position: requiredStrings.find(([k]) => k === "current_position")![1],
      current_organisation: asString(p.current_organisation, 250) || null,
      professional_experience_years: requiredStrings.find(([k]) => k === "professional_experience_years")![1],
      highest_qualification: requiredStrings.find(([k]) => k === "highest_qualification")![1],
      qualification_field: requiredStrings.find(([k]) => k === "qualification_field")![1],
      professional_body: asString(p.professional_body, 250) || null,
      professional_designation: asString(p.professional_designation, 250) || null,
      registration_number: asString(p.registration_number, 150) || null,
      facilitation_experience: p.facilitation_experience === true,
      facilitation_years: p.facilitation_years === null || p.facilitation_years === undefined || p.facilitation_years === "" ? null : Number(p.facilitation_years),
      cohorts_delivered: p.cohorts_delivered === null || p.cohorts_delivered === undefined || p.cohorts_delivered === "" ? null : Number(p.cohorts_delivered),
      audiences: asStringArray(p.audiences),
      sector_experience: asStringArray(p.sector_experience),
      delivery_methods: deliveryMethods,
      travel_available: p.travel_available === true,
      travel_provinces: asStringArray(p.travel_provinces, 9),
      availability: asStringArray(p.availability),
      languages: Array.isArray(p.languages) ? p.languages : [],
      rate_basis: asString(p.rate_basis, 50) || null,
      rate_expectation: asString(p.rate_expectation, 150) || null,
      motivation: requiredStrings.find(([k]) => k === "motivation")![1],
      accuracy_declaration: true,
      no_employment_guarantee_declaration: true,
      privacy_consent: true,
      marketing_consent: p.marketing_consent === true,
    };

    const { data: inserted, error: insertError } = await supabase
      .from("faculty_applications")
      .insert(application)
      .select("faculty_id,application_reference,first_name,surname,email,primary_school,primary_expertise,province")
      .single();
    if (insertError || !inserted) throw new Error("Could not create faculty application");

    const uploadedPaths: string[] = [];
    try {
      const documentRows: Record<string, unknown>[] = [];
      for (const group of fileGroups) {
        for (const file of group.files) {
          const storagePath = `${facultyId}/${group.type}/${crypto.randomUUID()}.${extForMime(file.type)}`;
          const { error: uploadError } = await supabase.storage.from("faculty-documents").upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
            cacheControl: "3600",
          });
          if (uploadError) throw new Error("Document upload failed");
          uploadedPaths.push(storagePath);
          documentRows.push({
            faculty_id: facultyId,
            document_type: group.type,
            storage_path: storagePath,
            original_filename: file.name.slice(0, 255),
            mime_type: file.type,
            size_bytes: file.size,
          });
        }
      }

      const { error: docsError } = await supabase.from("faculty_documents").insert(documentRows);
      if (docsError) throw new Error("Document metadata could not be saved");

      // faculty_internal is created automatically by trg_create_faculty_internal_record.
      await supabase.from("faculty_submission_events").insert({ ip_hash: ipHash, email_hash: emailHash });
      await supabase.from("faculty_submission_events").delete().lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    } catch (innerError) {
      if (uploadedPaths.length) await supabase.storage.from("faculty-documents").remove(uploadedPaths);
      await supabase.from("faculty_applications").delete().eq("faculty_id", facultyId);
      throw innerError;
    }

    const reference = inserted.application_reference;
    // The production notification endpoint validates the saved record, CV and recipient.
    try {
      const mailed = await fetch("https://apexskillsinstitute.co.za/api/faculty-notification", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, faculty_id: facultyId, email: inserted.email }),
        signal: AbortSignal.timeout(18000),
      });
      if (!mailed.ok) console.warn("Faculty notification not confirmed", reference, mailed.status);
      else console.info("Faculty notification accepted", reference);
    } catch {
      console.warn("Faculty notification transport failure", reference);
    }

    return response(201, {
      ok: true,
      reference: inserted.application_reference,
      message: "Your application has been received.",
    }, origin);
  } catch (error) {
    console.error("faculty-apply error", error instanceof Error ? error.message : error);
    return response(500, { error: "We could not submit your application. Please try again." }, origin);
  }
});
