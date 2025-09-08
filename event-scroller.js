class EventScroller extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });

    // Component state
    this.eventsData = [];
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.cards = [];
    this.raycaster = null;
    this.mouse = null;
    this.hoveredCard = null;

    // Scroll state
    this.scrollPosition = 0;
    this.targetScrollPosition = 0;

    // Configuration
    this.SCROLL_SENSITIVITY = 0.01;
    this.SCROLL_DAMPING = 0.15;
    this.CARD_WIDTH = 8;
    this.CARD_HEIGHT = 5;
    this.CARD_SPACING = 2;

    // Event type colors
    this.typeColors = {
      networking: 0x4a90e2,
      "pop-up": 0xe24a8d,
      event: 0x50c878,
      workshop: 0xf39c12,
      panel: 0x9b59b6,
    };
  }

  connectedCallback() {
    this.render();
    this.loadEventData();
  }

  render() {
    this.shadowRoot.innerHTML = `
            <style>
                :host {
                    display: flex;
                    height: 100vh;
                    width: 100vw;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                    background: #0a0a0a;
                    color: #ffffff;
                }
                
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                
                .container {
                    display: flex;
                    height: 100%;
                    width: 100%;
                }
                
                .quarter {
                    width: 25%;
                    height: 100%;
                    padding: 20px;
                    border-right: 1px solid #333;
                }
                
                .three-quarters {
                    width: 50%;
                    height: 100%;
                    position: relative;
                }
                
                #event-panel {
                    background: linear-gradient(180deg, #111 0%, #0a0a0a 100%);
                    overflow-y: auto;
                }
                
                #event-panel h2 {
                    font-size: 1.2rem;
                    margin-bottom: 20px;
                    color: #888;
                    text-transform: uppercase;
                    letter-spacing: 2px;
                }
                
                #event-content .placeholder {
                    color: #666;
                    font-style: italic;
                }
                
                .event-detail h3 {
                    font-size: 1.5rem;
                    margin-bottom: 10px;
                    color: #fff;
                }
                
                .event-detail p {
                    color: #ccc;
                    line-height: 1.6;
                    margin-bottom: 8px;
                }
                
                .event-meta {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 15px;
                    margin-top: 15px;
                    padding-top: 15px;
                    border-top: 1px solid #333;
                }
                
                .event-meta-item {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                
                .event-meta-item .label {
                    color: #888;
                    font-size: 0.9rem;
                }
                
                .event-meta-item .value {
                    color: #fff;
                    font-weight: 500;
                }
                
                .event-type {
                    display: inline-block;
                    padding: 4px 12px;
                    border-radius: 4px;
                    font-size: 0.85rem;
                    text-transform: uppercase;
                    letter-spacing: 1px;
                    margin-top: 10px;
                }
                
                .type-networking { background: #4a90e2; }
                .type-pop-up { background: #e24a8d; }
                .type-event { background: #50c878; }
                .type-workshop { background: #f39c12; }
                .type-panel { background: #9b59b6; }
                
                #mini-map {
                    background: linear-gradient(180deg, #111 0%, #0a0a0a 100%);
                    position: relative;
                    display: flex;
                    flex-direction: column;
                }
                
                #mini-map h3 {
                    font-size: 1rem;
                    margin-bottom: 15px;
                    color: #888;
                    text-transform: uppercase;
                    letter-spacing: 2px;
                }
                
                .mini-map-wrapper {
                    flex: 1;
                    position: relative;
                    display: flex;
                    flex-direction: column;
                }
                
                .mini-map-events {
                    flex: 1;
                    overflow-y: auto;
                    padding-right: 10px;
                }
                
                .mini-map-event {
                    padding: 10px;
                    margin-bottom: 8px;
                    background: rgba(255, 255, 255, 0.05);
                    border-radius: 4px;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    border-left: 3px solid transparent;
                }
                
                .mini-map-event:hover {
                    background: rgba(255, 255, 255, 0.1);
                    transform: translateX(3px);
                }
                
                .mini-map-event.active {
                    background: rgba(74, 144, 226, 0.15);
                    border-left-width: 4px;
                }
                
                .mini-map-event[data-type="networking"] { border-left-color: #4a90e2; }
                .mini-map-event[data-type="pop-up"] { border-left-color: #e24a8d; }
                .mini-map-event[data-type="event"] { border-left-color: #50c878; }
                .mini-map-event[data-type="workshop"] { border-left-color: #f39c12; }
                .mini-map-event[data-type="panel"] { border-left-color: #9b59b6; }
                
                .mini-map-event-title {
                    color: #ccc;
                    font-size: 0.85rem;
                    line-height: 1.4;
                }
                
                #viewport-indicator {
                    position: absolute;
                    width: calc(100% - 20px);
                    border: 2px solid #4a90e2;
                    background: rgba(74, 144, 226, 0.2);
                    left: 10px;
                    right: 10px;
                    pointer-events: none;
                    transition: top 0.15s ease-out, height 0.15s ease-out;
                    border-radius: 4px;
                }
            </style>
            
            <div class="container">
                <div class="quarter" id="event-panel">
                    <h2>Event Details</h2>
                    <div id="event-content">
                        <p class="placeholder">Hover over an event card to see details</p>
                    </div>
                </div>
                
                <div class="three-quarters" id="three-container"></div>
                
                <div class="quarter" id="mini-map">
                    <h3>Timeline</h3>
                    <div class="mini-map-wrapper">
                        <div id="viewport-indicator"></div>
                    </div>
                </div>
            </div>
        `;
  }

  async loadEventData() {
    const dataUrl = this.getAttribute("data-url") || "data.json";

    try {
      const response = await fetch(dataUrl);
      this.eventsData = await response.json();
      console.log("Loaded", this.eventsData.length, "events");
    } catch (error) {
      console.error("Error loading event data:", error);
      // Use fallback data
      this.eventsData = [
        {
          title: "Sample Event 1",
          description: "Description 1",
          date: "Jan 1",
          hour: "10:00",
          place: "NYC",
          type: "networking",
        },
        {
          title: "Sample Event 2",
          description: "Description 2",
          date: "Jan 2",
          hour: "14:00",
          place: "LA",
          type: "workshop",
        },
        {
          title: "Sample Event 3",
          description: "Description 3",
          date: "Jan 3",
          hour: "16:00",
          place: "SF",
          type: "panel",
        },
      ];
    }

    this.initMiniMap();
    this.initThreeJS();
  }

  initThreeJS() {
    // Set up Three.js scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a0a);
    this.scene.fog = new THREE.Fog(0x0a0a0a, 10, 60);

    // Camera setup
    const container = this.shadowRoot.getElementById("three-container");
    const aspect = container.clientWidth / container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
    this.camera.position.set(0, 8, 15);
    this.camera.lookAt(0, 0, 5);

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(this.renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.6);
    directionalLight.position.set(5, 10, 5);
    this.scene.add(directionalLight);

    // Raycaster for mouse interaction
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    // Create all cards
    this.createCards();

    // Event listeners
    container.addEventListener("mousemove", this.onMouseMove.bind(this));
    container.addEventListener("click", this.onClick.bind(this));
    container.addEventListener("wheel", this.onWheel.bind(this));
    window.addEventListener("resize", this.onWindowResize.bind(this));

    // Start animation loop
    this.animate();
  }

  createCards() {
    const geometry = new THREE.PlaneGeometry(this.CARD_WIDTH, this.CARD_HEIGHT);

    this.eventsData.forEach((event, index) => {
      const color = this.typeColors[event.type] || 0x888888;

      const material = new THREE.MeshStandardMaterial({
        color: color,
        emissive: color,
        emissiveIntensity: 0.1,
        roughness: 0.8,
        metalness: 0.2,
      });

      const card = new THREE.Mesh(geometry, material);
      card.position.z = index * -(this.CARD_HEIGHT + this.CARD_SPACING) + 5;
      card.userData = {
        index: index,
        eventData: event,
        originalColor: color,
        baseZ: card.position.z,
      };

      this.cards.push(card);
      this.scene.add(card);
    });
  }

  onMouseMove(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  onClick() {
    // Use raycaster to detect which card was clicked
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cards);
    
    if (intersects.length > 0) {
      const clickedCard = intersects[0].object;
      const cardIndex = clickedCard.userData.index;
      
      // Scroll to the clicked card's index (same as minimap click)
      this.scrollToEvent(cardIndex);
    }
  }

  onWheel(event) {
    event.preventDefault();
    this.targetScrollPosition += event.deltaY * this.SCROLL_SENSITIVITY;

    const maxScroll =
      (this.eventsData.length - 1) * (this.CARD_HEIGHT + this.CARD_SPACING);
    this.targetScrollPosition = Math.max(
      0,
      Math.min(maxScroll, this.targetScrollPosition)
    );
  }

  onWindowResize() {
    const container = this.shadowRoot.getElementById("three-container");
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }

  // Calculate rotation for a card to face the camera
  calculateCardRotation(cardZ, cameraPosition) {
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
  calculateCardOpacity(cardZ, cameraZ) {
    const MIN_OPACITY = 0.3;
    const FADE_DISTANCE = 40;
    
    const distance = Math.abs(cardZ - cameraZ);
    return Math.max(MIN_OPACITY, 1 - distance / FADE_DISTANCE);
  }

  updateCards() {
    // Smooth scroll with damping
    this.scrollPosition +=
      (this.targetScrollPosition - this.scrollPosition) * this.SCROLL_DAMPING;

    // Update each card
    this.cards.forEach((card) => {
      // Update position
      card.position.z = card.userData.baseZ + this.scrollPosition;
      
      // Update rotation to face camera
      card.rotation.x = this.calculateCardRotation(card.position.z, this.camera.position);
      
      // Update opacity based on distance
      card.material.opacity = this.calculateCardOpacity(card.position.z, this.camera.position.z);
    });

    this.updateMiniMapIndicator();
  }

  checkHover() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.cards);

    if (
      this.hoveredCard &&
      (!intersects.length || this.hoveredCard !== intersects[0].object)
    ) {
      this.hoveredCard.material.emissiveIntensity = 0.1;
      this.hoveredCard.scale.set(1, 1, 1);
      this.hoveredCard = null;
      this.clearEventPanel();
      this.renderer.domElement.style.cursor = 'default';
    }

    if (intersects.length > 0) {
      const card = intersects[0].object;
      if (this.hoveredCard !== card) {
        this.hoveredCard = card;
        card.material.emissiveIntensity = 0.3;
        card.scale.set(1.05, 1.05, 1.05);
        this.displayEventDetails(card.userData.eventData);
        this.renderer.domElement.style.cursor = 'pointer';
      }
    }
  }

  displayEventDetails(event) {
    if (!event) return;

    const content = this.shadowRoot.getElementById("event-content");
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

  clearEventPanel() {
    const content = this.shadowRoot.getElementById("event-content");
    content.innerHTML =
      '<p class="placeholder">Hover over an event card to see details</p>';
  }

  initMiniMap() {
    const miniMapWrapper = this.shadowRoot.querySelector(".mini-map-wrapper");

    const existingEvents = miniMapWrapper.querySelector(".mini-map-events");
    if (existingEvents) {
      existingEvents.remove();
    }

    const eventsContainer = document.createElement("div");
    eventsContainer.className = "mini-map-events";

    this.eventsData.forEach((event, index) => {
      const eventBlock = document.createElement("div");
      eventBlock.className = "mini-map-event";
      eventBlock.dataset.index = index;
      eventBlock.dataset.type = event.type;

      const eventTitle = document.createElement("span");
      eventTitle.className = "mini-map-event-title";
      eventTitle.textContent =
        event.title.length > 25
          ? event.title.substring(0, 25) + "..."
          : event.title;

      eventBlock.appendChild(eventTitle);
      eventBlock.addEventListener("click", () => this.scrollToEvent(index));

      eventsContainer.appendChild(eventBlock);
    });

    miniMapWrapper.appendChild(eventsContainer);
  }

  scrollToEvent(index) {
    const targetPosition = index * (this.CARD_HEIGHT + this.CARD_SPACING);

    if (window.gsap) {
      gsap.to(
        { value: this.targetScrollPosition },
        {
          value: targetPosition,
          duration: 1.0,
          ease: "power2.inOut",
          onUpdate: () => {
            this.targetScrollPosition = targetPosition;
          },
        }
      );
    } else {
      this.targetScrollPosition = targetPosition;
    }
  }

  updateMiniMapIndicator() {
    const indicator = this.shadowRoot.getElementById("viewport-indicator");
    if (!indicator || this.eventsData.length === 0) return;

    const eventElements = this.shadowRoot.querySelectorAll(".mini-map-event");
    if (!eventElements.length) return;

    const firstElement = eventElements[0];
    const lastElement = eventElements[eventElements.length - 1];

    const startY = firstElement.offsetTop;
    const endY = lastElement.offsetTop;
    const range = endY - startY;

    const maxScroll =
      (this.eventsData.length - 1) * (this.CARD_HEIGHT + this.CARD_SPACING);
    const scrollPercent = maxScroll > 0 ? this.scrollPosition / maxScroll : 0;

    const indicatorY = startY + scrollPercent * range;

    indicator.style.top = `${indicatorY}px`;
    indicator.style.height = `${firstElement.offsetHeight}px`;

    const currentIndex = Math.floor(
      scrollPercent * (this.eventsData.length - 1)
    );
    eventElements.forEach((el, i) => {
      el.classList.toggle("active", i === currentIndex);
    });
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));

    this.updateCards();
    this.checkHover();

    this.renderer.render(this.scene, this.camera);
  }
}

customElements.define("event-scroller", EventScroller);
