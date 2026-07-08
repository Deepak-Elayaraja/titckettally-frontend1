let currentPage = 0;
const pageSize = 9;
let totalPages = 1;
let selectedEvent = null;

document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    loadEvents(currentPage);

    document.getElementById('prev-page').addEventListener('click', () => {
        if (currentPage > 0) {
            currentPage--;
            loadEvents(currentPage);
        }
    });

    document.getElementById('next-page').addEventListener('click', () => {
        if (currentPage < totalPages - 1) {
            currentPage++;
            loadEvents(currentPage);
        }
    });

    const editForm = document.getElementById('edit-event-form');
    if (editForm) {
        editForm.addEventListener('submit', handleUpdateEvent);
    }
});

async function loadEvents(page = 0) {
    const grid = document.getElementById('events-grid');
    const loader = document.getElementById('events-loader');
    const noEvents = document.getElementById('no-events');
    const pagination = document.getElementById('pagination');

    loader.style.display = 'block';
    grid.style.display = 'none';
    noEvents.style.display = 'none';
    pagination.style.display = 'none';

    try {
        const result = await apiRequest('/api/events/all', 'GET', null, {
            page: page,
            size: pageSize,
            sort: 'startTime,asc'
        });

        loader.style.display = 'none';

        if (!result.content || result.content.length === 0) {
            noEvents.style.display = 'block';
            return;
        }

        totalPages = result.totalPages;
        currentPage = result.number;

        // Render events
        grid.innerHTML = '';
        result.content.forEach(event => {
            const card = document.createElement('div');
            card.className = 'card event-item';
            
            const start = new Date(event.startTime).toLocaleString([], {
                weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            // Tiers HTML
            const vipPriceFormatted = typeof event.vipPrice === 'number' ? event.vipPrice.toFixed(2) : 'N/A';
            const regularPriceFormatted = typeof event.regularPrice === 'number' ? event.regularPrice.toFixed(2) : 'N/A';
            
            let tiersHtml = `
                <div class="tiers-container">
                    <div class="tier-item">
                        <span class="tier-name">VIP</span>
                        <div>
                            <span class="tier-price">$${vipPriceFormatted}</span>
                            <span style="font-size:0.75rem; color:var(--text-secondary); margin-left:0.5rem;">
                                (${event.vipRemaining !== null ? event.vipRemaining : 0} left)
                            </span>
                        </div>
                    </div>
                    <div class="tier-item">
                        <span class="tier-name">REGULAR</span>
                        <div>
                            <span class="tier-price">$${regularPriceFormatted}</span>
                            <span style="font-size:0.75rem; color:var(--text-secondary); margin-left:0.5rem;">
                                (${event.regularRemaining !== null ? event.regularRemaining : 0} left)
                            </span>
                        </div>
                    </div>
                </div>
            `;

            const showDeleteBtn = isAuthenticated() && (hasRole('SYSTEM_ADMIN') || hasRole('EVENT_ORGANIZER'));
            const canPurchase = !isAuthenticated() || hasRole('TICKET_HOLDER');

            card.innerHTML = `
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <h3>${event.title}</h3>
                        <span class="badge ${event.status === 'PUBLISHED' ? 'badge-success' : 'badge-warning'}">${event.status}</span>
                    </div>
                    <div class="event-details-row">📍 <span>${event.venue}</span></div>
                    <div class="event-details-row">📅 <span>${start}</span></div>
                    ${tiersHtml}
                </div>
                <div style="margin-top:1.5rem; display:flex; flex-direction:column; gap:0.5rem;">
                    ${canPurchase ? `
                        <button class="btn btn-primary" style="width:100%" onclick="openPurchaseModal(${JSON.stringify(event).replace(/"/g, '&quot;')})">
                            Get Tickets
                        </button>
                    ` : ''}
                    ${showDeleteBtn ? `
                        <button class="btn btn-warning" style="width:100%" onclick="openEditEventModal(${JSON.stringify(event).replace(/"/g, '&quot;')})">
                            Edit Event ✏️
                        </button>
                        <button class="btn btn-danger" style="width:100%" onclick="deleteEventListing(${event.id})">
                            Delete Event 🗑️
                        </button>
                    ` : ''}
                </div>
            `;
            grid.appendChild(card);
        });

        grid.style.display = 'grid';

        // Update pagination UI
        if (totalPages > 1) {
            document.getElementById('page-info').textContent = `Page ${currentPage + 1} of ${totalPages}`;
            document.getElementById('prev-page').disabled = currentPage === 0;
            document.getElementById('next-page').disabled = currentPage === totalPages - 1;
            pagination.style.display = 'flex';
        }

    } catch (error) {
        loader.style.display = 'none';
        noEvents.innerHTML = `<p style="color:var(--danger-color)">Failed to load events: ${error.message}</p>`;
        noEvents.style.display = 'block';
    }
}

function openPurchaseModal(event) {
    if (!isAuthenticated()) {
        alert('You must log in to purchase tickets.');
        window.location.href = 'index.html';
        return;
    }

    selectedEvent = event;
    const modal = document.getElementById('purchase-modal');
    document.getElementById('modal-event-title').textContent = event.title;
    document.getElementById('modal-event-venue').textContent = `📍 Venue: ${event.venue}`;
    
    const start = new Date(event.startTime).toLocaleString([], {
        weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    document.getElementById('modal-event-time').textContent = `📅 Date: ${start}`;

    const modalError = document.getElementById('modal-error');
    const modalSuccess = document.getElementById('modal-success');
    modalError.style.display = 'none';
    modalSuccess.style.display = 'none';

    const tiersList = document.getElementById('modal-tiers-list');
    tiersList.innerHTML = '';

    const types = [
        {
            name: 'VIP',
            price: event.vipPrice,
            capacity: event.vipCapacity,
            remaining: event.vipRemaining !== null ? event.vipRemaining : 0
        },
        {
            name: 'REGULAR',
            price: event.regularPrice,
            capacity: event.regularCapacity,
            remaining: event.regularRemaining !== null ? event.regularRemaining : 0
        }
    ];

    types.forEach(type => {
        const item = document.createElement('div');
        item.className = 'glass-panel';
        item.style.padding = '1rem';
        item.style.display = 'flex';
        item.style.justifyContent = 'space-between';
        item.style.alignItems = 'center';
        item.style.borderRadius = 'var(--border-radius)';

        const isSoldOut = type.remaining <= 0;
        const priceFormatted = typeof type.price === 'number' ? type.price.toFixed(2) : 'N/A';

        item.innerHTML = `
            <div>
                <h5 style="font-size:1.05rem; margin-bottom:0.25rem;">${type.name}</h5>
                <span style="font-size:0.85rem; color:var(--text-secondary)">
                    Capacity: ${type.capacity} | Remaining: ${type.remaining}
                </span>
            </div>
            <div style="display:flex; align-items:center; gap:1rem">
                <span style="font-size:1.15rem; font-weight:700; color:var(--accent-color)">$${priceFormatted}</span>
                <button class="btn btn-primary" ${isSoldOut ? 'disabled' : ''} onclick="buyTicket('${type.name}')">
                    ${isSoldOut ? 'Sold Out' : 'Buy'}
                </button>
            </div>
        `;
        tiersList.appendChild(item);
    });

    modal.classList.add('active');
}

function closePurchaseModal() {
    document.getElementById('purchase-modal').classList.remove('active');
    selectedEvent = null;
}

async function buyTicket(tierType) {
    const modalError = document.getElementById('modal-error');
    const modalSuccess = document.getElementById('modal-success');
    modalError.style.display = 'none';
    modalSuccess.style.display = 'none';

    const user = getUser();
    if (!user || !user.email) {
        alert('User details not found. Please log in again.');
        logout();
        return;
    }

    try {
        const response = await apiRequest('/api/purchase', 'POST', { eventId: selectedEvent.id, tierType }, { userId: user.id });
        modalSuccess.textContent = `Ticket purchased successfully! Serial: ${response.serialNumber}`;
        modalSuccess.style.display = 'block';
        
        loadEvents(currentPage);
        setTimeout(closePurchaseModal, 2000);
    } catch (error) {
        modalError.textContent = error.message || 'Purchase failed.';
        modalError.style.display = 'block';
    }
}

async function deleteEventListing(eventId) {
    if (confirm(`Are you sure you want to delete this event? This action is permanent.`)) {
        try {
            await apiRequest(`/api/events/${eventId}`, 'DELETE');
            alert('Event deleted successfully.');
            loadEvents(currentPage);
        } catch (error) {
            alert(`Failed to delete event: ${error.message}`);
        }
    }
}

function openEditEventModal(event) {
    const modal = document.getElementById('edit-event-modal');
    document.getElementById('edit-event-id').value = event.id;
    document.getElementById('edit-event-title').value = event.title;
    document.getElementById('edit-event-venue').value = event.venue;
    
    // Format: YYYY-MM-DDTHH:MM
    if (event.startTime) {
        document.getElementById('edit-event-time').value = event.startTime.substring(0, 16);
    } else {
        document.getElementById('edit-event-time').value = '';
    }
    
    document.getElementById('edit-event-status').value = event.status || 'DRAFT';
    document.getElementById('edit-event-vip-price').value = event.vipPrice || 0;
    document.getElementById('edit-event-vip-capacity').value = event.vipCapacity || 0;
    document.getElementById('edit-event-regular-price').value = event.regularPrice || 0;
    document.getElementById('edit-event-regular-capacity').value = event.regularCapacity || 0;

    const errorDiv = document.getElementById('edit-event-error');
    const successDiv = document.getElementById('edit-event-success');
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';

    modal.classList.add('active');
}

function closeEditEventModal() {
    document.getElementById('edit-event-modal').classList.remove('active');
}

async function handleUpdateEvent(e) {
    e.preventDefault();
    const errorDiv = document.getElementById('edit-event-error');
    const successDiv = document.getElementById('edit-event-success');
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';

    const id = document.getElementById('edit-event-id').value;
    const title = document.getElementById('edit-event-title').value.trim();
    const venue = document.getElementById('edit-event-venue').value.trim();
    const startTimeStr = document.getElementById('edit-event-time').value;
    const status = document.getElementById('edit-event-status').value;

    const vipPrice = parseFloat(document.getElementById('edit-event-vip-price').value);
    const vipCapacity = parseInt(document.getElementById('edit-event-vip-capacity').value, 10);
    const regularPrice = parseFloat(document.getElementById('edit-event-regular-price').value);
    const regularCapacity = parseInt(document.getElementById('edit-event-regular-capacity').value, 10);

    if (!startTimeStr) {
        errorDiv.textContent = 'Please specify event date and time.';
        errorDiv.style.display = 'block';
        return;
    }

    try {
        const startTime = startTimeStr;

        await apiRequest(`/api/events/${id}`, 'PUT', {
            title,
            venue,
            startTime,
            status,
            vipPrice,
            vipCapacity,
            regularPrice,
            regularCapacity
        });

        successDiv.textContent = 'Event updated successfully!';
        successDiv.style.display = 'block';
        
        loadEvents(currentPage);
        setTimeout(closeEditEventModal, 1500);
    } catch (error) {
        errorDiv.textContent = error.message || 'Failed to update event.';
        errorDiv.style.display = 'block';
    }
}

