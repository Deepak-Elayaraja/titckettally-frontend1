document.addEventListener('DOMContentLoaded', () => {
    if (checkAccess(['SYSTEM_ADMIN', 'EVENT_ORGANIZER'])) {
        setupNavigation();
        loadReports();

        document.getElementById('create-report-form').addEventListener('submit', handleCreateReport);
    }
});

async function loadReports() {
    const loader = document.getElementById('reports-loader');
    const list = document.getElementById('reports-list');
    loader.style.display = 'block';
    list.innerHTML = '';

    try {
        const reports = await apiRequest('/api/reports/all');
        loader.style.display = 'none';

        if (reports.length === 0) {
            list.innerHTML = '<p style="color:var(--text-secondary); text-align:center; padding:2rem;">No logs or summaries generated.</p>';
            return;
        }

        reports.forEach(rep => {
            const dateStr = new Date(rep.generatedAt).toLocaleString([], {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            const card = document.createElement('div');
            card.className = 'glass-panel';
            card.style.padding = '1rem';
            card.style.display = 'flex';
            card.style.flexDirection = 'column';
            card.style.gap = '0.5rem';
            card.style.borderRadius = 'var(--border-radius)';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div>
                        <h4 style="font-size:1rem; margin-bottom:0.15rem;">${rep.name}</h4>
                        <span class="badge badge-info" style="font-size:0.7rem; padding:0.1rem 0.4rem;">${rep.reportType}</span>
                    </div>
                    <span style="font-size:0.8rem; color:var(--text-secondary);">${dateStr}</span>
                </div>
                <div style="margin-top:0.75rem; display:flex; justify-content:space-between; gap:1rem;">
                    <button class="btn btn-secondary" style="padding:0.4rem 0.8rem; font-size:0.8rem; margin:0;" onclick="viewReportDetails(${JSON.stringify(rep).replace(/"/g, '&quot;')})">
                        Open Report 📂
                    </button>
                    <button class="btn btn-danger" style="padding:0.4rem 0.8rem; font-size:0.8rem; margin:0;" onclick="deleteReport(${rep.id})">
                        Delete
                    </button>
                </div>
            `;
            list.appendChild(card);
        });

    } catch (error) {
        loader.style.display = 'none';
        list.innerHTML = `<p style="color:var(--danger-color); text-align:center; padding:1rem;">Failed to load reports: ${error.message}</p>`;
    }
}

async function handleCreateReport(e) {
    e.preventDefault();
    const errorDiv = document.getElementById('report-error');
    const successDiv = document.getElementById('report-success');
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';

    const name = document.getElementById('report-name').value.trim();
    const eventId = document.getElementById('report-event-id').value;
    const reportType = document.getElementById('report-type').value.trim();
    const content = document.getElementById('report-content').value.trim();

    try {
        // Build payload matching Report entity fields
        // Since event is a nested entity in JPA, we should send { event: { id: eventId } }
        await apiRequest('/api/reports/create', 'POST', {
            name,
            reportType,
            type: reportType,
            content,
            generatedAt: new Date().toISOString(),
            event: {
                id: eventId
            }
        });

        successDiv.textContent = 'Audit report generated successfully!';
        successDiv.style.display = 'block';
        document.getElementById('create-report-form').reset();
        
        loadReports();
    } catch (error) {
        errorDiv.textContent = error.message || 'Failed to submit report.';
        errorDiv.style.display = 'block';
    }
}

function viewReportDetails(report) {
    const modal = document.getElementById('report-view-modal');
    document.getElementById('view-report-name').textContent = report.name;
    document.getElementById('view-report-event-id').textContent = report.eventId || 'None';
    document.getElementById('view-report-type').textContent = report.reportType;
    document.getElementById('view-report-time').textContent = new Date(report.generatedAt).toLocaleString();
    document.getElementById('view-report-content').textContent = report.content;
    modal.classList.add('active');
}

function closeReportModal() {
    document.getElementById('report-view-modal').classList.remove('active');
}

async function deleteReport(reportId) {
    if (confirm(`Are you sure you want to delete report ID ${reportId}?`)) {
        try {
            await apiRequest(`/api/reports/${reportId}`, 'DELETE');
            alert('Report deleted successfully.');
            loadReports();
        } catch (error) {
            alert(`Failed to delete report: ${error.message}`);
        }
    }
}
