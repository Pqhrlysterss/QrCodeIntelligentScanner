import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react-vendor";
          if (/node_modules\/@supabase\//.test(id)) return "supabase-vendor";
          if (/node_modules\/(pdfjs-dist|pdf-lib)\//.test(id)) return "pdf-vendor";
          if (/node_modules\/(docx|mammoth|pptxgenjs|xlsx|jszip)\//.test(id)) return "office-vendor";
          if (/node_modules\/(@?tesseract|tesseract\.js)\//.test(id)) return "ocr-vendor";
          if (/node_modules\/lucide-react\//.test(id)) return "icons-vendor";
        }
      }
    }
  }
});
