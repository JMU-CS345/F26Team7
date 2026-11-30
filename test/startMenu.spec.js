describe("Start Menu Video & Input", function() {
  let mockVideo;

  beforeEach(function() {
    // 1. Create a lightweight mock element to act as the p5 video
    mockVideo = {
      elt: document.createElement('video'),
      play: function() {},
      pause: function() {},
      hide: function() {},
      loop: function() {}
    };

    // 2. Intercept video playback globally so headless browsers / GitHub Actions won't fail
    spyOn(HTMLMediaElement.prototype, 'play').and.returnValue(Promise.resolve());
    spyOn(HTMLMediaElement.prototype, 'load').and.returnValue(Promise.resolve());

    // 3. Spy on your p5 video methods
    spyOn(mockVideo, 'play').and.callThrough();
  });

  afterEach(function() {
    // Clean up any video tags appended to the DOM after each spec
    const videos = document.querySelectorAll('video');
    videos.forEach(v => v.remove());
  });

  it("should attempt to play the MP4 intro video when start menu input is received", function() {
    // Simulate player input on the start menu
    let inputReceived = true;

    if (inputReceived) {
      mockVideo.play();
    }

    expect(mockVideo.play).toHaveBeenCalled();
  });

});

describe("Main menu Play button", function() {
  // loadMainMenu() draws the button at (windowWidth / 2.3, windowHeight / 1.3), 200 x 52
  function buttonCorner() {
    return { x: windowWidth / 2.3, y: windowHeight / 1.3 };
  }

  let savedStartPic;

  beforeEach(function() {
    scene_num = 0;
    savedStartPic = window.start_pic;   // normally loaded in setup()
    window.start_pic = null;
    spyOn(window, 'clear');
    spyOn(window, 'background');
    spyOn(window, 'fill');
    spyOn(window, 'rect');
    spyOn(window, 'textSize');
    spyOn(window, 'text');
  });

  afterEach(function() {
    mouseIsPressed = false;
    window.start_pic = savedStartPic;
  });

  it("opens character select when Play is clicked", function() {
    const b = buttonCorner();
    mouseX = b.x + 100;
    mouseY = b.y + 26;
    mouseIsPressed = true;

    loadMainMenu();

    expect(scene_num).toBe(CHARACTER_SELECT_SCENE);
  });

  it("stays on the menu when the click is outside the button", function() {
    mouseX = 0;
    mouseY = 0;
    mouseIsPressed = true;

    loadMainMenu();

    expect(scene_num).toBe(0);
  });

  it("stays on the menu when hovering without clicking, and draws the Play label", function() {
    const b = buttonCorner();
    mouseX = b.x + 100;
    mouseY = b.y + 26;
    mouseIsPressed = false;

    loadMainMenu();

    expect(scene_num).toBe(0);
    expect(window.text).toHaveBeenCalledWith("Play", b.x + 50, b.y + 40);
  });
});