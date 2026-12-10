
import { App } from "@modelcontextprotocol/ext-apps";

type GalleryImage = {
  id: number;
  title: string;
  previewURL: string;
  imageURL: string;
  largeImageURL: string;
  pageURL: string;
  photographer: string;
  photographerURL: string;
  width: number;
  height: number;
  likes: number;
};

type GalleryData = {
  query: string;
  total: number;
  totalHits: number;
  images: GalleryImage[];
  source: string;
  attributionURL: string;
};

const app = new App({
  name: "Free Image Gallery",
  version: "1.0.0",
});

const gallery = document.getElementById("gallery")!;
const status = document.getElementById("status")!;
const form = document.getElementById("search-form") as HTMLFormElement;
const queryInput = document.getElementById("query") as HTMLInputElement;
const searchButton = document.getElementById("search-button") as HTMLButtonElement;

function showStatus(message: string) {
  status.textContent = message;
}

function renderGallery(data: GalleryData) {
  gallery.replaceChildren();

  showStatus(
    `${data.total.toLocaleString()} results found for "${data.query}". Showing ${data.images.length} photographs.`
  );

  if (data.images.length === 0) {
    showStatus("No photographs found. Try another search.");
    return;
  }

  for (const item of data.images) {
    const card = document.createElement("article");
    card.className = "image-card";

    const link = document.createElement("a");
    link.href = item.pageURL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "Open original image on Pixabay";

    const image = document.createElement("img");
    image.src = item.previewURL;
    image.alt = item.title;
    image.loading = "lazy";

    link.appendChild(image);

    const details = document.createElement("div");
    details.className = "image-details";

    const title = document.createElement("div");
    title.className = "image-title";
    title.textContent = item.title;

    const photographer = document.createElement("a");
    photographer.href = item.photographerURL;
    photographer.target = "_blank";
    photographer.rel = "noopener noreferrer";
    photographer.className = "photographer";
    photographer.textContent = `Photo by ${item.photographer}`;

    const dimensions = document.createElement("span");
    dimensions.className = "dimensions";
    dimensions.textContent = `${item.width} × ${item.height}`;

    details.append(title, photographer, dimensions);
    card.append(link, details);
    gallery.appendChild(card);
  }
}

function handleResult(result: {
  structuredContent?: unknown;
  isError?: boolean;
  content?: Array<{ type: string; text?: string }>;
}) {
  if (result.isError) {
    const message =
      result.content?.find((item) => item.type === "text")?.text ??
      "Image search failed.";
    showStatus(message);
    return;
  }

  const data = result.structuredContent as GalleryData | undefined;

  if (!data || !Array.isArray(data.images)) {
    showStatus("No gallery data was returned by the server.");
    return;
  }

  renderGallery(data);
}

app.ontoolresult = (result) => {
  handleResult(result);
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const query = queryInput.value.trim();

  if (!query) return;

  searchButton.disabled = true;
  showStatus(`Searching Pixabay for "${query}"...`);
  gallery.replaceChildren();

  try {
    const result = await app.callServerTool({
      name: "search_pixabay_images",
      arguments: {
        query,
        perPage: 12,
      },
    });

    handleResult(result);
  } catch (error) {
    showStatus(
      error instanceof Error ? error.message : "Search failed."
    );
  } finally {
    searchButton.disabled = false;
  }
});

app.connect().then(() => {
  showStatus("Connected. Search for photographs to get started.");
}).catch((error) => {
  showStatus(
    `Could not connect to the gallery host: ${
      error instanceof Error ? error.message : "Unknown error"
    }`
  );
});
