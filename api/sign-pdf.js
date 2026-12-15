import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import signpdf from "@signpdf/signpdf";
import { P12Signer } from "@signpdf/signer-p12";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";

export const config = {
  api: { bodyParser: false, responseLimit: false },
};

const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_PDF_BYTES = 2.6 * 1024 * 1024;
const MAX_CERTIFICATE_BYTES = 900 * 1024;

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_REQUEST_BYTES) {
      const error = new Error("The PDF and certificate are too large for one signing request.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const authorization = String(req.headers.authorization || "");
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return res.status(401).json({ error: "Sign in before using certificate signing." });

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) {
      return res.status(503).json({ error: "Secure signing authentication is not configured." });
    }
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData?.user) {
      return res.status(401).json({ error: "Your session has expired. Sign in again." });
    }

    const body = await readJson(req);
    const pdfBase64 = String(body.pdfBase64 || "");
    const certificateBase64 = String(body.certificateBase64 || "");
    const passphrase = String(body.passphrase || "");
    const signerName = String(body.signerName || authData.user.email || "QScans user").trim().slice(0, 120);
    const reason = String(body.reason || "Document approved and digitally signed").trim().slice(0, 240);

    if (!pdfBase64 || !certificateBase64 || !passphrase) {
      return res.status(400).json({ error: "Choose a PDF, a P12/PFX certificate and its password." });
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(pdfBase64) || !/^[A-Za-z0-9+/=]+$/.test(certificateBase64)) {
      return res.status(400).json({ error: "The uploaded PDF or certificate data is invalid." });
    }

    const pdfBuffer = Buffer.from(pdfBase64, "base64");
    const certificateBuffer = Buffer.from(certificateBase64, "base64");
    if (pdfBuffer.length > MAX_PDF_BYTES || certificateBuffer.length > MAX_CERTIFICATE_BYTES) {
      return res.status(413).json({ error: "Maximum supported size is 2.6 MB for the PDF and 900 KB for the certificate." });
    }
    if (pdfBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(400).json({ error: "The selected file is not a valid PDF." });
    }

    const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: false });
    if (!pdfDoc.getPageCount()) return res.status(400).json({ error: "The PDF has no pages to sign." });

    pdflibAddPlaceholder({
      pdfDoc,
      reason,
      contactInfo: String(authData.user.email || "").slice(0, 160),
      name: signerName,
      location: "Zambia",
      signatureLength: 16384,
      appName: "QScans",
    });

    const preparedPdf = await pdfDoc.save({ useObjectStreams: false });
    const signer = new P12Signer(certificateBuffer, { passphrase });
    const signedPdf = await signpdf.sign(Buffer.from(preparedPdf), signer);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="qscans-certificate-signed.pdf"');
    res.setHeader("Content-Length", String(signedPdf.length));
    return res.status(200).end(signedPdf);
  } catch (error) {
    const status = Number(error?.statusCode) || 400;
    const message = status === 413
      ? error.message
      : "Certificate signing failed. Check the P12/PFX password, certificate validity and PDF format.";
    return res.status(status).json({ error: message });
  }
}
