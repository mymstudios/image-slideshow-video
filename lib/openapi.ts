import { MAX_FILE_BYTES } from "@/lib/validation"

// Hand-written OpenAPI 3.0 spec describing the public video-generation endpoint.
// Served as JSON at /api/openapi and rendered with Swagger UI at /api/docs.
export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Ken Burns Slideshow API",
    version: "1.0.0",
    description:
      "Submit 4 images and receive a 12-second 1080p Ken Burns-style slideshow MP4 with " +
      "per-image pan/zoom and crossfade transitions. The endpoint is fully programmatic — " +
      "any HTTP client can post 4 images and stream back the encoded video.",
  },
  servers: [{ url: "/", description: "This deployment" }],
  paths: {
    "/api/generate-video": {
      post: {
        summary: "Generate a Ken Burns slideshow video",
        description:
          "Accepts exactly 4 images as multipart/form-data (fields `image1`–`image4`). " +
          "Validates type and size, then synchronously encodes and streams back the MP4. " +
          `Each image must be JPEG, PNG, or WebP and at most ${MAX_FILE_BYTES / (1024 * 1024)}MB.`,
        operationId: "generateVideo",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["image1", "image2", "image3", "image4"],
                properties: {
                  image1: { type: "string", format: "binary", description: "First image (JPEG/PNG/WebP, ≤10MB)" },
                  image2: { type: "string", format: "binary", description: "Second image (JPEG/PNG/WebP, ≤10MB)" },
                  image3: { type: "string", format: "binary", description: "Third image (JPEG/PNG/WebP, ≤10MB)" },
                  image4: { type: "string", format: "binary", description: "Fourth image (JPEG/PNG/WebP, ≤10MB)" },
                },
              },
              encoding: {
                image1: { contentType: "image/jpeg, image/png, image/webp" },
                image2: { contentType: "image/jpeg, image/png, image/webp" },
                image3: { contentType: "image/jpeg, image/png, image/webp" },
                image4: { contentType: "image/jpeg, image/png, image/webp" },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "The encoded slideshow video.",
            content: {
              "video/mp4": {
                schema: { type: "string", format: "binary" },
              },
            },
          },
          "400": {
            description: "Invalid input — a required image is missing, empty, too large, or an unsupported format.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                examples: {
                  missing: { value: { error: 'Missing required image field: "image3".' } },
                  tooLarge: { value: { error: 'Image "image2" exceeds the 10MB size limit.' } },
                  badType: {
                    value: { error: 'Image "image1" has an unsupported type. Allowed: JPEG, PNG, WebP.' },
                  },
                },
              },
            },
          },
          "405": {
            description: "Method not allowed — use POST.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                example: { error: "Method not allowed. Use POST with multipart/form-data (image1–image4)." },
              },
            },
          },
          "500": {
            description: "Processing failure — FFmpeg could not encode the video.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
                example: { error: "Video processing failed. Please try different images and try again." },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: { type: "string", description: "Human-readable error message." },
        },
        required: ["error"],
      },
    },
  },
} as const
