/**
 * README (Usage & Deployment)
 * ---------------------------
 * 1) OMDb API Key
 *    - This demo already uses the public test key:
 *         const OMDB_API_KEY = "90ea21b7";
 *    - If you have your own key from the OMDb website, replace the value above
 *      with your key. No other code changes are required.
 *
 * 2) Local Development
 *    - Place `index.html`, `styles.css`, and `app.js` in the same folder.
 *    - Open `index.html` directly in a browser OR serve the folder with any
 *      static HTTP server (e.g. `npx serve .`).
 *
 * 3) Deploying to Vercel
 *    - Create a new folder/repo containing ONLY:
 *        - index.html
 *        - styles.css
 *        - app.js
 *    - Push it to GitHub (or another Git provider) or use Vercel's "Import
 *      Project" and point it at this folder/repo.
 *    - In Vercel:
 *        - Choose "Other" / "Static Site" as the framework.
 *        - Set the root directory to the folder containing these three files.
 *        - You do NOT need any build command – Vercel will serve `index.html`
 *          as-is.
 *        - Optionally, configure an environment variable for your API key and
 *          read it in `app.js` instead of hard-coding it.
 *    - Once deployed, Vercel will give you a URL where this Netflix-style
 *      landing page is live.
 */

const OMDB_API_KEY = "90ea21b7";
const OMDB_BASE_URL = "https://www.omdbapi.com/";

/**
 * Each row keeps its own pagination state ("cursor") so horizontal scrolling
 * can lazily fetch more pages as you approach the end.
 */
const rowState = {
  // rowKey: { query, page, isLoading, hasMore }
};

document.addEventListener("DOMContentLoaded", () => {
  // Wire up logout button for authenticated homepage
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      try {
        window.localStorage.removeItem("omdb_loggedInUser");
      } catch (e) {
        // ignore storage errors, still redirect
      }
      window.location.href = "login.html";
    });
  }

  const rowsConfig = [
    { key: "trending", query: "batman" },
    { key: "popular", query: "avengers" },
    { key: "top-picks", query: "harry potter" }
  ];

  rowsConfig.forEach(({ key, query }) => {
    initializeRow(key, query);
  });

  setupSearchRow();
  setupModalGlobalHandlers();
});

/**
 * Initialize a static row with its starting query and attach scroll listeners.
 */
function initializeRow(rowKey, query) {
  const rowElement = document.querySelector(`.row[data-row-key="${rowKey}"]`);
  if (!rowElement) return;

  const scroller = rowElement.querySelector(".row-scroller");
  const leftBtn = rowElement.querySelector(".scroll-btn-left");
  const rightBtn = rowElement.querySelector(".scroll-btn-right");

  rowState[rowKey] = {
    query,
    page: 1,
    isLoading: false,
    hasMore: true
  };

  // Initial load
  loadNextPageForRow(rowKey);

  // Horizontal scroll buttons
  leftBtn.addEventListener("click", () => {
    scroller.scrollBy({ left: -scroller.clientWidth * 0.9, behavior: "smooth" });
  });

  rightBtn.addEventListener("click", () => {
    scroller.scrollBy({ left: scroller.clientWidth * 0.9, behavior: "smooth" });
  });

  // Infinite-like pagination when near horizontal end
  scroller.addEventListener("scroll", () => {
    const threshold = 400; // px from the right edge
    if (
      scroller.scrollLeft + scroller.clientWidth >=
      scroller.scrollWidth - threshold
    ) {
      loadNextPageForRow(rowKey);
    }
  });
}

/**
 * Set up search bar behavior and row-specific pagination state.
 */
function setupSearchRow() {
  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("search-input");

  if (!searchForm || !searchInput) return;

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = searchInput.value.trim();
    if (!query) return;

    const rowKey = "search";
    const searchRow = document.querySelector(`.row[data-row-key="${rowKey}"]`);
    const scroller = searchRow.querySelector(".row-scroller");
    const titleEl = document.getElementById("search-row-title");

    // Update title to show current query
    titleEl.textContent = `Search Results for "${query}"`;
    searchRow.classList.remove("hidden");

    // Reset row state & content for a fresh search
    rowState[rowKey] = {
      query,
      page: 1,
      isLoading: false,
      hasMore: true
    };
    scroller.innerHTML = "";

    // Ensure the search row is in view
    searchRow.scrollIntoView({ behavior: "smooth", block: "start" });

    // If scroll handlers not yet attached, attach them once
    if (!searchRow.dataset.initialized) {
      const leftBtn = searchRow.querySelector(".scroll-btn-left");
      const rightBtn = searchRow.querySelector(".scroll-btn-right");

      leftBtn.addEventListener("click", () => {
        scroller.scrollBy({
          left: -scroller.clientWidth * 0.9,
          behavior: "smooth"
        });
      });

      rightBtn.addEventListener("click", () => {
        scroller.scrollBy({
          left: scroller.clientWidth * 0.9,
          behavior: "smooth"
        });
      });

      scroller.addEventListener("scroll", () => {
        const threshold = 400;
        if (
          scroller.scrollLeft + scroller.clientWidth >=
          scroller.scrollWidth - threshold
        ) {
          loadNextPageForRow(rowKey);
        }
      });

      searchRow.dataset.initialized = "true";
    }

    // Load first page for this query
    loadNextPageForRow(rowKey);
  });
}

/**
 * Fetch the next OMDb search page for a given row and append cards.
 */
async function loadNextPageForRow(rowKey) {
  const state = rowState[rowKey];
  if (!state || state.isLoading || !state.hasMore) return;

  const rowElement = document.querySelector(`.row[data-row-key="${rowKey}"]`);
  if (!rowElement) return;

  const scroller = rowElement.querySelector(".row-scroller");
  const { query, page } = state;

  state.isLoading = true;

  try {
    const url = `${OMDB_BASE_URL}?apikey=${encodeURIComponent(
      OMDB_API_KEY
    )}&s=${encodeURIComponent(query)}&page=${page}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.Response === "False") {
      // If nothing was loaded yet, show a simple row-level message.
      if (page === 1 && !scroller.querySelector(".row-empty-message")) {
        const msg = document.createElement("div");
        msg.className = "row-empty-message";
        msg.textContent =
          data.Error === "Too many results."
            ? "Too many results. Refine your search."
            : "No results found.";
        scroller.appendChild(msg);
      }
      state.hasMore = false;
      return;
    }

    const movies = data.Search || [];
    if (!movies.length) {
      state.hasMore = false;
      return;
    }

    movies.forEach((movie) => {
      const card = createPosterCard(movie);
      scroller.appendChild(card);
    });

    // OMDb returns totalResults and 10 items per page
    const totalResults = parseInt(data.totalResults, 10) || 0;
    const maxPage = Math.ceil(totalResults / 10);
    state.page += 1;
    state.hasMore = state.page <= maxPage;
  } catch (error) {
    console.error(`Failed to fetch page ${state.page} for row ${rowKey}`, error);
    if (state.page === 1 && !scroller.querySelector(".row-empty-message")) {
      const msg = document.createElement("div");
      msg.className = "row-empty-message";
      msg.textContent = "Error loading titles. Please try again.";
      scroller.appendChild(msg);
    }
    state.hasMore = false;
  } finally {
    state.isLoading = false;
  }
}

/**
 * Build a poster card element for a given OMDb search result.
 */
function createPosterCard(movie) {
  const { Poster, Title, Year, imdbID } = movie;
  const card = document.createElement("div");
  card.className = "poster-card";
  card.dataset.imdbId = imdbID;

  const img = document.createElement("img");
  img.src =
    Poster && Poster !== "N/A"
      ? Poster
      : "https://via.placeholder.com/300x450?text=No+Image";
  img.alt = Title || "Poster";

  const overlayTitle = document.createElement("div");
  overlayTitle.className = "poster-card-title";
  overlayTitle.textContent = Year ? `${Title} (${Year})` : Title;

  card.appendChild(img);
  card.appendChild(overlayTitle);

  card.addEventListener("click", () => {
    if (imdbID) {
      openMovieModal(imdbID);
    }
  });

  return card;
}

/**
 * Modal handling
 */
function setupModalGlobalHandlers() {
  const modal = document.getElementById("movie-modal");
  const backdrop = modal.querySelector(".modal-backdrop");
  const closeBtn = document.getElementById("modal-close-btn");

  backdrop.addEventListener("click", closeMovieModal);
  closeBtn.addEventListener("click", closeMovieModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) {
      closeMovieModal();
    }
  });
}

/**
 * Open the modal and load movie details from OMDb by imdbID.
 */
async function openMovieModal(imdbID) {
  const modal = document.getElementById("movie-modal");
  const loadingEl = document.getElementById("modal-loading");
  const errorEl = document.getElementById("modal-error");
  const posterEl = document.getElementById("modal-poster");
  const titleEl = document.getElementById("modal-title");
  const metaEl = document.getElementById("modal-meta");
  const ratingEl = document.getElementById("modal-rating");
  const genreEl = document.getElementById("modal-genre");
  const plotEl = document.getElementById("modal-plot");

  // Reset content
  errorEl.textContent = "";
  errorEl.classList.add("hidden");
  loadingEl.classList.remove("hidden");
  titleEl.textContent = "";
  metaEl.textContent = "";
  ratingEl.textContent = "";
  genreEl.textContent = "";
  plotEl.textContent = "";
  posterEl.src = "";
  posterEl.alt = "Poster";

  modal.classList.remove("hidden");

  try {
    const url = `${OMDB_BASE_URL}?apikey=${encodeURIComponent(
      OMDB_API_KEY
    )}&i=${encodeURIComponent(imdbID)}&plot=full`;

    const response = await fetch(url);
    const data = await response.json();

    loadingEl.classList.add("hidden");

    if (data.Response === "False") {
      errorEl.textContent = data.Error || "Unable to load details.";
      errorEl.classList.remove("hidden");
      return;
    }

    titleEl.textContent = data.Title || "Unknown Title";
    metaEl.textContent = [
      data.Year,
      data.Rated,
      data.Runtime
    ]
      .filter(Boolean)
      .join(" • ");

    ratingEl.textContent = data.imdbRating
      ? `IMDb Rating: ${data.imdbRating}/10`
      : "";
    genreEl.textContent = data.Genre ? `Genre: ${data.Genre}` : "";
    plotEl.textContent = data.Plot || "Plot not available.";

    if (data.Poster && data.Poster !== "N/A") {
      posterEl.src = data.Poster;
    } else {
      posterEl.src =
        "https://via.placeholder.com/300x450?text=No+Image";
    }
    posterEl.alt = data.Title || "Poster";
  } catch (error) {
    console.error("Failed to fetch movie details", error);
    loadingEl.classList.add("hidden");
    errorEl.textContent = "Error loading details. Please try again.";
    errorEl.classList.remove("hidden");
  }
}

/**
 * Close the movie details modal.
 */
function closeMovieModal() {
  const modal = document.getElementById("movie-modal");
  modal.classList.add("hidden");
}

