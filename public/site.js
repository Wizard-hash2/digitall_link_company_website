/* ============================================
   DigitalLink Graphics — Public Website JavaScript
   Handles: mobile menu, portfolio (API-first
   with static fallback), filtering, testimonials,
   FAQ accordion, contact form
   ============================================ */

// ===== Mobile Menu Toggle =====
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');

hamburger.addEventListener('click', () => {
  hamburger.classList.toggle('open');
  mobileMenu.classList.toggle('open');
  document.body.style.overflow = mobileMenu.classList.contains('open') ? 'hidden' : '';
});

document.querySelectorAll('.mobile-link').forEach(link => {
  link.addEventListener('click', () => {
    hamburger.classList.remove('open');
    mobileMenu.classList.remove('open');
    document.body.style.overflow = '';
  });
});

// ===== Header scroll effect =====
const header = document.getElementById('header');
window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

// ===== Static fallback portfolio data =====
const staticPortfolioItems = [
  { id: 1,  title: 'TechConf Identity',     desc: 'Complete brand system for tech conference',           category: 'branding', tag: 'Branding',   colors: ['#E31E24','#1a1c1c'] },
  { id: 2,  title: 'Apex Fitness Logo',     desc: 'Bold geometric logo for gym chain',                   category: 'logos',    tag: 'Logo',       colors: ['#E31E24','#0a0a0a'] },
  { id: 3,  title: 'Jazz Festival Poster',  desc: 'Vibrant event poster for music festival',             category: 'posters',  tag: 'Poster',     colors: ['#E31E24','#1a1c1c'] },
  { id: 4,  title: 'Storefront Signage',    desc: 'Illuminated channel letter signage',                  category: 'signage',  tag: 'Signage',    colors: ['#E31E24','#111315'] },
  { id: 5,  title: 'Trade Show Roll-Up',    desc: '85x200cm pull-up banner for exhibition',              category: 'banners',  tag: 'Banner',     colors: ['#E31E24','#0a0a0a'] },
  { id: 6,  title: 'Law Firm Cards',        desc: 'Embossed business cards with foil accent',            category: 'cards',    tag: 'Cards',      colors: ['#E31E24','#1a1c1c'] },
  { id: 7,  title: 'Coffee Brand Identity', desc: 'Logo, packaging, and menu system for café',           category: 'branding', tag: 'Branding',   colors: ['#E31E24','#111315'] },
  { id: 8,  title: 'Real Estate Logo',      desc: 'Minimalist monogram for property group',              category: 'logos',    tag: 'Logo',       colors: ['#E31E24','#0a0a0a'] },
  { id: 9,  title: 'Concert Poster Series', desc: 'Three-part poster series for live events',            category: 'posters',  tag: 'Poster',     colors: ['#E31E24','#1a1c1c'] },
  { id: 10, title: 'Wayfinding Signage',    desc: 'Complete directional signage system for mall',        category: 'signage',  tag: 'Signage',    colors: ['#E31E24','#111315'] },
  { id: 11, title: 'Event Backdrop Banner', desc: '3x3m step-and-repeat backdrop for gala',              category: 'banners',  tag: 'Banner',     colors: ['#E31E24','#0a0a0a'] },
  { id: 12, title: 'Restaurant Cards',      desc: 'Spot-UV business cards for fine dining',              category: 'cards',    tag: 'Cards',      colors: ['#E31E24','#1a1c1c'] },
  { id: 13, title: 'Fashion Brand Kit',     desc: 'Full identity: logo, tags, labels, lookbook',         category: 'branding', tag: 'Branding',   colors: ['#E31E24','#111315'] },
  { id: 14, title: 'Startup Logo',          desc: 'Wordmark logo for SaaS platform',                     category: 'logos',    tag: 'Logo',       colors: ['#E31E24','#0a0a0a'] },
  { id: 15, title: 'Film Night Poster',     desc: 'Retro-style movie screening poster',                  category: 'posters',  tag: 'Poster',     colors: ['#E31E24','#1a1c1c'] },
  { id: 16, title: 'Office Wall Signage',   desc: 'Acrylic dimensional letters for corporate HQ',        category: 'signage',  tag: 'Signage',    colors: ['#E31E24','#111315'] },
  { id: 17, title: 'Pop-Up Banner Stand',   desc: 'Double-sided roll-up for product launch',             category: 'banners',  tag: 'Banner',     colors: ['#E31E24','#0a0a0a'] },
  { id: 18, title: 'Agency Cards',          desc: 'Letterpress business cards with red edge',            category: 'cards',    tag: 'Cards',      colors: ['#E31E24','#1a1c1c'] },
  { id: 19, title: 'Bakery Branding',       desc: 'Identity system for artisanal bakery',                category: 'branding', tag: 'Branding',   colors: ['#E31E24','#111315'] },
  { id: 20, title: 'Gym Chain Logo',        desc: 'Dynamic emblem logo for fitness franchise',           category: 'logos',    tag: 'Logo',       colors: ['#E31E24','#0a0a0a'] },
  { id: 21, title: 'Charity Event Poster',  desc: 'Fundraiser poster with bold typography',              category: 'posters',  tag: 'Poster',     colors: ['#E31E24','#1a1c1c'] },
  { id: 22, title: 'Storefront Light Box',  desc: 'Backlit light box signage for retail',                category: 'signage',  tag: 'Signage',    colors: ['#E31E24','#111315'] },
];

// Category display labels
const categoryLabels = {
  logos: 'Logo', posters: 'Poster', signage: 'Signage',
  banners: 'Banner', cards: 'Cards', branding: 'Branding',
};

// Default color pairs for API assets that don't have colors
const defaultColorPairs = [
  ['#E31E24', '#1a1c1c'],
  ['#E31E24', '#0a0a0a'],
  ['#E31E24', '#111315'],
];

// ===== Render Portfolio =====
function renderPortfolio(items) {
  const grid = document.getElementById('portfolioGrid');
  if (!grid) return;

  if (!items || items.length === 0) {
    grid.innerHTML = '<div class="col-span-full text-center text-gray-500 py-12">No projects available yet. Check back soon!</div>';
    return;
  }

  grid.innerHTML = items.map((item, idx) => {
    // Normalize data: API assets and static items have different shapes
    const category = item.category || '';
    const tag = item.tag || categoryLabels[category] || 'Design';
    const title = item.title || item.title || 'Untitled';
    const desc = item.desc || item.description || '';

    // Colors: API returns array of hex strings, static returns array pair
    let colors = item.colors;
    if (!colors || colors.length === 0) {
      colors = defaultColorPairs[idx % defaultColorPairs.length];
    }
    const color1 = colors[0] || '#E31E24';
    const color2 = colors[1] || '#1a1c1c';

    // If the asset has a file URL from the API, show the image
    const imageUrl = item.filename
      ? (item.filename.startsWith('http') ? item.filename : `${API.BASE_URL.replace('/api', '')}/uploads/${item.filename}`)
      : null;
    const thumbContent = imageUrl
      ? `<img src="${imageUrl}" alt="${escapeHtml(title)}" class="w-full h-full object-cover" loading="lazy">`
      : `<svg class="w-12 h-12" style="color:${color1}55" fill="none" stroke="currentColor" viewBox="0 0 24 24">
           <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/>
         </svg>`;

    return `
      <div class="portfolio-item" data-category="${category}">
        <div class="portfolio-thumb">
          <span class="portfolio-tag">${tag}</span>
          <div class="portfolio-thumb-inner" style="background: linear-gradient(135deg, ${color1}22, ${color2});">
            ${thumbContent}
          </div>
          <div class="portfolio-overlay">
            <div>
              <h4 class="text-white font-bold text-sm" style="font-family:'Oswald',sans-serif">${escapeHtml(title)}</h4>
              <p class="text-gray-300 text-xs mt-1">${escapeHtml(desc)}</p>
            </div>
          </div>
        </div>
        <div class="portfolio-info">
          <h4>${escapeHtml(title)}</h4>
          <p>${escapeHtml(desc)}</p>
        </div>
      </div>
    `;
  }).join('');
}

// ===== Load portfolio: API-first with static fallback =====
async function loadPortfolio() {
  // Try to fetch published assets from the backend API
  try {
    // Use a public endpoint (no auth required for published assets)
    // The API client tries /api/assets — if the backend is running, we get real data
    const response = await fetch(`${API.BASE_URL}/assets?is_published=true&per_page=100`, {
      headers: API.isLoggedIn() ? { 'Authorization': `Bearer ${API.getToken()}` } : {},
    });

    if (response.ok) {
      const data = await response.json();
      if (data.assets && data.assets.length > 0) {
        // Transform API assets to the format renderPortfolio expects
        const apiItems = data.assets.map(a => ({
          id: a.id,
          title: a.title,
          desc: a.description || '',
          category: a.category,
          tag: categoryLabels[a.category] || 'Design',
          colors: a.colors && a.colors.length > 0 ? a.colors : null,
          filename: a.filename,
        }));
        renderPortfolio(apiItems);
        return;
      }
    }
    // If API returns empty or fails, use static data
    renderPortfolio(staticPortfolioItems);
  } catch (err) {
    // Backend not running — use static fallback
    renderPortfolio(staticPortfolioItems);
  }
}

// Load portfolio on page load
loadPortfolio();

// ===== Portfolio Filtering =====
const filterButtons = document.querySelectorAll('.filter-btn');
filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    filterButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const filter = btn.dataset.filter;
    document.querySelectorAll('.portfolio-item').forEach(item => {
      if (filter === 'all' || item.dataset.category === filter) {
        item.classList.remove('hidden-item');
        item.style.animation = 'none';
        item.offsetHeight;
        item.style.animation = 'fadeInUp 0.4s ease forwards';
      } else {
        item.classList.add('hidden-item');
      }
    });
  });
});

// ===== Testimonials Data =====
const testimonials = [
  { name: 'Sarah Mitchell',   role: 'Marketing Director, Apex Fitness',     text: 'DigitalLink Graphics completely transformed our brand identity — from the logo to the storefront signage. The 3D sign they fabricated gets us compliments daily.', rating: 5, initials: 'SM' },
  { name: 'James Okoro',      role: 'CEO, TechConf Africa',                  text: 'We needed 500 event banners printed in 48 hours. Not only did they deliver on time, but the quality was outstanding. Same-day printing is a lifesaver.', rating: 5, initials: 'JO' },
  { name: 'Maria Garcia',     role: 'Owner, Bella Café',                     text: 'From logo to menu to signage — they handled everything. Having one studio do both design and printing saved us time, money, and headaches.', rating: 5, initials: 'MG' },
  { name: 'David Chen',       role: 'Operations Manager, Mall Plaza',        text: 'The wayfinding signage system they designed and installed improved foot traffic flow noticeably. Professional, responsive, and genuinely creative team.', rating: 5, initials: 'DC' },
  { name: 'Aisha Mohamed',    role: 'Founder, Luxe Fashion',                 text: 'Our branded t-shirts and caps for the launch event were show-stoppers. The print quality is incredible — they still look new after months of wear.', rating: 5, initials: 'AM' },
  { name: 'Robert Kamau',     role: 'Partner, Nexus Law Group',              text: 'The embossed business cards with foil accents are the best I have ever held. Clients literally comment on them. Worth every shilling.', rating: 5, initials: 'RK' },
];

// ===== Render Testimonials =====
function renderTestimonials() {
  const container = document.getElementById('testimonials');
  container.innerHTML = testimonials.map(t => `
    <div class="testimonial-card">
      <div class="testimonial-stars">
        ${Array(t.rating).fill().map(() => '<svg fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>').join('')}
      </div>
      <p class="testimonial-text">"${t.text}"</p>
      <div class="testimonial-author">
        <div class="testimonial-avatar">${t.initials}</div>
        <div>
          <div class="testimonial-name">${t.name}</div>
          <div class="testimonial-role">${t.role}</div>
        </div>
      </div>
    </div>
  `).join('');
}
renderTestimonials();

// ===== FAQ Data =====
const faqs = [
  { q: 'What is your typical design turnaround time?', a: 'Most design projects are completed within 3–5 business days. Logo designs typically take 3 days, while full brand identity systems may take 5–7 days. Rush options are available for urgent projects.' },
  { q: 'Do you offer same-day printing?', a: 'Yes! Same-day printing is available on select items including business cards, flyers, banners, and posters. Place your order before 11 AM and pick up by 5 PM. Large-format and specialty items may require 1–2 additional days.' },
  { q: 'Can you fabricate and install signage?', a: 'Absolutely. We handle the entire signage journey — from 3D design and fabrication to installation. We work with LED, lightbox, pylon, and traditional signage materials. Site surveys are included for large projects.' },
  { q: 'Can I see a mockup before printing?', a: 'Absolutely. Every printing project includes a digital mockup for your approval before we go to press. We guarantee 100% color accuracy between the approved mockup and the final printed product.' },
  { q: 'Do you offer bulk/corporate pricing?', a: 'Yes. We offer tiered wholesale pricing for bulk orders on printing, merchandise, and signage. Corporate clients also get priority turnaround and dedicated project management.' },
  { q: 'What file formats do you accept for printing?', a: 'We accept PDF, AI, EPS, PSD, and high-resolution PNG/JPG files. For best results, we recommend print-ready PDFs with CMYK color space and 300 DPI resolution. Need help preparing files? We offer design adjustments at no extra cost with any print order.' },
  { q: 'Do you deliver or do I need to pick up?', a: 'Both options are available. You can pick up your order at our Kahawa Wendani studio, or we offer delivery within Nairobi for a flat fee. Bulk and corporate orders qualify for free delivery within the metro area.' },
  { q: 'What if I am not satisfied with the design?', a: 'Every design project includes two rounds of revisions at no additional cost. If you are still not satisfied after revisions, we will continue working until you love it — that is our 100% satisfaction guarantee.' },
];

// ===== Render FAQ =====
function renderFAQ() {
  const container = document.getElementById('faqContainer');
  container.innerHTML = faqs.map((faq, i) => `
    <div class="faq-item" data-index="${i}">
      <div class="faq-question">
        <h4>${faq.q}</h4>
        <div class="faq-icon">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
        </div>
      </div>
      <div class="faq-answer">
        <p>${faq.a}</p>
      </div>
    </div>
  `).join('');

  document.querySelectorAll('.faq-item').forEach(item => {
    item.querySelector('.faq-question').addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
      if (!isOpen) item.classList.add('open');
    });
  });
}
renderFAQ();

// ===== Contact Form =====
document.getElementById('contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const success = document.getElementById('formSuccess');
  success.classList.remove('hidden');
  e.target.reset();
  setTimeout(() => success.classList.add('hidden'), 5000);
});

// ===== Utility =====
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
