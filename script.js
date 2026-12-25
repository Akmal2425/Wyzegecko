const SUPABASE_URL = "https://vhxldsewilsvhxwvdkxc.supabase.co";
const SUPABASE_KEY = "sb_publishable_fDfz9XYMfKofQxhc33qCSQ_Hp45tmFI";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let geckoData = [];
let filteredList = [];
let activeDetailIndex = -1;
let activePhotoIndex = 0;
let isZoomed = false;
let selectedKategori = "all";
const nomorWA = "6285777902297";

function getGeckoPhotos(gecko) {
    let rawList = [];
    if (Array.isArray(gecko.foto_urls) && gecko.foto_urls.length > 0) {
        rawList = gecko.foto_urls;
    } else if (gecko.foto_url) {
        rawList = [gecko.foto_url];
    }
    const cleanUnique = [...new Set(rawList.filter(Boolean))];
    return cleanUnique.slice(0, 5);
}

function formatRupiah(angka) {
    return "Rp " + Number(angka || 0).toLocaleString("id-ID");
}

function updatePriceLabel() {
    const maxPrice = parseInt(document.getElementById("price-range").value, 10);
    document.getElementById("price-max-label").innerText = formatRupiah(maxPrice);
    renderCatalog();
}

function filterKategori(kat) {
    selectedKategori = kat;
    document.querySelectorAll(".cat-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.cat === kat);
    });
    renderCatalog();
}

function filterPromoOnly() {
    const checkbox = document.getElementById("promo-only");
    checkbox.checked = true;
    renderCatalog();
}

async function fetchCatalogForGrid() {
    const grid = document.getElementById("gecko-grid");
    grid.innerHTML = `<p style="color:#5E514B; font-size:0.9rem;">Memuat katalog dari database...</p>`;

    const { data, error } = await db
        .from("gecko_catalog")
        .select("*")
        .eq("status", "For Sale")
        .order("created_at", { ascending: false });

    if (error) {
        grid.innerHTML = `<p style="color:#A64522; font-size:0.9rem;">Gagal memuat katalog: ${error.message}</p>`;
        return;
    }

    geckoData = data || [];
    renderCatalog();
}

function renderCatalog() {
    const grid = document.getElementById("gecko-grid");
    if (!grid) return;

    const maxPrice = parseInt(document.getElementById("price-range").value, 10);
    const sortBy = document.getElementById("sort-select").value;
    const promoOnly = document.getElementById("promo-only").checked;

    filteredList = geckoData.filter((item) => {
        const matchKat = selectedKategori === "all" || item.kategori === selectedKategori;
        const matchPrice = Number(item.harga) <= maxPrice;
        const matchPromo = !promoOnly || Boolean(item.promo);
        return matchKat && matchPrice && matchPromo;
    });

    if (sortBy === "price-asc") {
        filteredList.sort((a, b) => Number(a.harga) - Number(b.harga));
    } else if (sortBy === "price-desc") {
        filteredList.sort((a, b) => Number(b.harga) - Number(a.harga));
    }

    grid.innerHTML = "";

    if (filteredList.length === 0) {
        grid.innerHTML = `<p style="color:#5E514B; font-size:0.9rem;">Belum ada stok gecko yang cocok dengan filter saat ini.</p>`;
        return;
    }

    filteredList.forEach((gecko) => {
        const photos = getGeckoPhotos(gecko);
        const mainPhoto = photos[0] || "";

        const card = document.createElement("div");
        card.className = "gecko-card";
        card.onclick = () => {
            window.location.href = `detail.html?id=${encodeURIComponent(gecko.id)}`;
        };

        const promoBadge = gecko.promo
            ? `<span class="promo-label">${gecko.promo}</span>`
            : "";

        const labelKode = gecko.kode_id ? ` • ${gecko.kode_id}` : "";

        card.innerHTML = `
            ${promoBadge}
            <img src="${mainPhoto}" alt="${gecko.morph}">
            <div class="gecko-info">
                <span class="badge-sex">${gecko.kategori}${labelKode}</span>
                <h3>${gecko.morph}</h3>
                <p class="gecko-dob">DOB: ${gecko.dob || "-"}</p>
                <p class="gecko-price">${formatRupiah(gecko.harga)}</p>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function initDetailPage() {
    const contentEl = document.getElementById("detail-view-content");
    if (!contentEl) return;

    const params = new URLSearchParams(window.location.search);
    const targetId = params.get("id");

    const { data, error } = await db
        .from("gecko_catalog")
        .select("*")
        .eq("status", "For Sale")
        .order("created_at", { ascending: false });

    if (error) {
        contentEl.innerHTML = `<p style="color:#A64522; font-size:0.9rem;">Gagal memuat detail: ${error.message}</p>`;
        return;
    }

    filteredList = data || [];
    if (filteredList.length === 0) {
        contentEl.innerHTML = `<p style="color:#5E514B; font-size:0.9rem;">Stok gecko tidak ditemukan atau sudah terjual.</p>`;
        return;
    }

    const foundIdx = targetId
        ? filteredList.findIndex((item) => String(item.id) === String(targetId))
        : 0;

    openDetailView(foundIdx >= 0 ? foundIdx : 0, 0, false);
}

function openDetailView(index, photoIdx = 0, keepZoom = false) {
    if (index < 0 || index >= filteredList.length) return;
    activeDetailIndex = index;
    if (!keepZoom) {
        isZoomed = false;
    }

    const gecko = filteredList[index];
    document.title = `${gecko.morph} | wyzégecko`;

    const photos = getGeckoPhotos(gecko);
    const totalPhotos = photos.length;
    activePhotoIndex = totalPhotos > 0
        ? ((photoIdx % totalPhotos) + totalPhotos) % totalPhotos
        : 0;

    const contentEl = document.getElementById("detail-view-content");
    const prevBtn = document.getElementById("prev-gecko-btn");
    const nextBtn = document.getElementById("next-gecko-btn");

    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === filteredList.length - 1;

    const slidesHtml = totalPhotos > 0
        ? `<div class="slider-viewport">
            <div class="slider-track" style="transform: translateX(-${activePhotoIndex * 100}%);">
                ${photos.map((url, pIdx) => `
                    <div class="slider-slide">
                        <img
                            src="${url}"
                            alt="${gecko.morph} foto ${pIdx + 1}"
                            class="${pIdx === activePhotoIndex && isZoomed ? "is-zoomed" : ""}"
                            onclick="toggleZoomPhoto()"
                        >
                    </div>
                `).join("")}
            </div>
            <div class="zoom-controls">
                <button type="button" class="zoom-btn ${isZoomed ? "active" : ""}" onclick="toggleZoomPhoto()">
                    ${isZoomed ? "Reset Zoom" : "Zoom +"}
                </button>
            </div>
            ${totalPhotos > 1 ? `
                <button type="button" class="slider-arrow prev" onclick="slideDetailPhoto(-1)" aria-label="Foto sebelumnya">‹</button>
                <button type="button" class="slider-arrow next" onclick="slideDetailPhoto(1)" aria-label="Foto berikutnya">›</button>
                <span class="slider-counter">${activePhotoIndex + 1} / ${totalPhotos}</span>
            ` : ""}
           </div>`
        : `<div class="slider-viewport"><p style="padding:24px; text-align:center;">Belum ada foto.</p></div>`;

    const thumbsHtml = totalPhotos > 1
        ? `<div class="detail-thumbs-row">
            ${photos.map((url, pIdx) => `
                <button type="button" class="detail-thumb-btn ${pIdx === activePhotoIndex ? "active" : ""}" onclick="selectDetailPhoto(${pIdx})">
                    <img src="${url}" alt="${gecko.morph} thumbnail ${pIdx + 1}">
                </button>
            `).join("")}
           </div>`
        : "";

    const labelKode = gecko.kode_id ? ` • ${gecko.kode_id}` : "";
    const pesanWA = encodeURIComponent(
        `Halo wyzégecko, saya ingin recheck & menanyakan stok:\n${gecko.kode_id ? `- ID: ${gecko.kode_id}\n` : ""}- Morph: ${gecko.morph}\n- Kategori: ${gecko.kategori}\n- Harga: ${formatRupiah(gecko.harga)}${gecko.promo ? `\n- Promo: ${gecko.promo}` : ""}`
    );

    contentEl.innerHTML = `
        <div class="detail-media-col">
            ${slidesHtml}
            ${thumbsHtml}
            <div class="detail-specs-box">
                <p><strong>KONDISI :</strong> ${gecko.deskripsi || "-"}</p>
                <p><strong>DOB :</strong> ${gecko.dob || "-"}</p>
                <p><strong>ESTIMASI BERAT :</strong> ${gecko.berat_gram ? `${gecko.berat_gram} gram` : "-"}</p>
            </div>
        </div>

        <div class="detail-info-col">
            <div class="detail-badges">
                <span class="badge-sex">${gecko.kategori}${labelKode}</span>
                ${gecko.promo ? `<span class="badge-promo-inline">${gecko.promo}</span>` : ""}
            </div>
            <h2 class="detail-title">${gecko.morph}</h2>
            <p class="detail-price">${formatRupiah(gecko.harga)}</p>
            <p class="detail-recheck-note">
                Klik foto atau tombol Zoom + untuk memperbesar bagian tertentu, lalu cek seluruh foto (${totalPhotos} foto), kondisi, dan DOB sebelum menghubungi admin.
            </p>
            <a href="https://wa.me/${nomorWA}?text=${pesanWA}" target="_blank" class="btn-chat-wa">
                CHAT SEKARANG 💬
            </a>
        </div>
    `;
}

function toggleZoomPhoto() {
    if (activeDetailIndex === -1) return;
    isZoomed = !isZoomed;
    openDetailView(activeDetailIndex, activePhotoIndex, true);
}

function slideDetailPhoto(delta) {
    if (activeDetailIndex === -1) return;
    openDetailView(activeDetailIndex, activePhotoIndex + delta, false);
}

function selectDetailPhoto(pIdx) {
    if (activeDetailIndex === -1) return;
    openDetailView(activeDetailIndex, pIdx, false);
}

function stepDetailGecko(delta) {
    const nextIdx = activeDetailIndex + delta;
    if (nextIdx >= 0 && nextIdx < filteredList.length) {
        const nextItem = filteredList[nextIdx];
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("id", nextItem.id);
        window.history.replaceState({}, "", nextUrl);
        openDetailView(nextIdx, 0, false);
    }
}

if (document.getElementById("gecko-grid")) {
    fetchCatalogForGrid();
} else if (document.getElementById("detail-view-content")) {
    initDetailPage();
}