import { NextResponse } from "next/server"
import { openApiSpec } from "@/lib/openapi"

// Serves the machine-readable OpenAPI 3.0 document.
export function GET() {
  return NextResponse.json(openApiSpec)
}
