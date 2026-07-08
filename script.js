const API_URL = "https://www.themealdb.com/api/json/v1/1";


const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const randomBtn = document.getElementById("randomBtn");

const recipeContainer = document.getElementById("recipeContainer");
const favoriteContainer = document.getElementById("favoriteContainer");
const historyContainer = document.getElementById("historyContainer");

const loader = document.getElementById("loader");
const noResult = document.getElementById("noResult");

const modal = document.getElementById("recipeModal");
const modalBody = document.getElementById("modalBody");
const closeModal = document.getElementById("closeModal");

const themeBtn = document.getElementById("themeBtn");
const clearHistoryBtn = document.getElementById("clearHistory");

const scrollTopBtn = document.getElementById("scrollTop")

const FAVORITES_KEY = "recipeFavorites";
const HISTORY_KEY = "recipeHistory";
const THEME_KEY = "recipeTheme";

let favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY)) || [];

let history = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];

function showLoader() {
    loader.classList.remove("hidden");
}

function hideLoader() {
    loader.classList.add("hidden");
}

function showNoResult() {
    noResult.classList.remove("hidden");
}

function hideNoResult() {
    noResult.classList.add("hidden");
}

function saveFavorites() {
    localStorage.setItem(
        FAVORITES_KEY,
        JSON.stringify(favorites)
    );
}

function saveHistory() {
    localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history)
    );
}

function addHistory(keyword) {

    keyword = keyword.trim();

    if (!keyword) return;

    history = history.filter(item => item !== keyword);

    history.unshift(keyword);

    if (history.length > 10) {
        history.pop();
    }

    saveHistory();

    renderHistory();
}

function renderHistory() {

    historyContainer.innerHTML = "";

    if (history.length === 0) {

        historyContainer.innerHTML =
            "<p>No recent searches.</p>";

        return;
    }

    history.forEach(item => {

        const div = document.createElement("div");

        div.className = "history-item";

        div.textContent = item;

        div.addEventListener("click", () => {

            searchInput.value = item;

            searchRecipes(item);

        });

        historyContainer.appendChild(div);

    });

}

function isFavorite(id) {

    return favorites.some(recipe => recipe.idMeal === id);

}

function toggleFavorite(recipe) {

    if (isFavorite(recipe.idMeal)) {

        favorites = favorites.filter(
            item => item.idMeal !== recipe.idMeal
        );

    } else {

        favorites.push(recipe);

    }

    saveFavorites();

    renderFavorites();

    renderRecipeCards();

}

function renderFavorites() {

    favoriteContainer.innerHTML = "";

    if (favorites.length === 0) {

        favoriteContainer.innerHTML =
            "<p>No favorite recipes yet.</p>";

        return;

    }

    favorites.forEach(recipe => {

        const card = createRecipeCard(recipe);

        favoriteContainer.appendChild(card);

    });

}
async function fetchJson(url) {

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Unable to fetch recipes.");
    }

    return response.json();

}

function normalizeMeal(recipe) {

    return {
        ...recipe,
        idMeal: recipe.idMeal,
        strMeal: recipe.strMeal,
        strMealThumb: recipe.strMealThumb,
        strCategory: recipe.strCategory || "Unknown",
        strArea: recipe.strArea || "Unknown",
        strInstructions: recipe.strInstructions || "",
        strYoutube: recipe.strYoutube || "",
        strSource: recipe.strSource || ""
    };
}

function removeDuplicateMeals(meals) {

    const uniqueMeals = new Map();

    meals.forEach(meal => {

        if (meal && meal.idMeal && !uniqueMeals.has(meal.idMeal)) {
            uniqueMeals.set(meal.idMeal, normalizeMeal(meal));
        }

    });

    return Array.from(uniqueMeals.values());

}

function cleanQuery(query) {

    return query
        .trim()
        .replace(/\brecipes?\b/gi, "")
        .replace(/\s+/g, " ");

}

async function findRecipes(query) {

    const encodedQuery = encodeURIComponent(query);
    const ingredientQuery = encodeURIComponent(query.toLowerCase().replace(/\s+/g, "_"));
    const mealResults = [];

    const nameData = await fetchJson(`${API_URL}/search.php?s=${encodedQuery}`);

    if (nameData.meals) {
        mealResults.push(...nameData.meals);
    }

    const fallbackRequests = [
        `${API_URL}/filter.php?i=${ingredientQuery}`,
        `${API_URL}/filter.php?c=${encodedQuery}`,
        `${API_URL}/filter.php?a=${encodedQuery}`
    ];

    const fallbackResponses = await Promise.allSettled(
        fallbackRequests.map(url => fetchJson(url))
    );

    fallbackResponses.forEach(result => {

        if (result.status === "fulfilled" && result.value.meals) {
            mealResults.push(...result.value.meals);
        }

    });

    return removeDuplicateMeals(mealResults);

}

function renderRecipeCards(recipes = null) {

    const cards = recipes || Array.from(
        recipeContainer.querySelectorAll(".recipe-card")
    ).map(card => card.recipeData).filter(Boolean);

    recipeContainer.innerHTML = "";

    if (!cards || cards.length === 0) return;

    cards.forEach(recipe => {

        recipeContainer.appendChild(createRecipeCard(recipe));

    });

}

function createRecipeCard(recipe) {

    const meal = normalizeMeal(recipe);
    const card = document.createElement("div");

    card.className = "recipe-card";
    card.recipeData = meal;

    const favoriteActive = isFavorite(meal.idMeal);
    const categoryInfo = meal.strCategory !== "Unknown"
        ? `<p><strong>Category:</strong> ${meal.strCategory}</p>`
        : "";

    const areaInfo = meal.strArea !== "Unknown"
        ? `<p><strong>Area:</strong> ${meal.strArea}</p>`
        : "";

    card.innerHTML = `
        <img src="${meal.strMealThumb}" alt="${meal.strMeal}">

        <div class="card-content">
            <h3>${meal.strMeal}</h3>
            ${categoryInfo}
            ${areaInfo}

            <div class="card-buttons">
                <button class="view-btn" type="button">
                    <i class="fa-solid fa-eye"></i>
                    View
                </button>

                <button class="favorite-btn" type="button">
                    <i class="fa-solid fa-heart"></i>
                    ${favoriteActive ? "Remove" : "Favorite"}
                </button>
            </div>
        </div>
    `;

    card.querySelector(".view-btn").addEventListener("click", () => {
        showRecipeDetails(meal.idMeal);
    });

    card.querySelector(".favorite-btn").addEventListener("click", () => {
        toggleFavorite(meal);
    });

    return card;

}

async function searchRecipes(keyword, saveSearch = true) {

    const query = cleanQuery(keyword);

    if (!query) {
        searchInput.focus();
        return;
    }

    showLoader();
    hideNoResult();
    recipeContainer.innerHTML = "";

    try {

        const meals = await findRecipes(query);

        if (meals.length === 0) {
            showNoResult();
            return;
        }

        if (saveSearch) {
            addHistory(query);
        }

        renderRecipeCards(meals);

    } catch (error) {

        console.error(error);
        showNoResult();

    } finally {

        hideLoader();

    }

}

async function getRandomRecipe() {

    showLoader();
    hideNoResult();
    recipeContainer.innerHTML = "";

    try {

        const data = await fetchJson(`${API_URL}/random.php`);
        const meals = data.meals ? data.meals.map(normalizeMeal) : [];

        if (meals.length === 0) {
            showNoResult();
            return;
        }

        renderRecipeCards(meals);
        searchInput.value = "";

    } catch (error) {

        console.error(error);
        showNoResult();

    } finally {

        hideLoader();

    }
}

async function showRecipeDetails(id) {

    showLoader();

    try {

        const data = await fetchJson(`${API_URL}/lookup.php?i=${id}`);

        if (!data.meals) return;

        renderModal(normalizeMeal(data.meals[0]));

    } catch (error) {

        console.error(error);
        alert("Could not load recipe details. Please try again.");

    } finally {

        hideLoader();

    }

}

function renderModal(recipe) {

    const ingredients = getIngredients(recipe);
    const youtubeButton = recipe.strYoutube
        ? `<a class="view-btn" href="${recipe.strYoutube}" target="_blank" rel="noopener">Watch Video</a>`
        : "";

    const sourceButton = recipe.strSource
        ? `<a class="favorite-btn" href="${recipe.strSource}" target="_blank" rel="noopener">Open Source</a>`
        : "";

    modalBody.innerHTML = `
        <img class="modal-image" src="${recipe.strMealThumb}" alt="${recipe.strMeal}">

        <h2 class="modal-title">${recipe.strMeal}</h2>

        <div class="modal-info">
            <span class="info-box">${recipe.strCategory}</span>
            <span class="info-box">${recipe.strArea}</span>
        </div>

        <h3>Ingredients</h3>
        <ul class="ingredients-list">
            ${ingredients.map(item => `<li>${item}</li>`).join("")}
        </ul>

        <h3>Instructions</h3>
        <p>${formatInstructions(recipe.strInstructions)}</p>

        <div class="card-buttons mt-20">
            ${youtubeButton}
            ${sourceButton}
        </div>
    `;

    modal.classList.add("show");

}

function getIngredients(recipe) {

    const ingredients = [];

    for (let i = 1; i <= 20; i++) {

        const ingredient = recipe[`strIngredient${i}`];
        const measure = recipe[`strMeasure${i}`];

        if (ingredient && ingredient.trim()) {
            ingredients.push(`${measure ? measure.trim() : ""} ${ingredient.trim()}`.trim());
        }

    }

    return ingredients;

}

function formatInstructions(instructions) {

    return instructions
        ? instructions.replace(/\r?\n/g, "<br>")
        : "No instructions available.";
}

function loadTheme() {

    const savedTheme =
        localStorage.getItem(THEME_KEY);

    if (savedTheme === "dark") {

        document.body.classList.add("dark");

        themeBtn.innerHTML =
            '<i class="fa-solid fa-sun"></i>';

    }

}

function toggleTheme() {

    document.body.classList.toggle("dark");

    const dark =
        document.body.classList.contains("dark");

    localStorage.setItem(
        THEME_KEY,
        dark ? "dark" : "light"
    );

    themeBtn.innerHTML = dark
        ? '<i class="fa-solid fa-sun"></i>'
        : '<i class="fa-solid fa-moon"></i>';

}

themeBtn.addEventListener("click", toggleTheme);



clearHistoryBtn.addEventListener("click", () => {

    history = [];

    saveHistory();

    renderHistory();

});


searchBtn.addEventListener("click", () => {

    searchRecipes(searchInput.value);

});

searchInput.addEventListener("keydown", e => {

    if (e.key === "Enter") {
        searchRecipes(searchInput.value);
    }

});

randomBtn.addEventListener("click", getRandomRecipe);

window.addEventListener("scroll", () => {

    if (window.scrollY > 300) {

        scrollTopBtn.classList.add("show");

    } else {

        scrollTopBtn.classList.remove("show");

    }

});

scrollTopBtn.addEventListener("click", () => {

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

});

closeModal.addEventListener("click", () => {

    modal.classList.remove("show");

});

window.addEventListener("click", e => {

    if (e.target === modal) {

        modal.classList.remove("show");

    }

});


loadTheme();

renderHistory();

renderFavorites();

searchRecipes("chicken", false);
