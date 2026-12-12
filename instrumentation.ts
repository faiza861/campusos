// Runs once when the server starts. In production, missing / short /
// example SESSION_SECRET or CERT_SECRET refuses startup (no fallback).
import { assertProductionSecrets } from "./lib/secrets";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") assertProductionSecrets();
}
