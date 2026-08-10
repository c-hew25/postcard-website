// ---- Supabase setup ----
const SUPABASE_URL = "https://xdglavfcavfgyaglbyug.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhkZ2xhdmZjYXZmZ3lhZ2xieXVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYyOTAyMzMsImV4cCI6MjEwMTg2NjIzM30.5N80-PnaO8eAV3-ooayuh-epjlnflGOyn6dH14VjkxA";

let supabaseClient = null;
if (window.supabase) {
  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
  );
} else {
  console.error(
    "Supabase library failed to load. Check the CDN script tag in your HTML.",
  );
}

// ---- Get the postcard id from the URL ----
const urlParams = new URLSearchParams(window.location.search);
const postcardId = urlParams.get("id");

const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const postcard = document.getElementById("postcard");
const postcardInner = document.getElementById("postcardInner");
const flipHint = document.getElementById("flipHint");

async function loadPostcard() {
  if (!postcardId || !supabaseClient) {
    showError();
    return;
  }

  const { data: postcardData, error } = await supabaseClient
    .from("postcards")
    .select("*")
    .eq("id", postcardId)
    .single();

  if (error || !postcardData) {
    console.error("Failed to load postcard:", error);
    showError();
    return;
  }

  renderPostcard(postcardData);
}

function showError() {
  loadingState.classList.add("hidden");
  errorState.classList.remove("hidden");
}

function renderPostcard(data) {
  // Photo
  const photoPlaceholder = document.getElementById("photoPlaceholder");
  const photoDisplay = document.getElementById("photoDisplay");
  if (data.photo_url) {
    photoDisplay.src = data.photo_url;
    photoDisplay.classList.remove("hidden");
    photoPlaceholder.classList.add("hidden");
  }

  // Message
  const previewMessage = document.getElementById("previewMessage");
  if (data.message) {
    previewMessage.textContent = data.message;
  }

  // To / From
  document.getElementById("previewTo").textContent = data.to_name || "";
  document.getElementById("previewFrom").textContent = data.from_name || "";

  // Stamp
  const previewStamp = document.getElementById("previewStamp");
  const previewStampBox = document.getElementById("previewStampBox");
  if (data.stamp) {
    previewStamp.src = `images/stamps/stamp${data.stamp}.png`;
    previewStamp.classList.remove("hidden");
    previewStampBox.classList.add("has-stamp");
  }

  // Stickers (static — no editing controls, this is a read-only view)
  const stickerLayer = document.getElementById("stickerLayer");
  if (data.stickers && stickerLayer) {
    data.stickers.forEach((sticker) => {
      const wrapper = document.createElement("div");
      wrapper.className = "sticker-wrapper";
      wrapper.style.left = `${sticker.x}%`;
      wrapper.style.top = `${sticker.y}%`;
      if (sticker.width) wrapper.style.width = `${sticker.width}%`;
      if (sticker.height) wrapper.style.height = `${sticker.height}%`;
      if (sticker.rotation) {
        wrapper.style.transform = `rotate(${sticker.rotation}deg)`;
      }

      const img = document.createElement("img");
      img.src = sticker.src;
      img.className = "placed-sticker";

      wrapper.appendChild(img);
      stickerLayer.appendChild(wrapper);
    });
  }

  // Reveal the postcard, hide the loading message
  loadingState.classList.add("hidden");
  postcard.classList.remove("hidden");
  flipHint.classList.remove("hidden");
}

// ---- Flip behavior ----
if (postcard && postcardInner) {
  postcard.addEventListener("click", () => {
    postcardInner.classList.toggle("flipped");
  });
}

loadPostcard();
