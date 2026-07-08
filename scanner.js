document.addEventListener('DOMContentLoaded', () => {
    if (checkAccess(['GATE_CONTROLLER', 'SYSTEM_ADMIN'])) {
        setupNavigation();
        
        const user = getUser();
        if (user && user.id) {
            document.getElementById('controller-id').value = user.id;
        } else {
            // Default back to 1 if user ID not parsed yet
            document.getElementById('controller-id').value = 1;
        }

        const scanForm = document.getElementById('scan-form');
        scanForm.addEventListener('submit', handleScanSubmit);
    }
});

async function handleScanSubmit(e) {
    e.preventDefault();
    
    const serialNumber = document.getElementById('serial-number').value.trim().toUpperCase();
    const controllerId = document.getElementById('controller-id').value;
    const resultCard = document.getElementById('scan-result');
    const resultStatus = document.getElementById('result-status');
    const resultDetails = document.getElementById('result-details');

    // Reset styles
    resultCard.className = 'scan-result-card';
    resultCard.style.display = 'none';

    try {
        // Calling POST /api/gate/scan with query params
        const scanResult = await apiRequest('/api/gate/scan', 'POST', null, {
            serialNumber,
            controllerId
        });

        // scanResult will return one of the strings: "GRANTED", "DENIED", "ALREADY_USED"
        // Wait, standard Jackson or Spring endpoints might return it as plain text or JSON string.
        // Let's check GateLog.java:
        // public enum ScanResult { GRANTED, DENIED, ALREADY_USED }
        // GateControlService.processEntry returns GateLog.ScanResult.
        // GateController returns ResponseEntity.ok(result) which is serialized as JSON string: "GRANTED", "DENIED", "ALREADY_USED".
        
        const resultString = typeof scanResult === 'string' ? scanResult : (scanResult.status || scanResult);
        
        if (resultString === 'GRANTED') {
            resultCard.classList.add('badge-success');
            resultStatus.textContent = '✅ Entry Granted';
            resultDetails.textContent = `Ticket ${serialNumber} verified. Welcome to the event!`;
            resultCard.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
            resultCard.style.border = '1px solid var(--success-color)';
            resultCard.style.color = 'var(--success-color)';
        } else if (resultString === 'ALREADY_USED') {
            resultCard.classList.add('badge-warning');
            resultStatus.textContent = '⚠️ Already Used';
            resultDetails.textContent = `Ticket ${serialNumber} has already been scanned. Re-entry rejected.`;
            resultCard.style.backgroundColor = 'rgba(245, 158, 11, 0.15)';
            resultCard.style.border = '1px solid var(--warning-color)';
            resultCard.style.color = 'var(--warning-color)';
        } else {
            // DENIED or any other result
            resultCard.classList.add('badge-danger');
            resultStatus.textContent = '❌ Entry Denied';
            resultDetails.textContent = `Ticket ${serialNumber} is invalid or not registered in the system.`;
            resultCard.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
            resultCard.style.border = '1px solid var(--danger-color)';
            resultCard.style.color = 'var(--danger-color)';
        }

        resultCard.style.display = 'block';
        
        // Reset the serial field for the next scan, but keep controller ID
        document.getElementById('serial-number').value = '';
        document.getElementById('serial-number').focus();

    } catch (error) {
        resultCard.classList.add('badge-danger');
        resultStatus.textContent = '❌ System Error';
        resultDetails.textContent = `Could not verify scan: ${error.message}`;
        resultCard.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
        resultCard.style.border = '1px solid var(--danger-color)';
        resultCard.style.color = 'var(--danger-color)';
        resultCard.style.display = 'block';
    }
}
