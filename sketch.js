// CS30 Final Project
// James Gorkoff and Narayan Thibodeau
// Date
//
// Extra for Experts:
// - describe what you did to take this project "above and beyond"

//for animations use (JSON.stringify(editor.selected.animations.map(a => a.toJSON()))) in three.js browser console after importing fbx to editor

import { Player } from "./player.js";

// Choose "dust" or "storm"
export const world = "dust";

const PLAYER_MODEL_SCALE = 0.00028;
const CHARACTER_SPACING = 2;
const CHARACTERMODELS = 2;

let gui;
let scene;
let playerCamera;
let renderer;

let player;
let playerModel;
let headBone;

let isJumping = false;
let jumpCooldown = 500;
let lastJumpTime = 0;

let currentAnimation = 1;

let colliders = [];
let mapColliders = [];

let models = [];
let nextCharacterX = 0;

let crosshairs;
let crosshairDefault;
let crosshairShotgun;
let crosshairKnife;

let skybox = "";

const manager = new THREE.LoadingManager();
manager.addHandler(/\.tga$/i, new window.TGALoader(manager));
const fbxModelLoader = new window.FBXLoader(manager);

let animationMixers = [];
let animationDeltaTime;

let animationFiles = [
  '3D Assets/Character Models/rig-animations/run-forward.json',
  '3D Assets/Character Models/rig-animations/rifle-ready.json',
  '3D Assets/Character Models/rig-animations/rifle-jump.json',
  '3D Assets/Character Models/rig-animations/death.json',
  '3D Assets/Character Models/rig-animations/walk-forward.json'
  
];

let animationClips = [];
let lastAnimation;

async function setup() {
  // p5.js

  gui = createCanvas(windowWidth, windowHeight);
  // Pins the top-left corner of the p5.js canvas to the exact top-left corner of the window
  gui.position(0, 0);
  // Sets the CSS stacking order so the p5.js GUI always sits on top of the Three.js 3D canvas
  gui.style('z-index', '1');
  // Makes the p5.js canvas invisible to clicks, making you start in the Three.js gameplay mode
  gui.style('pointer-events', 'none');


  // Three.js

  // 3D world container
  scene = new THREE.Scene();
  // Player camera, FOV = 75 degrees, aspect ratio is set to ensure 3D image is not stretched, nothing closer than 0.1 units will render (near clipping), nothing farther than 1000 units will render (far clipping)
  playerCamera = new THREE.PerspectiveCamera(75, windowWidth / windowHeight, 0.1, 1000);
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

  playerModel = await loadModel('./3D Assets/Character Models/phoenix.fbx', 'character');
  models.push(playerModel);
  // models.push(await loadModel('./3D Assets/Character Models/arctic.fbx', 'character'));
  //models.push(await loadModel('./3D Assets/Character Models/helmet.fbx', 'character'));
  //models.push(await loadModel('./3D Assets/Character Models/urban.fbx', 'character'));

  playerModel.traverse(function(characterRig) {
    if (characterRig.isBone) {
      if (characterRig.name.includes("mixamorigHead")) {
        headBone = characterRig;
      }
    }
  });

  //animation code
  animationClips = await Promise.all(animationFiles.map(file => loadAnimation(file)));

  animationMixers[0] = new THREE.AnimationMixer(playerModel);

  animationMixers[0].addEventListener('finished', function(event) {

    //if jumping
    if (event.action.getClip() === animationClips[2]) {

      //play last atnimation
      playAnimation(0, lastAnimation);
      isJumping = false;
    }
  });
  //play idle animation
  playAnimation(0, 1);
  lastAnimation = 1;
}

  

function draw() {
  if (!player) {
    return;
  }

  updateDeltaTime();

  //prevent large animation jumps, 
  animationDeltaTime = deltaTime/1000;
  
  //update the animations
  for (let i=0; i<animationMixers.length; i++) {
    animationMixers[i].update(animationDeltaTime);
  }

  moveCharacterModel();

  renderScene();

  //TEMPORARY DELETE THIS AND MAKE REAL FUNCTION
  if (isJumping === false) {
    if (keyIsDown('w')) {
      playAnimation(0, 0);
      lastAnimation = 0;
    }
    else {
      playAnimation(0, 1); //return to idle
      lastAnimation = 1;
    }
  }
}

function renderScene() {
  // Takes a snapshot of what the camera currently sees in the scene and draws it onto the screen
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
          // If a tga has a translucent opacity make it translucnet and only visible from it's correct orientation (not through the back of trhe head)
          if (material.map) {
            material.transparent = true;
            material.side = THREE.FrontSide;
            material.alphaTest = 0.01;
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
  if (currentAnimation === animationIndexNumber) {
    return;
  }

  let mixer = animationMixers[characterIndexNumber];
  mixer.stopAllAction();
  let action = mixer.clipAction(animationClips[animationIndexNumber]);

  if (animationIndexNumber === 2 || animationIndexNumber === 3) {
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
  }
  else {
    action.setLoop(THREE.LoopRepeat);
  }

  action.play();

  currentAnimation = animationIndexNumber;
}

window.keyPressed = function(){
  if (key === ' ') {
    if (isJumping === false && millis() - lastJumpTime >= jumpCooldown) {
      lastAnimation = currentAnimation;
      isJumping = true;
      lastJumpTime = millis();

      for (let i=0; i<animationMixers.length; i++) {
        playAnimation(i, 2); //rifle jump
      }
    }
  }

  if (key === '4') {
    for (let i=0; i<animationMixers.length; i++) {
      playAnimation(i, 3); //death
    }
  }
};

function moveCharacterModel() {

  playerModel.position.set(player.position.x, player.position.y - player.currentHeight, player.position.z);
  playerModel.rotation.y = player.yaw - PI/2 - PI/4;

  if (headBone) {
    let headPosition = new THREE.Vector3();
    headBone.getWorldPosition(headPosition);

    playerCamera.position.copy(headPosition);

    let offset = new THREE.Vector3(0, 0, -0.25);

    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);

    playerCamera.position.add(offset); 
  }
}