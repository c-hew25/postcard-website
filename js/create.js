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

// Landing page: navigate to upload page
// Clicking "Create a Postcard" always starts a brand new postcard, so we clear out any leftover data from a previous session first
const createBtn = document.getElementById("createBtn");
if (createBtn) {
  createBtn.addEventListener("click", () => {
    sessionStorage.removeItem("postcardData");
    window.location.href = "create.html";
  });
}

// Upload page: Back button navigates to landing page
const backBtn = document.getElementById("backBtn");
if (backBtn) {
  backBtn.addEventListener("click", () => {
    window.location.href = "index.html";
  });
}

// ---- Shared postcard data ----
// This object holds everything about the postcard being created.
// It gets saved to sessionStorage so it survives navigation between create.html, the editor, and preview.html. Later steps (8-11) will add more fields here (to, from, message, stamp, stickers).
function getPostcardData() {
  const saved = sessionStorage.getItem("postcardData");
  return saved ? JSON.parse(saved) : { photo: null };
}

function savePostcardData(data) {
  sessionStorage.setItem("postcardData", JSON.stringify(data));
}

// If the user already has a photo saved (meaning they've completed the
// upload step before, e.g. they clicked "Edit" from the preview page),
// skip straight to the editor section instead of showing the upload step again
const existingDataCheck = getPostcardData();
if (existingDataCheck.photo) {
  showEditorSection();
}

// Upload page: handle photo selection and preview
const uploadBox = document.getElementById("uploadBox");
const photoInput = document.getElementById("photoInput");
const photoPreview = document.getElementById("photoPreview");
const uploadIcon = document.getElementById("uploadIcon");
const uploadText = document.getElementById("uploadText");
const nextBtn = document.getElementById("nextBtn");

// ---- Section switching helpers ----
// These two functions are the single source of truth for which section
// (upload vs editor) is visible on create.html. Everything that needs
// to switch sections (Next, Back, and the "resume where I left off" check) calls one of these instead of manually toggling classes.
function showEditorSection() {
  const editorPageEl = document.getElementById("editorPage");
  const uploadPageInnerEl = document.getElementById("uploadPageInner");
  if (editorPageEl) editorPageEl.classList.remove("hidden");
  if (uploadPageInnerEl) uploadPageInnerEl.classList.add("hidden");
}

function showUploadSection() {
  const editorPageEl = document.getElementById("editorPage");
  const uploadPageInnerEl = document.getElementById("uploadPageInner");
  if (editorPageEl) editorPageEl.classList.add("hidden");
  if (uploadPageInnerEl) uploadPageInnerEl.classList.remove("hidden");
}

if (uploadBox && photoInput) {
  // Clicking anywhere on the box opens the file picker
  // (this also covers "click to change photo" — clicking again after a photo is already shown just reopens the picker)
  uploadBox.addEventListener("click", () => {
    photoInput.click();
  });

  // When the user picks a file, show an instant local preview, then
  // upload it to Supabase Storage in the background
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (!file) return;

    // Show an instant preview using the local file (fast, no waiting on the network) — this is just for display, not what gets saved
    const reader = new FileReader();
    reader.onload = (e) => {
      photoPreview.src = e.target.result;
      photoPreview.classList.remove("hidden");
      uploadIcon.classList.add("hidden");
      uploadText.classList.add("hidden");
    };
    reader.readAsDataURL(file);

    // Upload the actual file to Supabase Storage
    uploadPhotoToSupabase(file);
  });

  async function uploadPhotoToSupabase(file) {
    // Give the file a unique name so multiple users' uploads don't collide
    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

    const { error: uploadError } = await supabaseClient.storage
      .from("postcard-photos")
      .upload(fileName, file);

    if (uploadError) {
      console.error("Photo upload failed:", uploadError);
      alert("Sorry, the photo upload failed. Please try again.");
      return;
    }

    // Get the public URL for the uploaded file
    const { data: urlData } = supabaseClient.storage
      .from("postcard-photos")
      .getPublicUrl(fileName);

    // Save the public URL (not the base64 string) into our shared data
    const data = getPostcardData();
    data.photo = urlData.publicUrl;
    savePostcardData(data);
  }

  // If a photo was already uploaded earlier (e.g. user navigated back to this page), restore the preview from sessionStorage
  const existingData = getPostcardData();
  if (existingData.photo) {
    photoPreview.src = existingData.photo;
    photoPreview.classList.remove("hidden");
    uploadIcon.classList.add("hidden");
    uploadText.classList.add("hidden");
  }
}

// Upload page: "Next" button requires a photo before moving to the editor
if (nextBtn) {
  nextBtn.addEventListener("click", () => {
    const data = getPostcardData();
    if (!data.photo) {
      alert("Please upload a photo first!");
      return;
    }
    showEditorSection();
  });
}

// Editor page: handle To/From/message typing + character counters
const toInput = document.getElementById("toInput");
const fromInput = document.getElementById("fromInput");
const msgInput = document.getElementById("msgInput");
const toCount = document.getElementById("toCount");
const fromCount = document.getElementById("fromCount");
const msgCount = document.getElementById("msgCount");

const previewTo = document.getElementById("previewTo");
const previewFrom = document.getElementById("previewFrom");
const previewMessage = document.getElementById("previewMessage");

if (toInput && fromInput && msgInput) {
  // Restore any previously typed values (e.g. if user navigated back)
  const existingData = getPostcardData();
  if (existingData.to) toInput.value = existingData.to;
  if (existingData.from) fromInput.value = existingData.from;
  if (existingData.message) msgInput.value = existingData.message;

  // Keep counters + live preview in sync with whatever is currently in the fields
  function updateCounts() {
    toCount.textContent = `${toInput.value.length}/25`;
    fromCount.textContent = `${fromInput.value.length}/25`;
    msgCount.textContent = `${msgInput.value.length}/320`;
  }

  function updatePreview() {
    previewTo.textContent = toInput.value || "name";
    previewFrom.textContent = fromInput.value || "name";
    if (previewMessage) {
      previewMessage.textContent = msgInput.value;
    }
  }

  updateCounts();
  updatePreview();

  // Save "to" as the user types
  toInput.addEventListener("input", () => {
    const data = getPostcardData();
    data.to = toInput.value;
    savePostcardData(data);
    updateCounts();
    updatePreview();
  });

  // Save "from" as the user types
  fromInput.addEventListener("input", () => {
    const data = getPostcardData();
    data.from = fromInput.value;
    savePostcardData(data);
    updateCounts();
    updatePreview();
  });

  // Save "message" as the user types
  msgInput.addEventListener("input", () => {
    const data = getPostcardData();
    data.message = msgInput.value;
    savePostcardData(data);
    updateCounts();
    updatePreview();
  });
}

// Editor page: handle stamp selection
const stampOptions = document.querySelectorAll(".stamp-option");
const previewStamp = document.getElementById("previewStamp");
const previewStampBox = document.getElementById("previewStampBox");

if (stampOptions.length > 0) {
  // Restore previously selected stamp (if any)
  const existingData = getPostcardData();
  if (existingData.stamp) {
    applyStampSelection(existingData.stamp);
  }

  stampOptions.forEach((option) => {
    option.addEventListener("click", () => {
      const stampNumber = option.dataset.stamp;
      applyStampSelection(stampNumber);

      // Save the choice
      const data = getPostcardData();
      data.stamp = stampNumber;
      savePostcardData(data);
    });
  });

  function applyStampSelection(stampNumber) {
    // Clear "selected" styling from all stamp buttons, then mark the right one
    stampOptions.forEach((opt) => opt.classList.remove("selected"));
    const chosenOption = document.querySelector(
      `.stamp-option[data-stamp="${stampNumber}"]`,
    );
    if (chosenOption) chosenOption.classList.add("selected");

    // Show the chosen stamp image in the postcard preview, and hide the dashed placeholder border since a real stamp is now showing
    previewStamp.src = `images/stamps/stamp${stampNumber}.png`;
    previewStamp.classList.remove("hidden");
    previewStampBox.classList.add("has-stamp");
  }
}

// Editor page: handle adding stickers onto the postcard back
const stickerOptions = document.querySelectorAll(".sticker-option");
const stickerLayer = document.getElementById("stickerLayer");

if (stickerOptions.length > 0 && stickerLayer) {
  // Restore any previously placed stickers (if any)
  const existingData = getPostcardData();
  if (existingData.stickers) {
    existingData.stickers.forEach((sticker) => {
      renderSticker(sticker);
    });
  }

  stickerOptions.forEach((option) => {
    option.addEventListener("click", (event) => {
      event.stopPropagation();

      const stickerNumber = option.dataset.sticker;

      // Basic default placement for now — Phase 3 will make these draggable
      const newSticker = {
        id: Date.now(), // simple unique id for this placed sticker
        src: `images/stickers/sticker${stickerNumber}.png`,
        x: 40, // % from left
        y: 40, // % from top
      };

      renderSticker(newSticker);

      // Save into shared postcard data
      const data = getPostcardData();
      if (!data.stickers) data.stickers = [];
      data.stickers.push(newSticker);
      savePostcardData(data);
    });
  });

  let selectedStickerEl = null;

  function renderSticker(sticker) {
    // Wrap the sticker image and its delete button together so they move as one unit when dragged/resized/rotated
    const wrapper = document.createElement("div");
    wrapper.className = "sticker-wrapper";
    wrapper.style.left = `${sticker.x}%`;
    wrapper.style.top = `${sticker.y}%`;
    if (sticker.width) wrapper.style.width = `${sticker.width}%`;
    if (sticker.height) wrapper.style.height = `${sticker.height}%`;
    if (sticker.rotation) {
      wrapper.style.transform = `rotate(${sticker.rotation}deg)`;
      wrapper.dataset.rotation = sticker.rotation;
    }
    wrapper.dataset.stickerId = sticker.id;

    const img = document.createElement("img");
    img.src = sticker.src;
    img.className = "placed-sticker";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "sticker-delete hidden";
    deleteBtn.textContent = "\u00d7"; // × character
    deleteBtn.setAttribute("aria-label", "Delete sticker");

    deleteBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteSticker(wrapper);
    });

    wrapper.appendChild(img);
    wrapper.appendChild(deleteBtn);

    wrapper.addEventListener("click", (event) => {
      event.stopPropagation();
      selectSticker(wrapper);
    });

    stickerLayer.appendChild(wrapper);
  }

  let stickerMoveable = null;

  function selectSticker(img) {
    // If this sticker is already the selected one, do nothing
    if (selectedStickerEl === img) {
      return;
    }

    // Deselect whatever was selected before
    if (selectedStickerEl) {
      selectedStickerEl.classList.remove("selected");
      const prevDeleteBtn = selectedStickerEl.querySelector(".sticker-delete");
      if (prevDeleteBtn) prevDeleteBtn.classList.add("hidden");
    }
    selectedStickerEl = img;
    img.classList.add("selected");
    const deleteBtn = img.querySelector(".sticker-delete");
    if (deleteBtn) deleteBtn.classList.remove("hidden");

    // Convert this sticker's position from % to px ONLY the first time
    // it's ever selected — once converted, it stays in px permanently
    // (re-converting an already-px value as if it were % would send the sticker flying off-screen)
    if (img.dataset.positioned !== "px") {
      const layerRect = stickerLayer.getBoundingClientRect();
      const currentLeftPercent = parseFloat(img.style.left);
      const currentTopPercent = parseFloat(img.style.top);
      img.style.left = `${(currentLeftPercent / 100) * layerRect.width}px`;
      img.style.top = `${(currentTopPercent / 100) * layerRect.height}px`;
      img.dataset.positioned = "px";
    }

    // Destroy any previous Moveable instance before creating a new one
    if (stickerMoveable) {
      stickerMoveable.destroy();
    }

    stickerMoveable = new Moveable(stickerLayer, {
      target: img,
      draggable: true,
      resizable: true,
      keepRatio: true,
      renderDirections: ["nw", "ne", "sw", "se"],
      rotatable: true,
      throttleRotate: 1,
    });

    stickerMoveable.on("drag", ({ target, left, top }) => {
      const layerRect = stickerLayer.getBoundingClientRect();
      const maxLeft = layerRect.width - target.offsetWidth;
      const maxTop = layerRect.height - target.offsetHeight;

      const clampedLeft = Math.min(Math.max(left, 0), maxLeft);
      const clampedTop = Math.min(Math.max(top, 0), maxTop);

      target.style.left = `${clampedLeft}px`;
      target.style.top = `${clampedTop}px`;
    });

    stickerMoveable.on("dragEnd", () => {
      saveStickerPosition(img);
    });

    stickerMoveable.on("resize", ({ target, width, height, drag }) => {
      const layerRect = stickerLayer.getBoundingClientRect();

      // Keep the sticker from growing past the postcard's edges given
      // its (possibly new) position
      const maxWidth = layerRect.width - drag.left;
      const maxHeight = layerRect.height - drag.top;
      const clampedWidth = Math.min(width, maxWidth);
      const clampedHeight = Math.min(height, maxHeight);

      const maxLeft = layerRect.width - clampedWidth;
      const maxTop = layerRect.height - clampedHeight;
      const clampedLeft = Math.min(Math.max(drag.left, 0), maxLeft);
      const clampedTop = Math.min(Math.max(drag.top, 0), maxTop);

      target.style.width = `${clampedWidth}px`;
      target.style.height = `${clampedHeight}px`;
      target.style.left = `${clampedLeft}px`;
      target.style.top = `${clampedTop}px`;
    });

    stickerMoveable.on("resizeEnd", () => {
      saveStickerPosition(img);
    });

    stickerMoveable.on("rotate", ({ target, rotate }) => {
      target.style.transform = `rotate(${rotate}deg)`;
      target.dataset.rotation = rotate;
    });

    stickerMoveable.on("rotateEnd", () => {
      saveStickerPosition(img);
    });
  }

  function deselectSticker() {
    if (selectedStickerEl) {
      selectedStickerEl.classList.remove("selected");
      const deleteBtn = selectedStickerEl.querySelector(".sticker-delete");
      if (deleteBtn) deleteBtn.classList.add("hidden");
      selectedStickerEl = null;
    }
    if (stickerMoveable) {
      stickerMoveable.destroy();
      stickerMoveable = null;
    }
  }

  function deleteSticker(wrapper) {
    const stickerId = wrapper.dataset.stickerId;

    // If this sticker is currently selected, clean up its Moveable instance first so we don't leave a dangling reference to a removed element
    if (selectedStickerEl === wrapper) {
      selectedStickerEl = null;
      if (stickerMoveable) {
        stickerMoveable.destroy();
        stickerMoveable = null;
      }
    }

    // Remove it from the page
    wrapper.remove();

    // Remove it from saved data
    const data = getPostcardData();
    if (data.stickers) {
      data.stickers = data.stickers.filter(
        (s) => String(s.id) !== String(stickerId),
      );
      savePostcardData(data);
    }
  }

  function saveStickerPosition(img) {
    // Convert the sticker's current px position/size back to % before saving, so everything stays in the right relative spot if the postcard is displayed at a different size later
    const layerRect = stickerLayer.getBoundingClientRect();
    const leftPx = parseFloat(img.style.left);
    const topPx = parseFloat(img.style.top);
    const widthPx = img.offsetWidth;
    const heightPx = img.offsetHeight;
    const rotation = parseFloat(img.dataset.rotation) || 0;

    const xPercent = (leftPx / layerRect.width) * 100;
    const yPercent = (topPx / layerRect.height) * 100;
    const widthPercent = (widthPx / layerRect.width) * 100;
    const heightPercent = (heightPx / layerRect.height) * 100;

    const data = getPostcardData();
    const stickerId = img.dataset.stickerId;
    const stickerRecord = data.stickers.find(
      (s) => String(s.id) === String(stickerId),
    );
    if (stickerRecord) {
      stickerRecord.x = xPercent;
      stickerRecord.y = yPercent;
      stickerRecord.width = widthPercent;
      stickerRecord.height = heightPercent;
      stickerRecord.rotation = rotation;
      savePostcardData(data);
    }
  }

  // Clicking anywhere outside a sticker deselects the current one
  document.addEventListener("click", () => {
    deselectSticker();
  });
}

// Editor page: Preview button saves the completed postcard to Supabase,
// then navigates to preview.html
const previewBtn = document.getElementById("previewBtn");
if (previewBtn) {
  previewBtn.addEventListener("click", async () => {
    const data = getPostcardData();

    previewBtn.disabled = true;
    previewBtn.textContent = "Saving...";

    const { data: insertedRow, error } = await supabaseClient
      .from("postcards")
      .insert({
        to_name: data.to || "",
        from_name: data.from || "",
        message: data.message || "",
        stamp: data.stamp || "",
        stickers: data.stickers || [],
        photo_url: data.photo || "",
      })
      .select()
      .single();

    previewBtn.disabled = false;
    previewBtn.textContent = "Preview";

    if (error) {
      console.error("Failed to save postcard:", error);
      alert(
        "Sorry, something went wrong saving your postcard. Please try again.",
      );
      return;
    }

    // Save the database row's unique id so later steps (Share page,
    // view.html) know which postcard to link to / load
    data.id = insertedRow.id;
    savePostcardData(data);

    window.location.href = "preview.html";
  });
}

// Editor page: editorBackBtn switches back to the upload section
// (no page reload — just toggling visibility, since both sections
// live on the same create.html page)
const editorBackBtn = document.getElementById("editorBackBtn");
if (editorBackBtn) {
  editorBackBtn.addEventListener("click", () => {
    showUploadSection();
  });
}
