import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { test: /node_modules\/(react|react-dom|scheduler)\//, name: "react-vendor" },
            { test: /node_modules\/@supabase\//, name: "supabase-vendor" },
            { test: /node_modules\/pdfjs-dist\//, name: "pdfjs-vendor" },
            { test: /node_modules\/pdf-lib\//, name: "pdf-lib-vendor" },
            { test: /node_modules\/docx\//, name: "docx-vendor" },
            { test: /node_modules\/mammoth\//, name: "mammoth-vendor", maxSize: 400 * 1024, minSize: 40 * 1024 },
            { test: /node_modules\/pptxgenjs\//, name: "pptxgen-vendor" },
            { test: /node_modules\/xlsx\//, name: "xlsx-vendor" },
            { test: /node_modules\/jszip\//, name: "jszip-vendor" },
            { test: /node_modules\/(tesseract|tesseract\.js)\//, name: "ocr-vendor" },
            { test: /node_modules\/lucide-react\//, name: "icons-vendor" }
          ]
        }
      }
    }
  }
});
