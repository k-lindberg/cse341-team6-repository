const hookRegionSorter = () => {
  const regionSelect = document.getElementById("region-filter");
  if (regionSelect) {
    regionSelect.addEventListener("change", () => {
      const selectedRegion = regionSelect.value;
      const url = new URL(window.location.href);

      if (selectedRegion && selectedRegion !== "all") {
        url.searchParams.set("region", selectedRegion);
      } else {
        url.searchParams.delete("region");
      }

      window.location.href = url.toString();
    });
  }
};

const hookSeasonSorter = () => {
  const seasonSelect = document.getElementById("season-filter");
  if (seasonSelect) {
    seasonSelect.addEventListener("change", () => {
      const selectedSeason = seasonSelect.value;
      const url = new URL(window.location.href);

      if (selectedSeason && selectedSeason !== "all") {
        url.searchParams.set("season", selectedSeason);
      } else {
        url.searchParams.delete("season");
      }

      window.location.href = url.toString();
    });
  }
};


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

        if (loadingEl) {
            loadingEl.hidden = false;
            loadingEl.textContent = 'Loading trains...';
        }

        if (errorEl) {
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
    const templateEl = document.getElementById('booking-card-template');

    if (!listEl || !templateEl) {
        return;
    }

    try {
        const response = await fetch('/api/bookings');

        if (!response.ok) {
            throw new Error(
                `Failed to load bookings (${response.status})`
            );
        }

        const bookings = await response.json();

        const fragment = document.createDocumentFragment();

        bookings.forEach((booking) => {
            const card = templateEl.content.cloneNode(true);

            card.querySelector('[data-field="booking-id"]')
                .textContent = booking.id;

            card.querySelector('[data-field="trip-id"]')
                .textContent = `Trip: ${booking.tripId}`;

            card.querySelector('[data-field="schedule-id"]')
                .textContent = `Schedule: ${booking.scheduleId}`;

            card.querySelector('[data-field="ticket-class"]')
                .textContent = `Class: ${booking.ticketClass}`;

            card.querySelector('[data-field="selected-day"]')
                .textContent = `Date: ${booking.selectedDay}`;

            card.querySelector('[data-field="passenger-count"]')
                .textContent = `Passengers: ${booking.passengers.length}`;

            fragment.appendChild(card);
        });

        listEl.replaceChildren(fragment);
    } catch (error) {
        console.error(error);
    }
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
  } catch (error) {
    if (loadingEl) {
      loadingEl.hidden = true;
    }
    if (errorEl) {
      errorEl.hidden = false;
      errorEl.textContent =
        "Unable to load trains right now. Please try again in a moment.";
    }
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
  const prevBtn = document.getElementById("prev-page");
  const nextBtn = document.getElementById("next-page");
  const pageIndicator = document.getElementById("page-indicator");

  if (!listEl || !messageEl || !templateEl) {
    return;
  }

  let selectedUserId = null;
  let currentPage = 1;
  const LIMIT = 10;
  const usersCache = new Map();

  const loadUsers = async (page = 1) => {
    currentPage = page;
    messageEl.textContent = "Loading users...";
    listEl.replaceChildren();

    try {
      const response = await fetch(`/users/api?page=${page}&limit=${LIMIT}`);
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "Unable to load users.");
      }

      const users = payload.data || [];
      const pagination = payload.pagination || {};

      usersCache.clear();
      users.forEach((u) => usersCache.set(u.id, u));

      if (!users.length) {
        messageEl.textContent = "No users found.";
        if (prevBtn) prevBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        if (pageIndicator) pageIndicator.textContent = "Page 1";
        return;
      }

      const fragment = document.createDocumentFragment();
      users.forEach((user) => {
        const card = templateEl.content.cloneNode(true);
        const article = card.querySelector(".user-card");
        article.dataset.userId = user.id;
        article.querySelector('[data-field="name"]').textContent =
          user.displayName;
        article.querySelector('[data-field="username"]').textContent =
          user.username;
        article.querySelector('[data-field="email"]').textContent = user.email;
        article.querySelector('[data-field="role"]').textContent = user.role;
        fragment.appendChild(card);
      });
      listEl.replaceChildren(fragment);

      messageEl.textContent = `Showing ${users.length} of ${pagination.totalItems || users.length} user(s).`;

      if (prevBtn) prevBtn.disabled = !pagination.hasPreviousPage;
      if (nextBtn) nextBtn.disabled = !pagination.hasNextPage;
      if (pageIndicator) {
        pageIndicator.textContent = `Page ${pagination.page || page} of ${pagination.totalPages || 1}`;
      }
    } catch (error) {
      messageEl.textContent = error.message;
    }
  };

  if (prevBtn) {
    prevBtn.addEventListener("click", () => loadUsers(currentPage - 1));
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => loadUsers(currentPage + 1));
  }

  listEl.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const card = button.closest(".user-card");
    const userId = card?.dataset.userId;
    if (!userId) return;

    if (button.dataset.action === "edit") {
      const user = usersCache.get(userId);
      if (!user) {
        messageEl.textContent = "User not found in cache.";
        return;
      }

      selectedUserId = userId;
      formEl.elements.displayName.value = user.displayName;
      formEl.elements.username.value = user.username;
      formEl.elements.email.value = user.email;
      editMessageEl.textContent = "";
      dialogEl.showModal();
    }

    if (button.dataset.action === "delete") {
      if (!window.confirm("Are you sure you want to delete this user?")) {
        return;
      }

      try {
        const response = await fetch(
          `/users/api/${encodeURIComponent(userId)}`,
          {
            method: "DELETE",
          },
        );
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.message || "Unable to delete user.");
        }

        await loadUsers(currentPage);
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
        await loadUsers(currentPage);
      } catch (error) {
        editMessageEl.textContent = error.message;
      }
    });
  }

  cancelEl?.addEventListener("click", () => {
    dialogEl.close();
  });

  await loadUsers(1);
};

document.addEventListener('DOMContentLoaded', () => {
    hookRegionSorter();
    hookSeasonSorter();
    hookTrainsCatalog();
    hookBookingsCatalog();
    hookDashboardBookings();
    hookUsersManagement();
});
