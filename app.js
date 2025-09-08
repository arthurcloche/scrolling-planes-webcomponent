// Event data
let eventsData = [];

// Three.js variables
let scene, camera, renderer;
let cards = [];
let raycaster, mouse;
let hoveredCard = null;

// Scroll variables
let scrollPosition = 0;
let targetScrollPosition = 0;
const SCROLL_SENSITIVITY = 0.01;
const SCROLL_DAMPING = 0.15;

// Card configuration
const CARD_WIDTH = 8;
const CARD_HEIGHT = 5;
const CARD_SPACING = 2;

// Event type colors
const typeColors = {
    'networking': 0x4a90e2,
    'pop-up': 0xe24a8d,
    'event': 0x50c878,
    'workshop': 0xf39c12,
    'panel': 0x9b59b6
};

// Load event data
async function loadEventData() {
    try {
        const response = await fetch('data.json');
        eventsData = await response.json();
        console.log('Loaded', eventsData.length, 'events');
        initMiniMap();
    } catch (error) {
        console.error('Error loading event data:', error);
        // Use fallback data
        eventsData = [
            { title: "Sample Event 1", description: "Description 1", date: "Jan 1", hour: "10:00", place: "NYC", type: "networking" },
            { title: "Sample Event 2", description: "Description 2", date: "Jan 2", hour: "14:00", place: "LA", type: "workshop" },
            { title: "Sample Event 3", description: "Description 3", date: "Jan 3", hour: "16:00", place: "SF", type: "panel" }
        ];
        initMiniMap();
    }
}

function init() {
    // Set up Three.js scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0a);
    scene.fog = new THREE.Fog(0x0a0a0a, 10, 60);

    // Camera setup
    const container = document.getElementById('three-container');
    const aspect = container.clientWidth / container.clientHeight;
    camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    camera.position.set(0, 8, 15);
    camera.lookAt(0, 0, 5);

    // Renderer setup
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
    directionalLight.position.set(5, 10, 5);
    scene.add(directionalLight);

    // Raycaster for mouse interaction
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    // Create all cards for all events
    createCards();

    // Event listeners
    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('click', onClick);
    container.addEventListener('wheel', onWheel);
    window.addEventListener('resize', onWindowResize);

    // Start animation loop
    animate();
}

function createCards() {
    const geometry = new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT);
    
    // Create a card for each event
    eventsData.forEach((event, index) => {
        const color = typeColors[event.type] || 0x888888;
        
        const material = new THREE.MeshStandardMaterial({
            color: color,
            emissive: color,
            emissiveIntensity: 0.1,
            roughness: 0.8,
            metalness: 0.2
        });

        const card = new THREE.Mesh(geometry, material);
        // Shift everything forward so first card starts closer to camera
        card.position.z = (index * -(CARD_HEIGHT + CARD_SPACING)) + 5;
        card.userData = {
            index: index,
            eventData: event,
            originalColor: color,
            baseZ: card.position.z
        };

        cards.push(card);
        scene.add(card);
    });
}

function onMouseMove(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function onClick(event) {
    // Use raycaster to detect which card was clicked
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cards);
    
    if (intersects.length > 0) {
        const clickedCard = intersects[0].object;
        const cardIndex = clickedCard.userData.index;
        
        // Scroll to the clicked card's index (same as minimap click)
        scrollToEvent(cardIndex);
    }
}

function onWheel(event) {
    event.preventDefault();
    targetScrollPosition += event.deltaY * SCROLL_SENSITIVITY;
    
    // Limit scroll to bounds
    const maxScroll = (eventsData.length - 1) * (CARD_HEIGHT + CARD_SPACING);
    targetScrollPosition = Math.max(0, Math.min(maxScroll, targetScrollPosition));
}

function onWindowResize() {
    const container = document.getElementById('three-container');
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// Calculate rotation for a card to face the camera
function calculateCardRotation(cardZ, cameraPosition) {
    // Calculate angle from card to camera
    const deltaZ = cameraPosition.z - cardZ;
    const deltaY = cameraPosition.y; // Card is at y=0
    const angleToCamera = Math.atan2(deltaY, deltaZ);
    
    // Define focal zone parameters
    const FOCAL_Z = 5; // Where we want maximum effect (first card position)
    const ROTATION_THRESHOLD = 7; // Range for rotation effect
    const MIN_ROTATION_FACTOR = 0.5; // Minimum rotation for cards outside focal zone
    
    // Calculate distance from focal point
    const distanceFromFocal = Math.abs(cardZ - FOCAL_Z);
    
    // Determine rotation amount based on distance from focal point
    let rotationFactor;
    if (distanceFromFocal < ROTATION_THRESHOLD) {
        // Smooth transition for cards near focal point
        const normalizedDistance = distanceFromFocal / ROTATION_THRESHOLD;
        const focusBoost = 1 - normalizedDistance; // 1 at focal point, 0 at edges
        rotationFactor = MIN_ROTATION_FACTOR + (0.5 * focusBoost);
    } else {
        // Cards far from focus get partial rotation
        rotationFactor = MIN_ROTATION_FACTOR;
    }
    
    // Apply rotation - negative because we're rotating around x-axis
    return -angleToCamera * rotationFactor;
}

// Calculate opacity based on distance from camera
function calculateCardOpacity(cardZ, cameraZ) {
    const MIN_OPACITY = 0.3;
    const FADE_DISTANCE = 40;
    
    const distance = Math.abs(cardZ - cameraZ);
    return Math.max(MIN_OPACITY, 1 - distance / FADE_DISTANCE);
}

function updateCards() {
    // Smooth scroll with damping
    scrollPosition += (targetScrollPosition - scrollPosition) * SCROLL_DAMPING;

    // Update each card
    cards.forEach((card) => {
        // Update position
        card.position.z = card.userData.baseZ + scrollPosition;
        
        // Update rotation to face camera
        card.rotation.x = calculateCardRotation(card.position.z, camera.position);
        
        // Update opacity based on distance
        card.material.opacity = calculateCardOpacity(card.position.z, camera.position.z);
    });

    // Update minimap indicator
    updateMiniMapIndicator();
}

function checkHover() {
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cards);

    // Reset previous hover
    if (hoveredCard && (!intersects.length || hoveredCard !== intersects[0].object)) {
        hoveredCard.material.emissiveIntensity = 0.1;
        hoveredCard.scale.set(1, 1, 1);
        hoveredCard = null;
        clearEventPanel();
        document.body.style.cursor = 'default';
    }

    // Apply hover effect
    if (intersects.length > 0) {
        const card = intersects[0].object;
        if (hoveredCard !== card) {
            hoveredCard = card;
            card.material.emissiveIntensity = 0.3;
            card.scale.set(1.05, 1.05, 1.05);
            displayEventDetails(card.userData.eventData);
            document.body.style.cursor = 'pointer';
        }
    }
}

function displayEventDetails(event) {
    if (!event) return;

    const content = document.getElementById('event-content');
    content.innerHTML = `
        <div class="event-detail">
            <h3>${event.title}</h3>
            <p>${event.description}</p>
            <div class="event-meta">
                <div class="event-meta-item">
                    <span class="label">Date:</span>
                    <span class="value">${event.date}</span>
                </div>
                <div class="event-meta-item">
                    <span class="label">Time:</span>
                    <span class="value">${event.hour}</span>
                </div>
                <div class="event-meta-item">
                    <span class="label">Location:</span>
                    <span class="value">${event.place}</span>
                </div>
            </div>
            <span class="event-type type-${event.type}">${event.type}</span>
        </div>
    `;
}

function clearEventPanel() {
    const content = document.getElementById('event-content');
    content.innerHTML = '<p class="placeholder">Hover over an event card to see details</p>';
}

function initMiniMap() {
    const miniMapWrapper = document.querySelector('.mini-map-wrapper');
    
    // Clear existing content
    const existingEvents = miniMapWrapper.querySelector('.mini-map-events');
    if (existingEvents) {
        existingEvents.remove();
    }
    
    // Create events container
    const eventsContainer = document.createElement('div');
    eventsContainer.className = 'mini-map-events';
    
    // Create event blocks
    eventsData.forEach((event, index) => {
        const eventBlock = document.createElement('div');
        eventBlock.className = 'mini-map-event';
        eventBlock.dataset.index = index;
        eventBlock.dataset.type = event.type;
        
        const eventTitle = document.createElement('span');
        eventTitle.className = 'mini-map-event-title';
        eventTitle.textContent = event.title.length > 25 ? event.title.substring(0, 25) + '...' : event.title;
        
        eventBlock.appendChild(eventTitle);
        eventBlock.addEventListener('click', () => scrollToEvent(index));
        
        eventsContainer.appendChild(eventBlock);
    });
    
    miniMapWrapper.appendChild(eventsContainer);
}

function scrollToEvent(index) {
    const targetPosition = index * (CARD_HEIGHT + CARD_SPACING);
    
    // Use GSAP for smooth animation if available
    if (window.gsap) {
        gsap.to({value: targetScrollPosition}, {
            value: targetPosition,
            duration: 1.0,
            ease: "power2.inOut",
            onUpdate: function() {
                targetScrollPosition = this.targets()[0].value;
            }
        });
    } else {
        targetScrollPosition = targetPosition;
    }
}

function updateMiniMapIndicator() {
    const indicator = document.getElementById('viewport-indicator');
    if (!indicator || eventsData.length === 0) return;
    
    // Get minimap elements
    const eventElements = document.querySelectorAll('.mini-map-event');
    if (!eventElements.length) return;
    
    // Simple linear interpolation
    const firstElement = eventElements[0];
    const lastElement = eventElements[eventElements.length - 1];
    
    // Get positions relative to parent
    const startY = firstElement.offsetTop;
    const endY = lastElement.offsetTop;
    const range = endY - startY;
    
    // Calculate scroll percentage
    const maxScroll = (eventsData.length - 1) * (CARD_HEIGHT + CARD_SPACING);
    const scrollPercent = maxScroll > 0 ? scrollPosition / maxScroll : 0;
    
    // Linear interpolation
    const indicatorY = startY + (scrollPercent * range);
    
    // Set position
    indicator.style.top = `${indicatorY}px`;
    indicator.style.height = `${firstElement.offsetHeight}px`;
    
    // Highlight current event
    const currentIndex = Math.floor(scrollPercent * (eventsData.length - 1));
    eventElements.forEach((el, i) => {
        el.classList.toggle('active', i === currentIndex);
    });
}

function animate() {
    requestAnimationFrame(animate);
    
    updateCards();
    checkHover();
    
    renderer.render(scene, camera);
}

// Initialize everything
loadEventData().then(() => {
    init();
});