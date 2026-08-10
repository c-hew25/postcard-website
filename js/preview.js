// ---- Shared postcard data helpers ----
// (same pattern as create.js, so preview.html can read what was saved)
function getPostcardData() {
  const saved = sessionStorage.getItem("postcardData");
  return saved ? JSON.parse(saved) : null;
}

const postcardData = getPostcardData();

// ---- Flip behavior ----
const postcard = document.getElementById("postcard");
const postcardInner = document.getElementById("postcardInner");

if (postcard && postcardInner) {
  postcard.addEventListener("click", () => {
    postcardInner.classList.toggle("flipped");
  });
}

// ---- Rebuild the postcard from saved data ----
if (postcardData) {
  // Photo
  const photoPlaceholder = document.getElementById("photoPlaceholder");
  const photoDisplay = document.getElementById("photoDisplay");
  if (postcardData.photo) {
    photoDisplay.src = postcardData.photo;
    photoDisplay.classList.remove("hidden");
    photoPlaceholder.classList.add("hidden");
  }

  // Message
  const previewMessage = document.getElementById("previewMessage");
  if (postcardData.message) {
    previewMessage.textContent = postcardData.message;
  }

  // To / From
  const previewTo = document.getElementById("previewTo");
  const previewFrom = document.getElementById("previewFrom");
  previewTo.textContent = postcardData.to || "";
  previewFrom.textContent = postcardData.from || "";

  // Stamp
  const previewStamp = document.getElementById("previewStamp");
  const previewStampBox = document.getElementById("previewStampBox");
  if (postcardData.stamp) {
    previewStamp.src = `images/stamps/stamp${postcardData.stamp}.png`;
    previewStamp.classList.remove("hidden");
    previewStampBox.classList.add("has-stamp");
  }

  // Stickers (static — no drag/resize/rotate controls on the preview page)
  const stickerLayer = document.getElementById("stickerLayer");
  if (postcardData.stickers && stickerLayer) {
    postcardData.stickers.forEach((sticker) => {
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
} else {
  console.warn(
    "No postcard data found — user may have navigated here directly.",
  );
}

// "Edit" button navigates back to the editor
// (all data is already in sessionStorage, so create.html will restore everything automatically when it loads)
const editBtn = document.getElementById("editBtn");
if (editBtn) {
  editBtn.addEventListener("click", () => {
    window.location.href = "create.html";
  });
}

// ---- Share button: reveal the shareable link ----
const shareBtn = document.getElementById("shareBtn");
const shareSection = document.getElementById("shareSection");
const shareLinkInput = document.getElementById("shareLinkInput");
const copyLinkBtn = document.getElementById("copyLinkBtn");

const previewButtons = document.getElementById("previewButtons");

if (shareBtn && postcardData && postcardData.id) {
  shareBtn.addEventListener("click", () => {
    // Build the shareable URL using this postcard's unique database id
    const shareUrl = `${window.location.origin}${window.location.pathname.replace("preview.html", "view.html")}?id=${postcardData.id}`;
    shareLinkInput.value = shareUrl;
    shareSection.classList.remove("hidden");

    // Hide the Edit/Share buttons now that the link is showing
    if (previewButtons) previewButtons.classList.add("hidden");
  });
}

if (copyLinkBtn) {
  copyLinkBtn.addEventListener("click", async () => {
    let copied = false;

    // Try the modern Clipboard API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(shareLinkInput.value);
        copied = true;
      } catch (err) {
        console.warn("Clipboard API failed, falling back:", err);
      }
    }

    // Fallback: select the text and use the older copy command
    if (!copied) {
      shareLinkInput.removeAttribute("readonly");
      shareLinkInput.select();
      shareLinkInput.setSelectionRange(0, shareLinkInput.value.length);
      try {
        copied = document.execCommand("copy");
      } catch (err) {
        console.error("Fallback copy failed:", err);
      }
      shareLinkInput.setAttribute("readonly", true);
    }

    if (copied) {
      copyLinkBtn.textContent = "Copied!";
      setTimeout(() => {
        copyLinkBtn.textContent = "Copy";
      }, 1500);
    } else {
      alert("Couldn't copy automatically — please copy the link manually.");
    }
  });
}
