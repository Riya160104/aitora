// Cursor animation
const cursor = document.getElementById('cursor');
const cursorRing = document.getElementById('cursorRing');
let mouseX = 0, mouseY = 0, ringX = 0, ringY = 0;

if (cursor && cursorRing) {
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        cursor.style.left = mouseX + 'px';
        cursor.style.top = mouseY + 'px';
    });
    function lerp(a,b,t){return a+(b-a)*t}
    function animateRing(){
        ringX = lerp(ringX, mouseX, 0.12);
        ringY = lerp(ringY, mouseY, 0.12);
        cursorRing.style.left = ringX + 'px';
        cursorRing.style.top = ringY + 'px';
        requestAnimationFrame(animateRing);
    }
    animateRing();
    document.querySelectorAll('a, button, .faq-q, .step, .feature-card, .nav-cta, .btn-primary').forEach(el => {
        el.addEventListener('mouseenter', () => { cursor.style.transform = 'translate(-50%,-50%) scale(2.5)'; cursorRing.style.transform = 'translate(-50%,-50%) scale(1.5)'; });
        el.addEventListener('mouseleave', () => { cursor.style.transform = 'translate(-50%,-50%) scale(1)'; cursorRing.style.transform = 'translate(-50%,-50%) scale(1)'; });
    });
}

// API URL - works both locally and on Netlify
const API_URL = window.location.origin + '/api';

// Track visitor
async function trackVisitor(email = null, name = null) {
    try {
        const response = await fetch(`${API_URL}/visitors/track`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: email,
                name: name,
                page_url: window.location.href,
                referrer: document.referrer
            })
        });
        const data = await response.json();
        if (data.visitor_id) {
            localStorage.setItem('aitora_visitor_id', data.visitor_id);
        }
        return data;
    } catch (error) {
        console.error('Tracking error:', error);
        return { success: false };
    }
}

// Track on page load
trackVisitor();

// Agent dots animation
const grid = document.getElementById('agentGrid');
if (grid) {
    let count = 0;
    const max = 48;
    function addDot() {
        if (count >= max) return;
        const d = document.createElement('div');
        d.className = 'agent-dot';
        d.style.animationDelay = (count * 0.04) + 's';
        grid.appendChild(d);
        count++;
    }
    for (let i = 0; i < max; i++) setTimeout(addDot, i * 80);
}

// Step hover reveals
document.querySelectorAll('.step').forEach(s => {
    const eg = s.querySelector('.step-eg-text');
    if (!eg) return;
    s.addEventListener('mouseenter', () => eg.style.opacity = '1');
    s.addEventListener('mouseleave', () => eg.style.opacity = '0');
});

// Impact bar animation
const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
        if (e.isIntersecting) {
            e.target.querySelectorAll('.impact-bar').forEach(b => {
                const w = b.style.width;
                b.style.width = '0%';
                setTimeout(() => b.style.width = w, 100);
            });
        }
    });
}, { threshold: 0.3 });
document.querySelectorAll('.mock-ui').forEach(el => observer.observe(el));

// FAQ Toggle
window.toggleFaq = function(el) {
    const item = el.parentElement;
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
};

// Handle Apply Form
document.getElementById('applyBtn')?.addEventListener('click', async () => {
    const name = document.getElementById('appName').value;
    const role = document.getElementById('appRole').value;
    const email = document.getElementById('appEmail').value;
    const question = document.getElementById('appQuestion').value;
    const btn = document.getElementById('applyBtn');
    
    if (!email) {
        alert('Please enter your email');
        return;
    }
    
    const originalText = btn.textContent;
    btn.textContent = 'Submitting...';
    btn.disabled = true;
    
    try {
        await trackVisitor(email, name);
        await fetch(`${API_URL}/visitors/applications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, role, email, question, visitor_id: localStorage.getItem('aitora_visitor_id') })
        });
        btn.textContent = '✓ Application Sent!';
        btn.style.background = '#22c55e';
        setTimeout(() => {
            btn.textContent = originalText;
            btn.style.background = '';
            btn.disabled = false;
        }, 3000);
        document.getElementById('appName').value = '';
        document.getElementById('appRole').value = '';
        document.getElementById('appEmail').value = '';
        document.getElementById('appQuestion').value = '';
    } catch (error) {
        btn.textContent = originalText;
        btn.disabled = false;
        alert('Something went wrong. Please try again.');
    }
});