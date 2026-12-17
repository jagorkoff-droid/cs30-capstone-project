// Login Page

const GAME_TITLE = "Backfire";

let introVideo;

let loginImage;
let loginImageOpacity = 255;

let titleFont;
let subtitleFont;

let usernameInput;
let passwordInput;

let currentUsernamme;

let loginButton;
let signUpButton;
let statusElement;
let requirementsElement;
let loginPanel;

let currentScreen = "intro";

// Tracks whether user is logging in or creating an account
let isSignUp = false;

// Prevents multiple login requests being sent at once
let isLoading = false;

// Stores status message and the colour to be displayed
let statusMessage = "";
let statusMessageColor = "#ffffff";

// Link to tge authentication server
const SERVER_URL = "https://cs30-backfire.ca:8080";

async function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  noStroke();

  // Loads intro video and hides the default HTML video element
  introVideo = createVideo("./start-assets/initial-cutscene.mp4");
  introVideo.hide();
  // Play automatically
  introVideo.elt.muted = true;
  introVideo.elt.playsInline = true;

  // GUI background image
  loginImage = await loadImage("./start-assets/login-page-image.png");

  // Loads custom fonts
  titleFont = await loadFont("./start-assets/rajdhani.bold.ttf");
  subtitleFont = await loadFont("./start-assets/rajdhani.medium.ttf");

  // Adds an event listener to listen for the video to finish
  // Changes to the login screen once the event (video ending) occurs
  introVideo.elt.addEventListener("ended", () => {
    currentScreen = "login";
  });

  // Creates the username field, password field, buttons, and panel
  createLoginParameters();

  // Starts the intro video
  introVideo.play();
}

function draw() {
  displayScreens();
}

function displayScreens() {
  if (currentScreen === "intro") {
    displayInitialCutscene();
  }
  else if (currentScreen === "login") {
    displayLoginPage();
  }
  else if (currentScreen === "success") {
    displaySuccessScreen();
  }
}


function displayInitialCutscene() {
  // Displays the video across entire canvas
  image(introVideo, 0, 0, width, height);
}

function displayLoginPage() {
  // Graduall decreases background overlay opacity, also prevents it from becoming negativr
  loginImageOpacity -= 20;
  loginImageOpacity = max(loginImageOpacity, 0);

  // Login background image
  image(loginImage, 0, 0, width, height);

  fill(0, 0, 0, loginImageOpacity);
  rect(0, 0, width, height);

  // Loads custom fonts
  textFont(titleFont);
  textSize(200);
  textStyle(BOLD);
  fill(255);
  text(GAME_TITLE, width / 10 - 8, height / 4);

  textFont(subtitleFont);
  textSize(70);
  fill(130);
  text(isSignUp ? "User Sign Up" : "User Login", width / 10, height / 4 + 70);

  showLoginParameters();
}

// Creates login inputs and buttons
function createLoginParameters() {
  // Main panel
  // Creates HTML div container element to hold other elements
  loginPanel = createDiv();
  loginPanel.style("width", "380px");
  loginPanel.style("padding", "35px");
  loginPanel.style("background", "rgba(10, 14, 20, 0.85)");
  loginPanel.style("border", "1px solid rgba(255, 255, 255, 0.35)");
  loginPanel.style("border-radius", "8px");
  loginPanel.style("box-sizing", "border-box");

  // Username
  // Creates an HTML text input field
  usernameInput = createInput("");
  // Placeholder text
  usernameInput.attribute("placeholder", "Username");
  // Places username field into loginPanel div
  usernameInput.parent(loginPanel);

  // Password
  // Browser hides actual characters when password type is used
  passwordInput = createInput("", "password");
  passwordInput.attribute("placeholder", "Password");
  passwordInput.parent(loginPanel);

  // Account requirements
  requirementsElement = createDiv();
  requirementsElement.parent(loginPanel);

  // Adds HTML content inside the div
  // Creates a list inside
  requirementsElement.html(`
    <div style="color: #ff7873; font-weight: bold: margin-bottom: 8px;">
      Account Requirements:
    </div>

    <ul style="padding-left: 20px; margin: 0;">
      <li>Username: 3 - 20 characters</li>
      <li>Password: 3 - 128 characters</li>
      <li>Username must be unique</li>
    </ul>
  `);

  requirementsElement.style("color", "#bbbbbb");
  requirementsElement.style("font-family", "arial");
  requirementsElement.style("font-size", "12px");
  requirementsElement.style("letter-spacing", "1px");
  requirementsElement.style("line-height", "22px");
  requirementsElement.style("margin-bottom", "18px");

  // Hides requirements until the user choses to sign up
  requirementsElement.hide();

  // Status message
  // Empty HTML paragraph for errors and success messages to be displayed
  statusElement = createP("");
  statusElement.parent(loginPanel);
  // HTML ID for identification
  statusElement.id("status-message");

  statusElement.style("width", "100%");
  statusElement.style("text-align", "center");
  statusElement.style("font-family", "arial");
  statusElement.style("font-size", "14px");
  statusElement.style("letter-spacing", "1px");
  statusElement.style("margin", "0 0 15px 0");
  statusElement.style("min-height", "18px");

  // Inpuy styling
  let inputs = [usernameInput, passwordInput];

  for (let input of inputs) {
    input.style("width", "100%");
    input.style("height", "48px");
    input.style("margin-bottom", "18px");
    input.style("padding", "0 14px");
    input.style("box-sizing", "border-box");
    input.style("background", "rgba(155, 155, 155, 0.6)");
    input.style("border", "1px solid rgba(255, 255, 255, 0.15)");
    input.style("border-radius", "4px");
    input.style("color", "#ffffff");
    input.style("font-size", "15px");
    input.style("letter-spacing", "2px");
    input.style("outline", "none");
  }

  // Login button
  // Creates a button with text
  loginButton = createButton("Login");
  loginButton.parent(loginPanel);
  // Runs authenticateUser() when button is clicked
  loginButton.mousePressed(authenticateUser);

  loginButton.style("width", "100%");
  loginButton.style("height", "48px");
  loginButton.style("background", "#e65b24");
  loginButton.style("border", "none");
  loginButton.style("border-radius", "4px");
  loginButton.style("color", "#4d4d4d");
  loginButton.style("font-size", "16px");
  loginButton.style("font-weight", "bold");
  loginButton.style("letter-spacing", "3px");
  loginButton.style("cursor", "pointer");

  signUpButton = createButton("No Account? Sign Up");
  signUpButton.parent(loginPanel);

  signUpButton.style("width", "100%");
  signUpButton.style("height", "40px");
  signUpButton.style("margin-top", "12px");
  signUpButton.style("background", "transparent");
  signUpButton.style("border", "1px solid rgba(255, 110, 40, 0.4)");
  signUpButton.style("border-radius", "4px");
  signUpButton.style("color", "#FF7837");
  signUpButton.style("font-size", "13px");
  signUpButton.style("font-weight", "bold");
  signUpButton.style("letter-spacing", "2px");
  signUpButton.style("cursor", "pointer");

  // Hover colours
  signUpButton.mouseOver(() => {
    signUpButton.style("background", "rgba(255, 110, 40, 0.15)");
  });
  signUpButton.mouseOut(() => {
    signUpButton.style("background", "transparent");
  });

  // Switch between login and sign up
  signUpButton.mousePressed(() => {
    if (!isSignUp) {
      isSignUp = true;
      requirementsElement.show();
  
      // Changes button labels
      loginButton.html("Sign Up");
      signUpButton.html("Back");
    }
    else {
      if (isSignUp) {
        isSignUp = false;
        requirementsElement.hide();

        loginButton.html("Login");
        signUpButton.html("No Account? Sign Up");
      }
    }

  });

  // Hides entire panel and all children when it is first instantiated
  loginPanel.hide();
}

// Show login panel
function showLoginParameters() {
  // Positions panel
  loginPanel.position(width / 10, height / 3 + 50);
  // Makes it visible
  loginPanel.show();
}

async function authenticateUser() {
  // Stops another request from being sent if one is running already
  if (isLoading) {
    return;
  }

  // Gets the value of each field, trims the spaces from the beggining and end of the username
  const username = usernameInput.value().trim();
  const password = passwordInput.value();

  // Checks for empty fields
  if (!username || !password) {
    // Error message
    statusMessage = "Please Enter Your Username And Password";
    statusMessageColor = "#ff5555";
    // Upadtes visible message
    updateStatusMessage();
    return;
  }

  // Start loading
  isLoading = true;
  statusMessage = "Connecting...";
  statusMessageColor = "#ffffff";
  updateStatusMessage();

  loginButton.html("Please Wait...");
  // Disables button to prevent repeated clicks
  loginButton.attribute("disabled", "");

  // Send server request
  try {
    // Choses which server route to use
    const endpoint = isSignUp ? "/api/signup" : "/api/login";

    // fetch() sends a request fro mthe browser to the server
    const response = await fetch(SERVER_URL + endpoint, {
      // POST sends information to the server
      method: "POST",
      // Headers describe the type of information being sent
      headers: { "Content-Type": "application/json"},
      // Converts into JSON text so the server can read them
      body: JSON.stringify({
        username: username,
        password: password,
      })
    });

    // Reads the server's JSON response body and parses the text into a JS object
    const result = await response.json();

    // Check server response
    // Checks if the server says successful authentication
    if (result.success) {
      // Signup success
      if (isSignUp) {
        statusMessage = "Sign Up Successful";
        statusMessageColor = "#55ff88";
        updateStatusMessage();

        // Clear fields
        usernameInput.value("");
        passwordInput.value("");

        // Switches back to login mode
        isSignUp = false;

        // Restores button labels
        loginButton.html("Login");
        signUpButton.html("No Account? Sign Up");
      }
      // Login success
      else {
        statusMessage = "Login Successful";
        statusMessageColor = "#55ff88";
        updateStatusMessage();
        loginPanel.hide();

        currentUsernamme = username;

        // Success screen
        currentScreen = "success";

        // Wait 1.5 seconds, then stop login and start game
        setTimeout(() => {
          window.parent.postMessage("startGame", "*");
          noLoop();
        }, 1500);
      }
    }
    // If the server rejects the request
    else {
      // Display server error message
      statusMessage = result.message;
      statusMessageColor = "#ff5555";
      updateStatusMessage();
    }
  }
  // Connection errors
  catch (error) {
    // Prints the proper error in console
    console.error("Authentication Error:", error);

    // Error message on the login page
    statusMessage = "Unable To Connect To Server";
    statusMessageColor = "#ff5555";
    updateStatusMessage();
  }

  // Always runs after try/catch
  finally {
    // Finished loading
  
    // Allows another request
    isLoading = false;
    // Re-enables the login button
    loginButton.removeAttribute("disabled");
  
    // Restore correct button text if not logged in
    if (currentScreen !== "success") {
      loginButton.html(isSignUp ? "Sign Up" : "Login");
    }
  }
}

// Update the status message
function updateStatusMessage() {
  // Change content inside the paragraph with .html()
  statusElement.html(statusMessage);
  statusElement.style("color", statusMessageColor);
}

function displaySuccessScreen() {
  background(0);

  textFont(titleFont);
  textSize(60);
  textAlign(CENTER, CENTER);
  fill(255);

  text("Welcome " + currentUsernamme + "!", width / 2, height / 2);

  textAlign(LEFT, BASELINE);
}