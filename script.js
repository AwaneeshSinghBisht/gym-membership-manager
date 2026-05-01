// Set today's date as default
document.getElementById('startDate').valueAsDate = new Date();

let members = JSON.parse(localStorage.getItem('gymMembers')) || [];
let editingMemberId = null;

// Form submission
document.getElementById('memberForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const name = document.getElementById('memberName').value;
    const fees = document.getElementById('memberFees').value;
    const duration = parseInt(document.getElementById('feesDuration').value);
    const startDate = new Date(document.getElementById('startDate').value);
    const address = document.getElementById('memberAddress').value;
    const phone = document.getElementById('memberPhone').value;
    const email = document.getElementById('memberEmail').value;

    // Calculate end date
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + duration);

    if (editingMemberId) {
        // Update existing member
        const memberIndex = members.findIndex(m => m.id === editingMemberId);
        members[memberIndex] = {
            ...members[memberIndex],
            name, fees, duration, startDate: startDate.toISOString(),
            endDate: endDate.toISOString(), address, phone, email,
            totalAmount: fees * duration
        };
        editingMemberId = null;
        alert('Member updated successfully!');
    } else {
        // Add new member
        const member = {
            id: Date.now(),
            name, fees, duration,
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            address, phone, email,
            totalAmount: fees * duration
        };
        members.push(member);
        alert('Member added successfully!');
    }

    localStorage.setItem('gymMembers', JSON.stringify(members));

    // Reset form
    this.reset();
    document.getElementById('startDate').valueAsDate = new Date();

    displayMembers();
});

// Search and filter
document.getElementById('searchInput').addEventListener('input', displayMembers);
document.getElementById('filterStatus').addEventListener('change', displayMembers);

function displayMembers() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const filterStatus = document.getElementById('filterStatus').value;

    // Filter members based on search and status
    let filteredMembers = members.filter(member => {
        const matchesSearch = member.name.toLowerCase().includes(searchTerm) ||
                            (member.phone && member.phone.includes(searchTerm)) ||
                            (member.email && member.email.toLowerCase().includes(searchTerm));
        
        if (!matchesSearch) return false;

        const endDate = new Date(member.endDate);
        const daysUntilExpiry = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24));

        if (filterStatus === 'active') return daysUntilExpiry > 7;
        if (filterStatus === 'expiring') return daysUntilExpiry >= 0 && daysUntilExpiry <= 7;
        if (filterStatus === 'expired') return daysUntilExpiry < 0;
        return true;
    });

    // Sort members: expired first, then expiring soon, then by end date
    filteredMembers.sort((a, b) => {
        const aEnd = new Date(a.endDate);
        const bEnd = new Date(b.endDate);
        
        const aExpired = aEnd < today;
        const bExpired = bEnd < today;
        
        if (aExpired && !bExpired) return -1;
        if (!aExpired && bExpired) return 1;
        
        const sevenDaysFromNow = new Date(today);
        sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
        
        const aExpiringSoon = aEnd <= sevenDaysFromNow && aEnd >= today;
        const bExpiringSoon = bEnd <= sevenDaysFromNow && bEnd >= today;
        
        if (aExpiringSoon && !bExpiringSoon) return -1;
        if (!aExpiringSoon && bExpiringSoon) return 1;
        
        return aEnd - bEnd;
    });

    const membersList = document.getElementById('membersList');
    const expiredList = document.getElementById('expiredList');
    const expiringList = document.getElementById('expiringList');
    const expiredAlert = document.getElementById('expiredAlert');
    const expiringAlert = document.getElementById('expiringAlert');

    let expiredMembers = [];
    let expiringMembers = [];
    let activeMembers = [];

    if (filteredMembers.length === 0) {
        membersList.innerHTML = '<div class="no-members">No members found!</div>';
        expiredAlert.classList.remove('show');
        expiringAlert.classList.remove('show');
        updateStats(members.length, 0, 0);
        return;
    }

    filteredMembers.forEach(member => {
        const endDate = new Date(member.endDate);
        const daysUntilExpiry = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry < 0) {
            expiredMembers.push({...member, daysUntilExpiry});
        } else if (daysUntilExpiry <= 7) {
            expiringMembers.push({...member, daysUntilExpiry});
        } else {
            activeMembers.push({...member, daysUntilExpiry});
        }
    });

    // Display expired members
    if (expiredMembers.length > 0 && filterStatus !== 'active' && filterStatus !== 'expiring') {
        expiredAlert.classList.add('show');
        expiredList.innerHTML = expiredMembers.map(member => 
            createMemberCard(member, 'expired')
        ).join('');
    } else {
        expiredAlert.classList.remove('show');
    }

    // Display expiring soon members
    if (expiringMembers.length > 0 && filterStatus !== 'active' && filterStatus !== 'expired') {
        expiringAlert.classList.add('show');
        expiringList.innerHTML = expiringMembers.map(member => 
            createMemberCard(member, 'expiring')
        ).join('');
    } else {
        expiringAlert.classList.remove('show');
    }

    // Display active members
    const allMembersHTML = [
        ...expiredMembers.map(m => createMemberCard(m, 'expired')),
        ...expiringMembers.map(m => createMemberCard(m, 'expiring')),
        ...activeMembers.map(m => createMemberCard(m, 'active'))
    ].join('');

    membersList.innerHTML = allMembersHTML || '<div class="no-members">No members found!</div>';

    // Count from all members, not just filtered
    const allExpired = members.filter(m => {
        const endDate = new Date(m.endDate);
        return endDate < today;
    }).length;

    const allExpiring = members.filter(m => {
        const endDate = new Date(m.endDate);
        const days = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24));
        return days >= 0 && days <= 7;
    }).length;

    updateStats(members.length, allExpiring, allExpired);
}

function createMemberCard(member, status) {
    const startDate = new Date(member.startDate);
    const endDate = new Date(member.endDate);
    
    let statusClass = 'status-active';
    let statusText = 'Active';
    let cardClass = '';
    
    if (status === 'expired') {
        statusClass = 'status-expired';
        statusText = `Expired ${Math.abs(member.daysUntilExpiry)} days ago`;
        cardClass = 'expired';
    } else if (status === 'expiring') {
        statusClass = 'status-expiring';
        statusText = `Expires in ${member.daysUntilExpiry} day${member.daysUntilExpiry !== 1 ? 's' : ''}`;
        cardClass = 'expiring-soon';
    } else {
        statusText = `${member.daysUntilExpiry} days remaining`;
    }

    return `
        <div class="member-card ${cardClass}">
            <div class="member-header">
                <div class="member-name">${member.name}</div>
                <div class="member-status ${statusClass}">${statusText}</div>
            </div>
            <div class="member-info">
                <div class="info-item">
                    <span class="info-label">Monthly Fees</span>
                    <span class="info-value">₹${member.fees}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Duration</span>
                    <span class="info-value">${member.duration} Month${member.duration > 1 ? 's' : ''}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Total Amount</span>
                    <span class="info-value">₹${member.totalAmount}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Start Date</span>
                    <span class="info-value">${startDate.toLocaleDateString()}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">End Date</span>
                    <span class="info-value">${endDate.toLocaleDateString()}</span>
                </div>
                ${member.phone ? `
                <div class="info-item">
                    <span class="info-label">Phone</span>
                    <span class="info-value">${member.phone}</span>
                </div>
                ` : ''}
                ${member.email ? `
                <div class="info-item">
                    <span class="info-label">Email</span>
                    <span class="info-value">${member.email}</span>
                </div>
                ` : ''}
            </div>
            <div class="member-address">
                <span class="info-label">Address</span>
                <div class="info-value">${member.address}</div>
            </div>
            <button class="edit-btn" onclick="editMember(${member.id})">Edit</button>
            <button class="delete-btn" onclick="deleteMember(${member.id})">Delete</button>
        </div>
    `;
}

function editMember(id) {
    const member = members.find(m => m.id === id);
    if (!member) return;

    document.getElementById('memberName').value = member.name;
    document.getElementById('memberFees').value = member.fees;
    document.getElementById('feesDuration').value = member.duration;
    document.getElementById('startDate').value = member.startDate.split('T')[0];
    document.getElementById('memberAddress').value = member.address;
    document.getElementById('memberPhone').value = member.phone || '';
    document.getElementById('memberEmail').value = member.email || '';

    editingMemberId = id;
    
    // Scroll to form
    document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
}

function deleteMember(id) {
    if (confirm('Are you sure you want to delete this member?')) {
        members = members.filter(m => m.id !== id);
        localStorage.setItem('gymMembers', JSON.stringify(members));
        displayMembers();
    }
}

function updateStats(total, expiring, expired) {
    document.getElementById('totalMembers').textContent = total;
    document.getElementById('expiringCount').textContent = expiring;
    document.getElementById('expiredCount').textContent = expired;
}

function exportData() {
    const dataStr = JSON.stringify(members, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gym-members-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedMembers = JSON.parse(e.target.result);
            if (confirm(`Import ${importedMembers.length} members? This will replace current data.`)) {
                members = importedMembers;
                localStorage.setItem('gymMembers', JSON.stringify(members));
                displayMembers();
                alert('Data imported successfully!');
            }
        } catch (error) {
            alert('Error importing data. Please check the file format.');
        }
    };
    reader.readAsText(file);
}

function clearAllData() {
    if (confirm('⚠️ Are you sure you want to delete ALL members? This cannot be undone!')) {
        if (confirm('This is your final warning. Delete everything?')) {
            members = [];
            localStorage.setItem('gymMembers', JSON.stringify(members));
            displayMembers();
            alert('All data cleared!');
        }
    }
}

// Initial display
displayMembers();

// Refresh every minute to update status
setInterval(displayMembers, 60000);