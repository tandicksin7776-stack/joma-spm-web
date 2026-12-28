import fs from "node:fs";
import path from "node:path";
import { JomAApp } from "@/components/JomAApp";
import type { Manifest } from "@/lib/types";

export default function HomePage() {
  const manifestPath = path.join(process.cwd(), "public", "data", "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8")) as Manifest;
  return <JomAApp manifest={manifest} />;
}
