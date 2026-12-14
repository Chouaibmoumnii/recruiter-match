import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Served from https://chouaibmoumnii.github.io/recruiter-match/
export default defineConfig({
  base: "/recruiter-match/",
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
