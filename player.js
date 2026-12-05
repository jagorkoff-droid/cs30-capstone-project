// Player handler module
// Handles first-person looking, WASD movement, sprinting, crouching, jumping, and potentially simple collisions

import { world } from "./sketch.js";

export class Player {
  constructor(playerCamera, rendererCanvas, crosshairs) {
    this.camera = playerCamera;
    this.rendererCanvas = rendererCanvas;
    this.crosshairs = crosshairs;

    this.camera.rotation.order = "YXZ";

    this.dustSpawn = new THREE.Vector3(0, 1.7, 5);
    this.stormSpawn = new THREE.Vector3(-160, 1.7, 5);

    if (world === "dust") {
      this.currentSpawn = this.dustSpawn;
    }
    else if (world === "storm") {
      this.currentSpawn = this.stormSpawn;
    }

    // .clone() to prevent spawn coordniates from changing as you move
    this.position = this.currentSpawn.clone();
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.onGround = true;
    this.hasTouchedMap = false;
    this.lowBuffer = -20;

    this.radius = 0.7;
    this.standHeight = 1.8;
    this.crouchHeight = 0.9;
    this.currentHeight = this.standHeight;

    this.walkSpeed = 6;
    this.sprintSpeed = 8;
    this.crouchSpeed = 4;
    this.jumpForce = 9;
    this.jumpCooldown = 500; 
    this.lastJumpTime = 0;
    this.gravity = 28;

    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = 0.005;

    this.raycaster = new THREE.Raycaster();
    this.wallDirections = [];
    this.directionalRaycasterNumber = 16;

    for (let i = 0; i < this.directionalRaycasterNumber; i++) {
      const angle = i * PI * 2 / this.directionalRaycasterNumber;
      this.wallDirections.push(new THREE.Vector3(cos(angle), 0, sin(angle)));
    }

    // Object that tracks which keys are currently being held down
    this.keys = {};
    this.pointerLocked = false;

    this.currentWeapon = "none";
    this.weapons = ["rifle", "pistol", "shotgun", "knife"];
    this.currentWeaponIndex = -1;
    this.lastWeaponSwitch = 0;
    this.weaponSwitchCooldown = 750;

    this.createControls();
  }

  displayCrosshair() {
    clear();

    if (!this.isPointerLocked()) {
      return;
    }

    const crosshair = this.crosshairs[this.currentWeapon];

    if (!crosshair || crosshair === "none") {
      return;
    }

    push();

    imageMode(CENTER);
    image(crosshair, width/2, height/2);

    pop();
  }

  createControls() {
    // Listens for any key press and marks its key code
    window.addEventListener("keydown", (event) => {
      this.keys[event.code] = true;
    });

    // Listens for any key release and marks its key code as false to stop movement
    window.addEventListener("keyup", (event) => {
      this.keys[event.code] = false;
    });

    // Clicking anywhere on the webpage will lock the cursor to the centre of the screen to ensure it does not leave the window
    document.addEventListener("click", () => {
      if (!this.isPointerLocked()) {
        this.requestPointerLock();
      }
    });

    // Only rotates the camera when the mouse is locked, movementX and movementY measure how many pixels the mouse has moved since the previous frame
    document.addEventListener("mousemove", (event) => {
      if (this.isPointerLocked()) {
        this.rotateCamera(event.movementX, event.movementY);
      }
    });

    // Scroll for weapon
    window.addEventListener("wheel", (event) => {
      if (this.isPointerLocked()) {
        if (millis() - this.lastWeaponSwitch < this.weaponSwitchCooldown) {
          return;
        }

        if(event.deltaY > 0) {
          this.currentWeaponIndex--;
        }
        else if (event.deltaY < 0) {
          this.currentWeaponIndex++;
        }

        if (this.currentWeaponIndex >= this.weapons.length) {
          this.currentWeaponIndex = 0;
        }
        else if (this.currentWeaponIndex < 0) {
          this.currentWeaponIndex = this.weapons.length - 1;
        }

        this.currentWeapon = this.weapons[this.currentWeaponIndex];

        this.lastWeaponSwitch = millis();
      }
    });
  }

  isPointerLocked() {
    return document.pointerLockElement === this.rendererCanvas;
  }

  requestPointerLock() {
    if (this.rendererCanvas) {
      this.rendererCanvas.requestPointerLock();
    }
  }

  rotateCamera(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch -= dy * this.sensitivity;

    // Clamp pitch
    const maxPitch = PI / 2 - 0.05;
    this.pitch = max(-maxPitch, min(maxPitch, this.pitch));

    // In rotation, x is up and down, and y is left and right
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  update(deltaTime, colliders, mapColliders) {
    // Checks if left ctrl or c is held down
    const isCrouching = this.onGround && (this.keys["ControlLeft"] || this.keys["KeyC"]);
    const targetHeight = isCrouching ? this.crouchHeight : this.standHeight;
    const previousHeight = this.currentHeight;
    // Smoothly blends currentHeight toward targetHeight rather than snapping instantly
    this.currentHeight = lerp(this.currentHeight, targetHeight, min(1, deltaTime * 15));

    // Keeps the player's feet planted on the floor while their camera lowers or rises
    if (this.onGround) {
      this.position.y += this.currentHeight - previousHeight;
    }

    // Controls movement speeds
    let speed = this.walkSpeed;
    if (isCrouching) {
      speed = this.crouchSpeed;
    }
    else if (this.keys["ShiftLeft"] && this.keys["KeyW"]) {
      speed = this.sprintSpeed;
    }

    // Finds which way is forward and right in a 3D space
    // To stop a player from flying into the sky or walking into the floor, y is 0
    const forward = new THREE.Vector3(-sin(this.yaw), 0, -cos(this.yaw));
    const right = new THREE.Vector3(cos(this.yaw), 0, -sin(this.yaw));
    const moveDirection = new THREE.Vector3(0, 0, 0);

    // Adds or suntracts the forward and right vectors
    if (this.keys["KeyW"]) {
      moveDirection.add(forward);
    }
    if (this.keys["KeyS"]) {
      moveDirection.sub(forward);
    }
    if (this.keys["KeyD"]) {
      moveDirection.add(right);
    }
    if (this.keys["KeyA"]) {
      moveDirection.sub(right);
    }

    // Shrinks the combined vector length back to one unit vector ensuring holding two keys does not increase speed
    if (moveDirection.lengthSq() > 0) {
      moveDirection.normalize();
    }

    // Multiples current unit direction by current speed to set horizontal velocity
    this.velocity.x = moveDirection.x * speed;
    this.velocity.z = moveDirection.z * speed;

    // Jump
    if (this.keys["Space"] && this.onGround && !isCrouching  && !this.keys["ShiftLeft"] && millis() - this.lastJumpTime >= this.jumpCooldown) {
      this.velocity.y = this.jumpForce;
      this.onGround = false;
      this.lastJumpTime = millis();
    }
    //sprint jump
    else if (this.keys["Space"] && this.onGround && !isCrouching && millis() - this.lastJumpTime >= this.jumpCooldown) {
      this.velocity.y = this.jumpForce * 1.15;
      this.onGround = false;
      this.lastJumpTime = millis();
    }
    // Apply gravity
    this.velocity.y -= this.gravity * deltaTime;

    // Moves and checks collisions one axis at a time, allowing a player to glide over walls rather than getting stuck on corners
    this.position.x += this.velocity.x * deltaTime;
    this.resolveCollisions(colliders, "x");

    this.position.z += this.velocity.z * deltaTime;
    this.resolveCollisions(colliders, "z");

    this.resolveMapWalls(mapColliders);

    this.onGround = false;
    this.position.y += this.velocity.y * deltaTime;
    this.resolveCollisions(colliders, "y");

    this.resolveMapCeiling(mapColliders);
    this.resolveMapFloor(mapColliders);

    // Keep on floor
    if (!this.hasTouchedMap && this.position.y <= this.currentHeight) {
      this.position.y = this.currentHeight;
      this.velocity.y = 0;
      this.onGround = true;
    }
    else if (this.position.y <= this.lowBuffer + this.currentHeight) {
      this.position.copy(this.currentSpawn);
      this.camera.position.copy(this.currentSpawn);
      this.velocity.y = 0;
      this.onGround = true;
      this.hasTouchedMap = false;
    }

    // Smooth camera height changes
    this.camera.position.y = lerp(this.camera.position.y, this.position.y, Math.min(1, 20 * deltaTime));

    // Sets the player's updated 3D coordinates directly onto the Three.js camera
    this.camera.position.set(this.position.x, this.camera.position.y, this.position.z);

    this.displayCrosshair();
  }

  resolveCollisions(colliders, axis) {
    // Builds an invisible AABB around the player from feet to eyes
    const hitBox = new THREE.Box3(new THREE.Vector3(this.position.x - this.radius, this.position.y - this.currentHeight, this.position.z - this.radius), new THREE.Vector3(this.position.x + this.radius, this.position.y, this.position.z + this.radius));

    for (let object of colliders) {
      // Builds an invisble bounding box matching the edges of the 3D object
      const objectBox = new THREE.Box3().setFromObject(object);

      // Checks if the player's box overlaps with the objects's
      if (hitBox.intersectsBox(objectBox)) {
        if (axis === "x") {
          if (this.velocity.x > 0) {
            // Moving right into obstacle: snap player to left edge
            this.position.x = objectBox.min.x - this.radius - 0.001;
          }
          // Moving left into obstacle: snap player to right edge
          if (this.velocity.x < 0) {
            this.position.x = objectBox.max.x + this.radius + 0.001;
          }
          this.velocity.x = 0;
        }
        else if (axis === "z") {
          // Moving backward into obstacle: snap player to back edge
          if (this.velocity.z > 0) {
            this.position.z = objectBox.min.z - this.radius - 0.001;
          }
          // Moving forward into obstacle: snap player to front edge
          if (this.velocity.z < 0) {
            this.position.z = objectBox.max.z + this.radius + 0.001;
          }
          this.velocity.z = 0;
        }
        else if (axis === "y") {
          // Hit ceiling: stop upward momentum
          if (this.velocity.y > 0 && this.position.y - this.currentHeight < objectBox.min.y) {
            this.position.y = objectBox.min.y;
            this.velocity.y = 0;
          }
          // Falling onto obstacle: land on top
          else if (this.velocity.y < 0) {
            this.position.y = objectBox.max.y + this.currentHeight;
            this.onGround = true;
            this.velocity.y = 0;
          }
        }
      }
    }
  }

  resolveMapWalls(mapColliders) {
    const bottomHeight = this.onGround ? 0.6 : 0.55;
    const checkHeights = [this.position.y - this.currentHeight + bottomHeight, this.position.y - this.currentHeight * 0.5, this.position.y - 0.1];

    // Collision checks twice per frame to stop gettng squeezed in tight spaces
    for (let y of checkHeights) {
      for (let direction of this.wallDirections) {
        this.raycaster.set(new THREE.Vector3(this.position.x, y, this.position.z), direction);
        this.raycaster.far = this.radius;

        // Checks for intersection, does not check child elements, returns intersection points array
        const hits = this.raycaster.intersectObjects(mapColliders, false);

        if (hits.length > 0) {
          const pushBack = this.radius - hits[0].distance;
          this.position.addScaledVector(direction, -pushBack);
        }
      }
    }
  }

  resolveMapFloor(mapColliders) {
    const origin = new THREE.Vector3(this.position.x, this.position.y - this.currentHeight + 0.8, this.position.z);
    this.raycaster.set(origin, new THREE.Vector3(0, -1, 0));
    this.raycaster.far = 1;

    // Checks for intersection, does not check child elements, returns intersection points array
    const hits = this.raycaster.intersectObjects(mapColliders, false);
    if (hits.length > 0 && this.velocity.y <= 0) {
      this.position.y = hits[0].point.y + this.currentHeight;
      this.velocity.y = 0;
      this.onGround = true;
      this.hasTouchedMap = true;
    }
  }

  resolveMapCeiling(mapColliders) {
    const origin = new THREE.Vector3(this.position.x, this.position.y - this.currentHeight * 0.5, this.position.z);
    this.raycaster.set(origin, new THREE.Vector3(0, 1, 0));
    // Chest to just above head
    this.raycaster.far = this.currentHeight * 0.5 + 0.05;

    const hits = this.raycaster.intersectObjects(mapColliders, false);
    if (hits.length > 0 && this.velocity.y > 0) {
      // Kill upward velocity while snapping head just below ceiling surface
      this.position.y = hits[0].point.y - 0.01;
      this.velocity.y = 0;
    }
  }
}