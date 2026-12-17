// CS30 Final Project
// James Gorkoff and Narayan Thibodeau
// Date
//
// Extra for Experts:
// - describe what you did to take this project "above and beyond"

//for animations use (JSON.stringify(editor.selected.animations.map(a => a.toJSON()))) in three.js browser console after importing fbx to editor

import { Player } from "./player.js";

// Multiplayer (optional for now)
let socket = null;
let multiplayerEnabled = true;
let remotePlayerModels = {};
let remoteAnimationMixers = {};
let remoteCurrentAnimations = {};
let remoteRunSpeeds = {};
let multiplayerConnected = false;
let multiplayerSendTimer = 0;

const MULTIPLAYER_SERVER = "https://cs30-backfire.ca:8080";

// Choose "dust" or "storm"
export const world = "dust";

const PLAYER_MODEL_SCALE = 0.00028;
const CHARACTER_SPACING = 2;

let gui;
let scene;
let playerCamera;
let renderer;

let player;
let playerModel;

let wasOnGround = true;
let jumpedThisFrame = false;

let currentCharacterAnimation = -1;
let lastAnimation = 1;

let runAnimationSpeed = 1;
const SPRINT_ANIMATION_SPEED = 1.4;

let colliders = [];
let mapColliders = [];

let models = [];
let nextCharacterX = 0;

let crosshairs;
let crosshairDefault;
let crosshairShotgun;
let crosshairKnife;

let skybox = "";

let assaultRifle;
let shotgun;
let currentWeapon = assaultRifle;

let isAiming = false;
let isMoving;

const manager = new THREE.LoadingManager();
manager.addHandler(/\.tga$/i, new window.TGALoader(manager));
const fbxModelLoader = new window.FBXLoader(manager);

let animationMixers = [];
let animationDeltaTime;
let currentAction = null;

let animationFiles = [
  '3D Assets/Character Models/rig-animations/run-forward.json',
  '3D Assets/Character Models/rig-animations/rifle-ready.json',
  '3D Assets/Character Models/rig-animations/rifle-jump.json',
  '3D Assets/Character Models/rig-animations/death.json',
  '3D Assets/Character Models/rig-animations/rifle-run-backwards.json',
  '3D Assets/Character Models/rig-animations/crouch-idle.json',
  '3D Assets/Character Models/rig-animations/crouch-walk.json',
  '3D Assets/Character Models/rig-animations/aim-pose.json',
];

let animationClips = [];

let assaultRifleScale = 85;
let shotgunScale = 20;

let assaultRifleOffsets = {
  0: {pos: [-326, 680, 0], rot: [14.1, 19.4, 17.5]},   //forwards
  1: {pos: [-221, 550, 0], rot: [8.1, 6.6, 4.9]},   //idle
  2: {pos: [-326, 680, 0], rot: [14.1, 19.4, 17.5]},   //jump
  4: {pos: [-120, 596, 0], rot: [7.9, 6.5, 10.8]},   //backwards
  5: {pos: [-114, 600, 0], rot: [17.4, 9.2, 1.6]},   //crouch idle
  6: {pos: [-114, 720, 0], rot: [17.4, 15.1, 1.6]},   //crouch walk
};

let shotgunOffsets = {
  0: {pos: [-996, 760, 0]},   //forwards
  1: {pos: [-1100, 980, 0]},   //idle
  2: {pos: [-326, 680, 0]},   //jump
  4: {pos: [-1050, 1096, 0]},   //backwards
  5: {pos: [-1094, 1310, 0]},   //crouch idle
  6: {pos: [-1184, 720, 0]},   //crouch walk
};

let rifleAimOffset = {pos: [-480, 548, -30], rot: [86, 96.7, 64.8]}; //rifle aim positions & rotationss

let shotgunAimOffset = {pos: [-840, 1130, 0]}; //shotgun aim postions (uses same rotations)


async function setup() {
  // p5.js

  gui = createCanvas(windowWidth, windowHeight);
  // Pins the top-left corner of the p5.js canvas to the exact top-left corner of the window
  pixelDensity(1);
  gui.position(0, 0);
  // Sets the CSS stacking order so the p5.js GUI always sits on top of the Three.js 3D canvas
  gui.style('z-index', '1');
  // Makes the p5.js canvas invisible to clicks, making you start in the Three.js gameplay mode
  gui.style('pointer-events', 'none');


  // Three.js

  // 3D world container
  scene = new THREE.Scene();
  // Player camera, FOV = 85 degrees, aspect ratio is set to ensure 3D image is not stretched, nothing closer than 0.1 units will render (near clipping), nothing farther than 1000 units will render (far clipping)
  playerCamera = new THREE.PerspectiveCamera(85, windowWidth / windowHeight, 0.1, 1000);
  // 3D graphics engine, antialiasing smooths out jagged edges on 3D shapes
  renderer = new THREE.WebGLRenderer({antialias: true});
  // Makes Three.js 3D canvas fill entire browser window
  renderer.setSize(windowWidth, windowHeight);
  // Attaches the Three.js canvas onto the HTML webpage so you are actually able to see it
  document.body.appendChild(renderer.domElement);
  // Moves the cameras 5 units backward along the z-axis, ensuring it is not stuck at the centre (0, 0, 0) of the world
  playerCamera.position.z = 5;

  // Load maps
  if (world === "dust") {
    models.push(await loadModel('./3D Assets/Map Models & Assets/dust2.fbx', 'map'));
    skybox = "3D Assets/Map Models & Assets/skyboxes/starry_sky.hdr";
  }
  else if (world === "storm") {
    models.push(await loadModel('./3D Assets/Map Models & Assets/storm.fbx', 'map'));
    skybox = "3D Assets/Map Models & Assets/skyboxes/night_sky.hdr";
  }

  // Skybox
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const hdrLoader = new HDRLoader();
  hdrLoader.load(skybox, (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = texture;
    scene.environment = texture;
  });

  // Crosshairs
  crosshairDefault = await loadImage("2D Assets/Crosshairs/crosshair-default.png");
  crosshairShotgun = await loadImage("2D Assets/Crosshairs/crosshair-shotgun.png");
  crosshairKnife = await loadImage("2D Assets/Crosshairs/crosshair-knife.png");

  crosshairs = {
    none: "none",
    rifle: crosshairDefault,
    pistol: crosshairDefault,
    shotgun: crosshairShotgun,
    knife: crosshairKnife,
  };

  // Player
  player = new Player(playerCamera, renderer.domElement, crosshairs);

  playerModel = await loadModel('./3D Assets/Character Models/First Person Models/phoenix_first_person_3.fbx', 'character');
  models.push(playerModel);
  
  // Animation code
  animationClips = await Promise.all(animationFiles.map(file => loadAnimation(file)));

  animationMixers[0] = new THREE.AnimationMixer(playerModel);

  // Start idle animation
  playAnimation(0, 1);
  lastAnimation = 1;

  assaultRifle = await attachWeaponToHand(playerModel, './3D Assets/Weapon Models/ak47.fbx', assaultRifleScale);
  shotgun = await attachWeaponToHand(playerModel, './3D Assets/Weapon Models/shotgun_real.fbx', shotgunScale);
  equipWeapon(assaultRifle);

  connectMultiplayer();
}

function connectMultiplayer() {
  // Multiplayer is currently optional, if Socket.IO is not loaded, stay offline
  if (!multiplayerEnabled || typeof io === "undefined") {
    console.log("Multiplayer unavailable. Running locally.");
    return;
  }

  socket = io(MULTIPLAYER_SERVER, {
    reconnection: true,
    reconnectionAttempts: 3,
    timeout: 300,
  });

  socket.on("connect", () => {
    multiplayerConnected = true;
    console.log("Connected to multiplayer server!");
  });

  socket.on("currentPlayers", (players) => {
    console.log("Current players:", players);

    for (const id in players) {
      if (id !== socket.id) {
        addRemotePlayer(players[id]);
      }
    }
  });

  socket.on("playerJoined", (newPlayer) => {
    console.log("Player joined:", newPlayer.id);
    addRemotePlayer(newPlayer);
  });

  socket.on("playerMoved", (updatedPlayer) => {
    const model = remotePlayerModels[updatedPlayer.id];
    const newAnimation = updatedPlayer.animation;

    if (!model) {
      return;
    }

    const crouchOffset = (newAnimation === 5 || newAnimation === 6) ? 0.8: 0;

    model.position.set(
      updatedPlayer.x,
      updatedPlayer.y - 1.7 + 0.2 + crouchOffset,
      updatedPlayer.z,
    );

    model.rotation.y = updatedPlayer.yaw - PI/2 - PI/4 + (updatedPlayer.isIdle ? 0 : -PI/4) + (updatedPlayer.isMovingLeft ? PI/5 : 0) + (updatedPlayer.isMovingForward ? PI/12 : 0);

    // Update animation
    const mixer = remoteAnimationMixers[updatedPlayer.id];

    if (!mixer || newAnimation < 0 || newAnimation >= animationClips.length) {
      return;
    }

    if (newAnimation !== remoteCurrentAnimations[updatedPlayer.id]) {
      mixer.stopAllAction();

      const action = mixer.clipAction(animationClips[newAnimation]);

      if (newAnimation === 2 || newAnimation === 3) {
        action.setLoop(THREE.LoopOnce);
        action.clampWhenFinished = true;
      }
      else {
        action.setLoop(THREE.LoopRepeat);
      }

      action.reset();
      action.play();

      remoteCurrentAnimations[updatedPlayer.id] = newAnimation;
    }

    // Update animatiion speed
    const activeAnimation = remoteCurrentAnimations[updatedPlayer.id];

    if (activeAnimation !== undefined) {
      const activeAction = mixer.clipAction(animationClips[activeAnimation]);
      // Return 1 if updatedPlayer.speed is undefined, otherwise return updatedPlayer.speed
      activeAction.timeScale = updatedPlayer.speed ?? 1;
    }
  });

  socket.on("playerLeft", (playerId) => {
    console.log("Player left:", playerId);

    const model = remotePlayerModels[playerId];
    const mixer = remoteAnimationMixers[playerId];

    if (model) {
      scene.remove(model);
      delete remotePlayerModels[playerId];
    }

    if (mixer) {
      mixer.stopAllAction();
      delete remoteAnimationMixers[playerId];
    }

    delete remoteCurrentAnimations[playerId];
    delete remoteRunSpeeds[playerId];
  });

  socket.on("connect_error", (error) => {
    multiplayerConnected = false;
    console.log("Multiplayer unavailable. Running locally.", error.message);
  });

  socket.on("disconnect", () => {
    multiplayerConnected = false;
    console.log("Disconnected from multiplayer server.");
  });

  socket.on("serverFull", () => {
    console.log("The multiplayer server is full");
  });
}

function sendPlayerPosition(dt) {
  if (!multiplayerConnected || !socket || !player) {
    return;
  }

  multiplayerSendTimer += dt;

  // Send updates 20 times per second
  if (multiplayerSendTimer < 1/60) {
    return;
  }

  multiplayerSendTimer = 0;

  socket.emit("playerMove", {
    x: player.position.x,
    y: player.position.y,
    z: player.position.z,
    yaw: player.yaw,
    animation: currentCharacterAnimation,
    speed: currentCharacterAnimation === 0 ? runAnimationSpeed : 1,

    isMovingForward: player.keys["KeyW"] && currentCharacterAnimation !== 1 && !player.keys["KeyC"],
    isMovingLeft: player.keys["KeyA"] && !player.keys["KeyW"] && currentCharacterAnimation !== 1 && !player.keys["KeyC"],
  });
}

async function addRemotePlayer(playerData) {
  if (remotePlayerModels[playerData.id]) {
    return;
  }

  const model = await loadModel("./3D Assets/Character Models/phoenix.fbx","player");

  model.position.set(
    playerData.x,
    playerData.y - 1.7 + 0.2,
    playerData.z,
  );

  model.rotation.y = playerData.yaw - PI/2 - PI/4;

  remotePlayerModels[playerData.id] = model;

  // Give this player their own animation mixer
  const mixer = new THREE.AnimationMixer(model);
  remoteAnimationMixers[playerData.id] = mixer;

  // Start with idle animation
  remoteCurrentAnimations[playerData.id] = 1;
  remoteRunSpeeds[playerData.id] = 1;

  const idleAction = mixer.clipAction(animationClips[1]);
  idleAction.setLoop(THREE.LoopRepeat);
  idleAction.play();
}

function draw() {
  if (!player) {
    return;
  }

  updateDeltaTime();
  sendPlayerPosition(deltaTime / 1000);
  checkMovement();
  checkPlayerAnimation();

  // Prevent large animation jumps, 
  animationDeltaTime = min(deltaTime/1000, 0.05);
  updateRunAnimationSpeed(animationDeltaTime);
  
  // Update the animations
  for (let i=0; i<animationMixers.length; i++) {
    animationMixers[i].update(animationDeltaTime);
  }

  for (const id in remoteAnimationMixers) {
    remoteAnimationMixers[id].update(animationDeltaTime);
  }

  checkIfMoving();
  moveCharacterModel();
  setWeaponOffset(currentWeapon, currentCharacterAnimation);
  removeFirstPersonLegs();
  renderScene();
}

function renderScene() {
  // Takes a snapshot of what the camera currently sees in the scene and draws it onto the screen
  let targetFov;

  if (isAiming) {
    //aiming fov
    targetFov = 55;
  }
  else {
    //normal fov
    targetFov = 85;
  }

  //lerp to get to the target fov
  playerCamera.fov = THREE.MathUtils.lerp(playerCamera.fov, targetFov, 0.15);
  playerCamera.updateProjectionMatrix();

  renderer.render(scene, playerCamera);
}

function updateDeltaTime() {
  // Clamp delta time
  const dt = Math.min(deltaTime / 1000, 0.05);
  player.update(dt, colliders, mapColliders);
}

window.setup = setup;
window.draw = draw;

// p5.js may have already looked for setup() before it finished loading so start it manually if it hasn't yet
if (!document.querySelector('canvas')) {
  new p5();
}

// Model loader, loads an fbx model from the array, scales it, fixes its texture
function loadModel(path, modelType = 'character') {
  let scale;
  let modelX;
  let modelY = 0;

  if (modelType === 'character') {
    scale = PLAYER_MODEL_SCALE;
    modelX = nextCharacterX;
    modelY = 0.1;
    nextCharacterX += CHARACTER_SPACING;
  }

  else if (modelType === 'map') {
    if (path === './3D Assets/Map Models & Assets/dust2.fbx') {
      scale = 0.022;
      modelX = -7;
    }
    else if (path === './3D Assets/Map Models & Assets/storm.fbx') {
      scale = 0.0097;
      modelX = -140;
    }
  }
  else if (modelType === 'player') {
    scale = PLAYER_MODEL_SCALE;
    modelX = 0;
    modelY = 0.1;
  }

  return new Promise(function(resolve, reject) {
    fbxModelLoader.load(path, function(object) {
      object.scale.setScalar(scale);
      object.position.set(modelX, modelY, 0);

      object.traverse(function(child) {
        if (!child.isMesh) {
          return;
        }

        if (modelType === "map") {
          mapColliders.push(child);
        }

        let mats;
        if (Array.isArray(child.material)) {
          mats = child.material;
        }
        else {
          mats = [child.material];
        }

        // Change the materials so that they aren't inside out
        mats.forEach(function(material) {
          material.transparent = false;
          material.side = THREE.DoubleSide;
          material.color.set(0xffffff);
          //phong (3d per pixel lighting) variables 
          if (material.isMeshPhongMaterial) {
            material.shininess = 20;
            material.specular.set(0x111111);
          }
          //if translucent/transparent make it only viewable from its correct orientation (not through the back of the head)
          if (material.map) {
            if (modelType === "map") {
              material.transparent = true;
              material.side = THREE.FrontSide;
              material.alphaTest = 0.01;
            } 
            //for the first person view because the alpha needs to be changed otherwise phong makes it black
            else {
              material.transparent = false;
              material.alphaTest = 0.01; 
              material.opacity = 1;
              material.side = THREE.FrontSide;
              material.depthWrite = true;
            }
          }
        });

        if (child.geometry.groups.length === 0) {
          // Use first material (embedded texture)
          child.material = mats[0];
        }
        else {
          // Make sure each part gets the right texture if more than one image is referenced 
          child.material = mats;
        }
      });

      scene.add(object);
      // Since the maps are so large and have lots of different textures, add a delay so it has time to load them all, otherwise it results in streaky bad texture mapping
      setTimeout(() =>{
        if (modelType !== 'map') {
          return;
        }
        object.traverse(function(child) {
          if (!child.isMesh) {
            return;
          }

          let mats;
          if (Array.isArray(child.material)) {
            mats = child.material;
          }
          else {
            mats = [child.material];
          }
          mats.forEach(function(material) {
            if (material.map) {
              material.map.wrapS = THREE.RepeatWrapping;
              material.map.wrapT = THREE.RepeatWrapping;
              material.map.needsUpdate = true;
            }
          });
        });
      }, 100);
      console.log('loaded:', path, 'at x:', modelX);
      resolve(object);
    },
    undefined,
    (error) => {
      console.error('FBX failed to load:', path, error);
      reject(error);
    }
    );
  });
}

function loadAnimation(animationFile) {
  const animLoader = new THREE.AnimationLoader();

  return new Promise(function(resolve, reject) {
    animLoader.load(animationFile, function(frames) {
      if (frames.length > 0) {
        resolve(frames[0]);
      }
      else {
        reject(new Error('no animation found' + animationFile));
      }
    },
    undefined,
    function(error) {
      reject(error);
    }
    );
  });
}


function playAnimation(characterIndexNumber, animationIndexNumber) {
  const isOneShot = animationIndexNumber === 2 || animationIndexNumber === 3;

  if (!isOneShot && currentCharacterAnimation === animationIndexNumber) {
    return;
  }

  let mixer = animationMixers[characterIndexNumber];

  let action = mixer.clipAction(animationClips[animationIndexNumber]);

  if (isOneShot) {
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
  }
  else {
    action.setLoop(THREE.LoopRepeat);
  }

  action.reset();
  action.setEffectiveWeight(1);
  action.play();

  if (currentAction !== null && currentAction !== action) {
    action.crossFadeFrom(currentAction, 0.2, true);
  }

  currentAction = action;

  currentCharacterAnimation = animationIndexNumber;

  setWeaponOffset(currentWeapon, animationIndexNumber);
}

function moveCharacterModel() {
  // Get to a better offset later...
  const backOffset = 0;
  const offsetX = sin(player.yaw) * backOffset;
  const offsetY = cos(player.yaw) * backOffset;

  playerModel.position.set(
    player.camera.position.x + offsetX,
    player.camera.position.y - player.currentHeight + 0.2,
    player.camera.position.z + offsetY,
  );

  const isIdle = currentCharacterAnimation === 1;
  const isMovingForward = player.keys["KeyW"] && currentCharacterAnimation !== 1 && !player.keys["KeyC"];
  const isMovingLeft = player.keys["KeyA"] && !player.keys["KeyW"] && currentCharacterAnimation !== 1 && !player.keys["KeyC"];

  playerModel.rotation.y = player.yaw - PI/2 - PI/4 + (isIdle ? 0 : -PI/4) + (isMovingLeft ? PI/5 : 0) + (isMovingForward ? PI/12 : 0);
}

function checkMovement() {
  jumpedThisFrame = false;

  const justJumped = wasOnGround && !player.onGround;
  const justLanded = !wasOnGround && player.onGround;

  if (justJumped) {
    playAnimation(0, 2);
    jumpedThisFrame = true;
  }
  else if (justLanded) {
    const groundAnimation = player.keys["KeyW"] ? 0 : 1;
    playAnimation(0, groundAnimation);
    lastAnimation = groundAnimation;
  }

  wasOnGround = player.onGround;
}

function checkPlayerAnimation() {
  if (!player.onGround || jumpedThisFrame) {
    return;
  }

  if(isAiming) {
    playAnimation(0, 7);
    return;
  }

  if (player.keys["KeyW"] || player.keys["KeyA"] || player.keys["KeyD"]) {
    if (player.keys["KeyC"]) {
      playAnimation(0, 6);
      lastAnimation = 6;
    }
    else {
      playAnimation(0, 0);
      lastAnimation = 0;
    }
  }
  else if (player.keys["KeyS"]) {
    if (player.keys["KeyC"]) {
      playAnimation(0, 6);
      lastAnimation = 6;
    }
    else {
      playAnimation(0, 4);
      lastAnimation = 4;    
    }
  }
  else if (player.keys["KeyC"]) {
    playAnimation(0, 5);
    lastAnimation = 5;
  }
  else {
    playAnimation(0, 1);
    lastAnimation = 1;
  }
}

function updateRunAnimationSpeed(dt) {
  const isSprinting = player.keys["KeyW"] && player.keys["ShiftLeft"] && player.onGround;

  const targetSpeed = isSprinting ? SPRINT_ANIMATION_SPEED : 1;

  runAnimationSpeed = THREE.MathUtils.damp(runAnimationSpeed, targetSpeed, 5, dt);

  const runAction = animationMixers[0].clipAction(animationClips[0]);
  runAction.timeScale = runAnimationSpeed;
}

function findRightHandBone(model) {
  let foundHand = null;
  model.traverse(function(child) {
    if (child.isBone && foundHand === null) {
      if (child.isBone && child.name.includes('mixamorigRightHand')) {
        foundHand = child;
      }
    }
  });

  console.log(foundHand);
  return foundHand;
}

async function attachWeaponToHand(characterModel, weaponModel, weaponScale) {
  let handBone = findRightHandBone(characterModel);

  if (handBone === null) {
    console.log('no right hand bone found');
    return null;
  }

  let weapon = await loadModel(weaponModel, 'weapon');

  handBone.add(weapon);

  weapon.scale.set(weaponScale, weaponScale, weaponScale);
  weapon.rotation.set(0, 0, 0);
  weapon.position.set(0, 0, 0);
  weapon.visible = false;

  console.log('weapon loaded');
  return weapon;
}

function setWeaponOffset(weapon, animationIndex) {
  if (weapon === null || weapon === undefined) {
    return;
  }

  if (isAiming) {
    if (weapon === assaultRifle) {
      weapon.position.set(rifleAimOffset.pos[0], rifleAimOffset.pos[1], rifleAimOffset.pos[2]);
    }
    else if (weapon === shotgun) {
      weapon.position.set(shotgunAimOffset.pos[0], shotgunAimOffset.pos[1], shotgunAimOffset.pos[2]);
    }
    weapon.rotation.set(rifleAimOffset.rot[0], rifleAimOffset.rot[1], rifleAimOffset.rot[2]);
    return;
  }

  let offsets;
  if (weapon === shotgun) {
    offsets = shotgunOffsets;
  }
  else {
    offsets = assaultRifleOffsets;
  }

  weapon.position.set(offsets[animationIndex].pos[0], offsets[animationIndex].pos[1], offsets[animationIndex].pos[2]);
  weapon.rotation.set(assaultRifleOffsets[animationIndex].rot[0], assaultRifleOffsets[animationIndex].rot[1], assaultRifleOffsets[animationIndex].rot[2]);
}

function keyPressed() {
  if (key === '1') {
    equipWeapon(assaultRifle);
  }
  if (key === '2') {
    equipWeapon(shotgun);
  }
}

window.keyPressed = keyPressed;

function equipWeapon(weapon) {
  if (weapon === null || weapon === undefined) {
    return;
  }

  if (assaultRifle !== null && assaultRifle !== undefined) {
    assaultRifle.visible = false;
  }
  if (shotgun !== null && shotgun !== undefined) {
    shotgun.visible = false;
  }

  weapon.visible = true;
  currentWeapon = weapon;
  setWeaponOffset(currentWeapon, currentCharacterAnimation);
}


window.addEventListener("mousedown", function(event) {
  if (event.button === 2) {
    if (isMoving === false) {
      isAiming = true;
    }
  }
});

window.addEventListener("mouseup", function(event) {
  if (event.button === 2) {
    isAiming = false;
  }
});

function checkIfMoving() {
  if (player.keys["KeyW"] || player.keys["KeyA"] || player.keys["KeyS"] || player.keys["KeyD"]) {
    isMoving = true;
  }
  else {
    isMoving = false;
  }
}

function removeFirstPersonLegs() {
  playerModel.traverse((child) => {
    if (child.isBone && child.name.includes("LeftUpLeg") || child.name.includes("RightUpLeg")) {
      child.scale.set(0, 0, 0);
    }
  });
}