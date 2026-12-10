
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";

import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIST_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "dist"
);

const RESOURCE_URI = "ui://pixabay-gallery/gallery.html";
const API_URL = "https://pixabay.com/api/";

// Pixabay requires API search results to be cached for 24 hours.
const CACHE_DURATION = 24 * 60 * 60 * 1000;

type PixabayImage = {
  id: number;
  pageURL: string;
  tags: string;
  previewURL: string;
  webformatURL: string;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  userImageURL: string;
  likes: number;
  user_id: number;
};

type PixabayResponse = {
  total: number;
  totalHits: number;
  hits: PixabayImage[];
};

const cache = new Map<
  string,
  { timestamp: number; data: PixabayResponse }
>();

async function searchPixabay(
  query: string,
  perPage: number
): Promise<PixabayResponse> {
  const apiKey = process.env.PIXABAY_API_KEY;

  if (!apiKey) {
    throw new Error(
      "PIXABAY_API_KEY is missing. Check your .env file."
    );
  }

  const cacheKey = `${query.toLowerCase()}-${perPage}`;
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
    return cached.data;
  }

  const params = new URLSearchParams({
    key: apiKey,
    q: query,
    image_type: "photo",
    orientation: "all",
    safesearch: "true",
    per_page: String(perPage),
    page: "1",
  });

  const response = await fetch(`${API_URL}?${params}`);

  if (!response.ok) {
    throw new Error(
      `Pixabay API returned HTTP ${response.status}.`
    );
  }

  const data = (await response.json()) as PixabayResponse;

  cache.set(cacheKey, {
    timestamp: Date.now(),
    data,
  });

  return data;
}

export function createServer(): McpServer {
  const server = new McpServer({
    name: "Free Image Gallery",
    version: "1.0.0",
  });

  registerAppTool(
    server,
    "search_pixabay_images",
    {
      title: "Search Pixabay Images",
      description:
        "Search Pixabay for photographs and display the results in an embedded visual gallery. Use this tool when the user asks to find, browse or select stock photographs.",
      inputSchema: z.object({
        query: z.string().min(1).max(100),
        perPage: z.number().int().min(3).max(30).default(12),
      }),
      _meta: {
        ui: {
          resourceUri: RESOURCE_URI,
        },
      },
    },
    async ({ query, perPage }) => {
      try {
        const result = await searchPixabay(query, perPage);

        const images = result.hits.map((image) => ({
          id: image.id,
          title: image.tags,
          previewURL: image.previewURL,
          imageURL: image.webformatURL,
          largeImageURL: image.largeImageURL,
          pageURL: image.pageURL,
          photographer: image.user,
          photographerURL:
			`https://pixabay.com/users/${encodeURIComponent(image.user)}-${image.user_id}/`,
          width: image.imageWidth,
          height: image.imageHeight,
          likes: image.likes,
        }));

        const galleryData = {
          query,
          total: result.total,
          totalHits: result.totalHits,
          images,
          source: "Pixabay",
          attributionURL: "https://pixabay.com/",
        };

        return {
          content: [
            {
              type: "text" as const,
              text:
                `Found ${images.length} Pixabay photographs for "${query}". ` +
                "The results are displayed in the image gallery. " +
                "Source: Pixabay.",
            },
          ],
          structuredContent: galleryData,
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";

        return {
          content: [
            {
              type: "text" as const,
              text: `Image search failed: ${message}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  registerAppResource(
    server,
    "Pixabay Image Gallery",
    RESOURCE_URI,
    {
      mimeType: RESOURCE_MIME_TYPE,
      _meta: {
        ui: {
          csp: {
            resourceDomains: [
              "https://cdn.pixabay.com",
              "https://pixabay.com",
            ],
          },
        },
      },
    },
    async () => {
      const html = await fs.readFile(
        path.join(DIST_DIR, "mcp-app.html"),
        "utf-8"
      );

      return {
        contents: [
          {
            uri: RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
          },
        ],
      };
    }
  );

  return server;
}
