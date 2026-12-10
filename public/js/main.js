const hookTrainsCatalog = async () => {
        const listEl = document.getElementById('trains-list');
        const templateEl = document.getElementById('train-card-template');
        const loadingEl = document.getElementById('trains-loading');
        const errorEl = document.getElementById('trains-error');
        const paginationEl = document.getElementById('trains-pagination');
        const previousButton = document.getElementById('trains-previous');
        const nextButton = document.getElementById('trains-next');
        const pageStatus = document.getElementById('trains-page-status');

        const searchInput = document.getElementById('trains-search');
        const typeFilter = document.getElementById('trains-type-filter');

        if (!listEl || !templateEl) {
            return;
        }

            let currentPage = 1;
            let totalPages = 1;
            let searchTimer;
            let latestRequest = 0;

            const loadTrains = async (page) => {
                const requestId = ++latestRequest;

                trains.forEach((train) => {
                    const card = templateEl.content.cloneNode(true);
                    const imageEl = card.querySelector('[data-field="image"]');

                    imageEl.src = train.imageUrl;
                    imageEl.alt = train.imageAlt || `${train.name} train`;

                    card.querySelector('[data-field="name"]').textContent = train.name;
                    card.querySelector('[data-field="operator"]').textContent =
                        train.operator;
                    card.querySelector('[data-field="type"]').textContent = train.type;
                    card.querySelector('[data-field="speed"]').textContent =
                        `${train.maxSpeedKmh} km/h`;
                    card.querySelector('[data-field="seats"]').textContent =
                        `${train.capacity} seats`;
                    card.querySelector('[data-field="power"]').textContent =
                        train.powerSource;
                    card.querySelector('[data-field="description"]').textContent =
                        train.description;
                    card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

                    fragment.appendChild(card);
                });

                listEl.replaceChildren(fragment);
                if (loadingEl) {
                    loadingEl.hidden = false;
                    loadingEl.textContent = 'Loading trains...';
                }

                if (errorEl) {
                    errorEl.hidden = false;
                    errorEl.textContent =
                        "Unable to load trains right now. Please try again in a moment.";
                    errorEl.hidden = true;
                }

                if (paginationEl) {
                    paginationEl.hidden = true;
                }

                try {
                    const params = new URLSearchParams();
                    params.set('page', page);

                    const search = searchInput?.value.trim() || '';
                    const type = typeFilter?.value.trim() || '';

                    if (search) {
                        params.set('search', search);
                    }

                    if (type) {
                        params.set('type', type);
                    }

                    const response = await fetch(`/api/trains?${params.toString()}`);

                    if (!response.ok) {
                        throw new Error(`Failed to load trains (${response.status})`);
                    }

                    const payload = await response.json();

                    // Ignore an older request if a newer one has started.
                    if (requestId !== latestRequest) {
                        return;
                    }

                    const trains = payload.trains || [];
                    const pagination = payload.pagination;

                    currentPage = pagination?.currentPage ?? page;
                    totalPages = pagination?.totalPages ?? 1;

                    const fragment = document.createDocumentFragment();

                    trains.forEach((train) => {
                        const card = templateEl.content.cloneNode(true);
                        const imageEl = card.querySelector('[data-field="image"]');

                        imageEl.src = train.imageUrl || '';
                        imageEl.alt = train.imageAlt || `${train.name} train`;

                        card.querySelector('[data-field="name"]').textContent = train.name || '';
                        card.querySelector('[data-field="operator"]').textContent = train.operator || '';
                        card.querySelector('[data-field="type"]').textContent = train.type || '';
                        card.querySelector('[data-field="speed"]').textContent =
                            `${train.maxSpeedKmh ?? ''} km/h`;
                        card.querySelector('[data-field="seats"]').textContent =
                            `${train.capacity ?? ''} seats`;
                        card.querySelector('[data-field="power"]').textContent = train.powerSource || '';
                        card.querySelector('[data-field="description"]').textContent =
                            train.description || '';
                        card.querySelector('[data-field="best-for"]').textContent = train.bestFor || '';

                        fragment.appendChild(card);
                    });

                    if (trains.length === 0) {
                        const emptyMessage = document.createElement('p');
                        emptyMessage.textContent = 'No trains match your search or filter.';
                        fragment.appendChild(emptyMessage);
                    }

                    listEl.replaceChildren(fragment);

                    if (pageStatus) {
                        pageStatus.textContent = `Page ${currentPage} of ${Math.max(totalPages, 1)}`;
                    }

                    if (previousButton) {
                        previousButton.disabled = currentPage <= 1;
                    }

                    if (nextButton) {
                        nextButton.disabled = currentPage >= totalPages;
                    }

                    if (paginationEl) {
                        paginationEl.hidden = totalPages <= 1;
                    }

                    if (loadingEl) {
                        loadingEl.hidden = true;
                    }
                } catch (error) {
                    if (requestId !== latestRequest) {
                        return;
                    }

                    if (loadingEl) {
                        loadingEl.hidden = true;
                    }

                    if (errorEl) {
                        errorEl.hidden = false;
                        errorEl.textContent =
                            'Unable to load trains right now. Please try again in a moment.';
                    }
                }
            };

            previousButton?.addEventListener('click', () => {
                if (currentPage > 1) {
                    loadTrains(currentPage - 1);
                }
            });

            nextButton?.addEventListener('click', () => {
                if (currentPage < totalPages) {
                    loadTrains(currentPage + 1);
                }
            });

            // Search after the user pauses typing.
            searchInput?.addEventListener('input', () => {
                clearTimeout(searchTimer);

                searchTimer = setTimeout(() => {
                    loadTrains(1);
                }, 300);
            });

            // Apply the selected train type immediately.
            typeFilter?.addEventListener('change', () => {
                clearTimeout(searchTimer);
                loadTrains(1);
            });

            await loadTrains(currentPage);
};

const hookBookingsCatalog = async () => {
    const listEl = document.getElementById('bookings-list');
    const messageEl = document.getElementById('bookings-message');
    const cardTemplate = document.getElementById('booking-card-template');
    const editTemplate = document.getElementById('booking-edit-template');
    const paginationEl = document.getElementById('bookings-pagination');
    const previousButton = document.getElementById('bookings-previous');
    const nextButton = document.getElementById('bookings-next');
    const pageStatus = document.getElementById('bookings-page-status');
    const classFilter = document.getElementById('bookings-class-filter');
    const fromInput = document.getElementById('bookings-from');
    const toInput = document.getElementById('bookings-to');
    const clearButton = document.getElementById('bookings-clear-filters');

    if (!listEl || !cardTemplate || !editTemplate) {
        return;
    }

    let bookingsById = new Map();
    let currentPage = 1;
    let totalPages = 1;

    const showMessage = (text) => {
        if (messageEl) messageEl.textContent = text;
    };

    // Read the JSON error from a failed response, or return a fallback message.
    const readError = async (response, fallback) => {
        try {
            const data = await response.json();
            return data.error || fallback;
        } catch {
            return fallback;
        }
    };

    // Build the query string from the page number and the selected filters.
    const buildQuery = (page) => {
        const params = new URLSearchParams();
        params.set('page', page);

        if (classFilter?.value) params.set('ticketClass', classFilter.value);
        if (fromInput?.value) params.set('from', fromInput.value);
        if (toInput?.value) params.set('to', toInput.value);

        return params.toString();
    };

    const renderBookings = () => {
        const fragment = document.createDocumentFragment();

        if (bookingsById.size === 0) {
            const empty = document.createElement('p');
            empty.textContent = 'No bookings found.';
            fragment.appendChild(empty);
        }

        for (const booking of bookingsById.values()) {
            const card = cardTemplate.content.cloneNode(true);
            card.querySelector('[data-booking-id]').dataset.bookingId = booking.id;
            card.querySelector('[data-field="booking-id"]').textContent = booking.id;
            card.querySelector('[data-field="trip-id"]').textContent = `Trip: ${booking.tripId}`;
            card.querySelector('[data-field="schedule-id"]').textContent = `Schedule: ${booking.scheduleId}`;
            card.querySelector('[data-field="ticket-class"]').textContent = `Class: ${booking.ticketClass}`;
            card.querySelector('[data-field="selected-day"]').textContent = `Day: ${booking.selectedDay}`;
            card.querySelector('[data-field="passenger-count"]').textContent =
                `Passengers: ${booking.passengers?.length ?? 0}`;
            fragment.appendChild(card);
        }

        listEl.replaceChildren(fragment);
    };

    const updatePagination = () => {
        if (pageStatus) pageStatus.textContent = `Page ${currentPage} of ${Math.max(totalPages, 1)}`;
        if (previousButton) previousButton.disabled = currentPage <= 1;
        if (nextButton) nextButton.disabled = currentPage >= totalPages;
        if (paginationEl) paginationEl.hidden = totalPages <= 1;
    };

    const loadBookings = async (page) => {
        const response = await fetch(`/api/bookings?${buildQuery(page)}`);

        if (response.status === 401) {
            window.location.href = '/login';
            return;
        }
        // Show the API's validation message, for example when "from" is after "to".
        if (response.status === 400) {
            showMessage(await readError(response, 'Invalid filter.'));
            return;
        }
        if (!response.ok) {
            throw new Error(`Failed to load bookings (${response.status})`);
        }

        const payload = await response.json();
        currentPage = payload.page;
        totalPages = payload.totalPages;
        bookingsById = new Map(payload.items.map((booking) => [booking.id, booking]));
        renderBookings();
        updatePagination();
    };

    // Load a page and show a friendly message if it fails.
    const goToPage = async (page) => {
        try {
            showMessage('');
            await loadBookings(page);
        } catch (error) {
            console.error(error);
            showMessage('Unable to load bookings right now. Please try again.');
        }
    };

    const saveBooking = async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const body = Object.fromEntries(new FormData(form));

        const response = await fetch(`/api/bookings/${encodeURIComponent(form.dataset.bookingId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            showMessage(await readError(response, 'The booking could not be updated.'));
            return;
        }

        const updated = await response.json();
        bookingsById.set(updated.id, updated);
        renderBookings();
        showMessage(`Booking ${updated.id} was updated.`);
    };

    const showEditor = (card, booking) => {
        const editor = editTemplate.content.cloneNode(true);
        const form = editor.querySelector('form');
        form.dataset.bookingId = booking.id;
        form.querySelector('[data-field="booking-id"]').textContent = `Edit ${booking.id}`;
        form.elements.ticketClass.value = booking.ticketClass?.toLowerCase();
        form.elements.selectedDay.value = booking.selectedDay?.toLowerCase();
        form.addEventListener('submit', saveBooking);
        card.replaceWith(editor);
        form.elements.ticketClass.focus();
    };

    const deleteBooking = async (booking) => {
        if (!window.confirm(`Delete booking ${booking.id}?`)) return;

        const response = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            showMessage(await readError(response, 'The booking could not be deleted.'));
            return;
        }

        // If this was the last booking on the page, go back one page.
        const pageToLoad = bookingsById.size === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
        await goToPage(pageToLoad);
        showMessage(`Booking ${booking.id} was deleted.`);
    };

    // One listener for every button in the list (event delegation).
    listEl.addEventListener('click', async (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;

        const card = button.closest('[data-booking-id]');
        const booking = bookingsById.get(card?.dataset.bookingId);

        if (button.dataset.action === 'cancel') renderBookings();
        if (!booking) return;
        if (button.dataset.action === 'edit') showEditor(card, booking);
        if (button.dataset.action === 'delete') await deleteBooking(booking);
    });

    previousButton?.addEventListener('click', () => {
        if (currentPage > 1) goToPage(currentPage - 1);
    });

    nextButton?.addEventListener('click', () => {
        if (currentPage < totalPages) goToPage(currentPage + 1);
    });

    // A new filter always starts again from page 1.
    [classFilter, fromInput, toInput].forEach((input) => {
        input?.addEventListener('change', () => goToPage(1));
    });

    clearButton?.addEventListener('click', () => {
        if (classFilter) classFilter.value = '';
        if (fromInput) fromInput.value = '';
        if (toInput) toInput.value = '';
        goToPage(1);
    });

    await goToPage(1);
};

const hookDashboardBookings = async () => {
    const listEl = document.getElementById('dashboard-bookings-list');

    if (!listEl) {
        return;
    }

    try {
        const response = await fetch('/api/bookings/me');

        if (!response.ok) {
            throw new Error(`Failed to load user bookings (${response.status})`);
        }

        const bookings = await response.json();

        if (bookings.length === 0) {
            listEl.innerHTML = '<p>No bookings found.</p>';
            return;
        }

        listEl.innerHTML = bookings.map(booking => `
            <div class="booking-card">
                <h3>${booking.id}</h3>
                <p><strong>Trip:</strong> ${booking.tripId}</p>
                <p><strong>Schedule:</strong> ${booking.scheduleId}</p>
                <p><strong>Passengers:</strong> ${booking.passengers.length}</p>
            </div>
        `).join('');
    } catch (error) {
        console.error(error);
        listEl.innerHTML = '<p>Unable to load your bookings at this time.</p>';
    }
};

const hookUsersManagement = async () => {
    const listEl = document.getElementById("users-list");
    const messageEl = document.getElementById("users-message");
    const templateEl = document.getElementById("user-card-template");
    const dialogEl = document.getElementById("edit-user-dialog");
    const formEl = document.getElementById("edit-user-form");
    const cancelEl = document.getElementById("cancel-edit");
    const editMessageEl = document.getElementById("edit-user-message");

    if (!listEl || !messageEl || !templateEl) {
        return;
    }

    let selectedUserId = null;

    const loadUsers = async () => {
        messageEl.textContent = "Loading users...";
        listEl.replaceChildren();

        try {
            const response = await fetch("/users/api");
            const payload = await response.json();

            if (!response.ok) {
                throw new Error(payload.message || "Unable to load users.");
            }

            if (!payload.users.length) {
                messageEl.textContent = "No users found.";
                return;
            }

            const fragment = document.createDocumentFragment();

            payload.users.forEach((user) => {
                const card = templateEl.content.cloneNode(true);
                const article = card.querySelector(".user-card");

                article.dataset.userId = user.id;
                article.querySelector('[data-field="name"]').textContent = user.displayName;
                article.querySelector('[data-field="username"]').textContent = user.username;
                article.querySelector('[data-field="email"]').textContent = user.email;
                article.querySelector('[data-field="role"]').textContent = user.role;

                fragment.appendChild(card);
            });

            listEl.replaceChildren(fragment);
            messageEl.textContent = `Showing ${payload.users.length} user(s).`;
        } catch (error) {
            messageEl.textContent = error.message;
        }
    };

    listEl.addEventListener("click", async (event) => {
        const button = event.target.closest("button");
        if (!button) return;

        const card = button.closest(".user-card");
        const userId = card?.dataset.userId;
        if (!userId) return;

        if (button.dataset.action === "edit") {
            try {
                const response = await fetch("/users/api");
                const payload = await response.json();

                if (!response.ok) {
                    throw new Error(payload.message || "Unable to load user.");
                }

                const user = payload.users.find((item) => item.id === userId);
                if (!user) throw new Error("User not found.");

                selectedUserId = userId;
                formEl.elements.displayName.value = user.displayName;
                formEl.elements.username.value = user.username;
                formEl.elements.email.value = user.email;
                editMessageEl.textContent = "";
                dialogEl.showModal();
            } catch (error) {
                messageEl.textContent = error.message;
            }
        }

        if (button.dataset.action === "delete") {
            if (!window.confirm("Are you sure you want to delete this user?")) {
                return;
            }

            try {
                const response = await fetch(`/users/api/${encodeURIComponent(userId)}`, {
                    method: "DELETE",
                });
                const payload = await response.json();

                if (!response.ok) {
                    throw new Error(payload.message || "Unable to delete user.");
                }

                await loadUsers();
            } catch (error) {
                messageEl.textContent = error.message;
            }
        }
    });

    if (formEl) {
        formEl.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!selectedUserId) return;

            const updates = {
                displayName: formEl.elements.displayName.value,
                username: formEl.elements.username.value,
                email: formEl.elements.email.value,
            };

            try {
                const response = await fetch(
                    `/users/api/${encodeURIComponent(selectedUserId)}`,
                    {
                        method: "PUT",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(updates),
                    },
                );

                const payload = await response.json();

                if (!response.ok) {
                    throw new Error(payload.message || "Unable to update user.");
                }

                dialogEl.close();
                await loadUsers();
            } catch (error) {
                editMessageEl.textContent = error.message;
            }
        });
    }

    cancelEl?.addEventListener("click", () => {
        dialogEl.close();
    });

    await loadUsers();
};

const hookTripsCatalog = async () => {
    const container = document.getElementById("trips-container");
    const regionFilter = document.getElementById("region-filter");
    const seasonFilter = document.getElementById("season-filter");
    const searchInput = document.getElementById("search-input");
    const pageInfoEl = document.getElementById("page-info");
    const prevPageBtn = document.getElementById("prev-page");
    const nextPageBtn = document.getElementById("next-page");

    if (!container || !regionFilter || !seasonFilter) {
        return;
    }

    let allTrips = [];
    let currentPage = 1;
    let latestRequestId = 0;

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    };

    try {
        const loadTrips = async () => {
            const requestId = ++latestRequestId;
            const params = new URLSearchParams({
                page: String(currentPage),
                limit: "10",
            });

            if (regionFilter.value !== "all") {
                params.set("region", regionFilter.value);
            }

            if (seasonFilter.value !== "all") {
                params.set("season", seasonFilter.value);
            }

            const search = searchInput?.value.trim();
            if (search) {
                params.set("search", search);
            }

            const response = await fetch(`/api/trips?${params}`);

            if (!response.ok) {
                throw new Error("Failed to fetch trips");
            }

            const payload = await response.json();

            if (requestId !== latestRequestId) {
                return;
            }
            console.log("accepted results", payload.items.map((trip) => trip.name));

            allTrips = payload.items;
            prevPageBtn.disabled = payload.page <= 1;
            nextPageBtn.disabled = payload.page >= payload.totalPages;

            pageInfoEl.textContent =
                `Page ${payload.page} of ${payload.totalPages}`;
        };

        await loadTrips();

        const renderTrips = () => {
            const regionValue = regionFilter.value;
            const seasonValue = seasonFilter.value;

            const filteredTrips = allTrips.filter((trip) => {
                const matchRegion =
                    regionValue === "all" ||
                    trip.region === regionValue;

                const matchSeason =
                    seasonValue === "all" ||
                    trip.bestSeason === seasonValue;

                return matchRegion && matchSeason;
            });
            console.log("rendered cards", container.querySelectorAll(".route-card").length);

            container.replaceChildren();

            if (filteredTrips.length === 0) {
                container.appendChild(
                    el("p", null, "No trips match your filters."),
                );
                return;
            }

            filteredTrips.forEach((trip) => {
                const card =
                    el("div", `route-card ${trip.region || ""}`);

                const header = el("div", "route-header");
                header.appendChild(
                    el("h2", "route-name", trip.name),
                );
                header.appendChild(
                    el("span", "route-region", trip.region),
                );
                card.appendChild(header);

                const stationInfo = el("div", "station-info");

                const startStation = el("div", "station");
                startStation.appendChild(
                    el("div", "station-type", "From:"),
                );
                startStation.appendChild(
                    el("div", "station-name", trip.startStation),
                );

                const arrow = el("div", "route-arrow", "→");

                const endStation = el("div", "station");
                endStation.appendChild(
                    el("div", "station-type", "To:"),
                );
                endStation.appendChild(
                    el("div", "station-name", trip.endStation),
                );

                stationInfo.append(
                    startStation,
                    arrow,
                    endStation,
                );

                card.appendChild(stationInfo);

                const details = el("div", "route-details");

                const durationItem = el("div", "detail-item");
                durationItem.appendChild(
                    el("span", "detail-icon", "🕑"),
                );

                const durationText = el("span");
                durationText.appendChild(
                    el("span", "detail-label", "Duration: "),
                );

                durationText.appendChild(
                    document.createTextNode(
                        ` ${trip.duration}`,
                    ),
                );

                durationItem.appendChild(durationText);

                const distanceItem = el("div", "detail-item");
                distanceItem.appendChild(
                    el("span", "detail-icon", "📍"),
                );

                const distanceText = el("span");
                distanceText.appendChild(
                    el("span", "detail-label", "Distance: "),
                );

                distanceText.appendChild(
                    document.createTextNode(
                        ` ${trip.distance}km`,
                    ),
                );

                distanceItem.appendChild(distanceText);

                const seasonItem = el("div", "detail-item");
                seasonItem.appendChild(
                    el(
                        "span",
                        `season-badge season-${trip.bestSeason}`,
                        `Best in ${trip.bestSeason}`,
                    ),
                );

                details.append(
                    durationItem,
                    distanceItem,
                    seasonItem,
                );

                card.appendChild(details);

                card.appendChild(
                    el(
                        "div",
                        "route-description",
                        trip.description,
                    ),
                );

                const highlights = el("div", "highlights");
                const highlightsList = el(
                    "div",
                    "highlights-list",
                );

                (trip.highlights || []).forEach((h) => {
                    highlightsList.appendChild(
                        el("span", "highlight-tag", h),
                    );
                });

                highlights.appendChild(highlightsList);
                card.appendChild(highlights);

                const actions = el("div", "route-actions");

                const link = document.createElement("a");
                link.href =
                    `/trips/${encodeURIComponent(trip.id)}`;
                link.className = "view-details-btn";
                link.textContent = "View Details & Book →";

                actions.appendChild(link);
                card.appendChild(actions);

                container.appendChild(card);
            });
        };

        renderTrips();

        regionFilter.addEventListener("change", () => {
            void reloadTrips(true);
        });

        seasonFilter.addEventListener("change", () => {
            void reloadTrips(true);
        });

        searchInput?.addEventListener("input", () => {
            void reloadTrips(true);
        });

        prevPageBtn.addEventListener("click", async () => {
            if (currentPage > 1) {
                currentPage--;
                void reloadTrips();
            }
        });

        nextPageBtn.addEventListener("click", async () => {
            currentPage++;
            void reloadTrips();
        });

        const reloadTrips = async (resetPage = false) => {
            if (resetPage) {
                currentPage = 1;
            }

            try {
                await loadTrips();
                renderTrips();
            } catch (error) {
                console.error("Error reloading trips:", error);
                container.replaceChildren();
                container.appendChild(
                    el(
                        "p",
                        null,
                        "Error loading trips. Please try again later.",
                    ),
                );
            }
        };

    } catch (error) {
        console.error("Error loading trips:", error);

        container.replaceChildren();

        container.appendChild(
            el(
                "p",
                null,
                "Error loading trips. Please try again later.",
            ),
        );
    }
};

document.addEventListener('DOMContentLoaded', () => {
    hookTripsCatalog();
    hookTrainsCatalog();
    hookBookingsCatalog();
    hookDashboardBookings();
    hookUsersManagement();
});
