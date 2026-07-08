document.addEventListener('DOMContentLoaded', () => {
    // Only access-restricted to holders and system admin
    if (checkAccess(['TICKET_HOLDER', 'SYSTEM_ADMIN'])) {
        setupNavigation();
        loadTickets();
    }
});

async function loadTickets() {
    const loader = document.getElementById('tickets-loader');
    const grid = document.getElementById('tickets-grid');
    const noTickets = document.getElementById('no-tickets');

    loader.style.display = 'block';
    grid.style.display = 'none';
    noTickets.style.display = 'none';

    const user = getUser();
    if (!user || !user.id) {
        loader.style.display = 'none';
        noTickets.innerHTML = `<p style="color:var(--danger-color)">User ID missing. Try logging in again.</p>`;
        noTickets.style.display = 'block';
        return;
    }

    try {
        const tickets = await apiRequest(`/api/purchase/user/${user.id}`);
        
        // Let's load event titles for each ticket. We can load them individually or keep eventId.
        // Wait, TicketDTO contains eventId, tierId, serialNumber.
        // To show proper names, we can fetch all events or get them dynamically.
        // Since we have a paginated events list, let's fetch event details for these tickets or display the IDs if we cannot.
        // Wait, can we fetch event details by calling `/api/events/{id}`? Yes, it is a public endpoint!
        // Let's do that to show a beautifully complete card!
        const ticketCardsPromises = tickets.map(async (ticket) => {
            let eventTitle = `Event #${ticket.eventId}`;
            let eventVenue = 'Unknown Venue';
            let tierName = ticket.tierType || 'REGULAR';
            
            try {
                const event = await apiRequest(`/api/events/${ticket.eventId}`);
                if (event) {
                    eventTitle = event.title;
                    eventVenue = event.venue;
                }
            } catch (err) {
                console.error(`Could not fetch details for event ${ticket.eventId}`, err);
            }

            return {
                ...ticket,
                eventTitle,
                eventVenue,
                tierName
            };
        });

        const detailedTickets = await Promise.all(ticketCardsPromises);

        loader.style.display = 'none';

        if (detailedTickets.length === 0) {
            noTickets.style.display = 'block';
            return;
        }

        grid.innerHTML = '';
        detailedTickets.forEach(ticket => {
            const card = document.createElement('div');
            card.className = 'card';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.style.justifyContent = 'space-between';

            const purchaseDate = new Date(ticket.purchaseTime).toLocaleString([], {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            card.innerHTML = `
                <div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 0.75rem;">
                        <h3 style="font-size:1.2rem;">${ticket.eventTitle}</h3>
                        <span class="badge badge-info">${ticket.tierName}</span>
                    </div>
                    <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:0.25rem;">📍 ${ticket.eventVenue}</p>
                    <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:0.75rem;">📅 Purchased: ${purchaseDate}</p>
                    <div style="font-size:0.8rem; font-family:monospace; background:rgba(255,255,255,0.03); padding:0.5rem; border-radius:6px; border:1px solid var(--glass-border); word-break:break-all;">
                        SN: ${ticket.serialNumber}
                    </div>
                </div>
                <div style="margin-top:1.5rem; display:flex; gap:0.5rem;">
                    <button class="btn btn-secondary" style="flex:1; padding:0.5rem;" onclick="viewPass('${ticket.eventTitle}', '${ticket.tierName}', '${ticket.serialNumber}')">
                        View Pass 🎟️
                    </button>
                    <button class="btn btn-danger" style="padding:0.5rem;" onclick="cancelTicket(${ticket.id})">
                        Cancel
                    </button>
                </div>
            `;
            grid.appendChild(card);
        });

        grid.style.display = 'grid';

    } catch (error) {
        loader.style.display = 'none';
        noTickets.innerHTML = `<p style="color:var(--danger-color)">Failed to load tickets: ${error.message}</p>`;
        noTickets.style.display = 'block';
    }
}

function viewPass(eventTitle, tierName, serialNumber) {
    const modal = document.getElementById('ticket-modal');
    document.getElementById('modal-event-title').textContent = eventTitle;
    document.getElementById('modal-event-tier').textContent = tierName;
    document.getElementById('modal-serial-text').textContent = serialNumber;
    modal.classList.add('active');
}

function closeTicketModal() {
    document.getElementById('ticket-modal').classList.remove('active');
}

async function cancelTicket(ticketId) {
    if (confirm('Are you sure you want to cancel this ticket? This will restore the tier remaining quantity.')) {
        try {
            await apiRequest(`/api/purchase/${ticketId}`, 'DELETE');
            alert('Ticket cancelled successfully.');
            loadTickets();
        } catch (error) {
            alert(`Cancellation failed: ${error.message}`);
        }
    }
}
