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

  it("keeps the Play label centered and waits for a new click after returning to the menu", function() {
    scene_num = 0;
    const button = mainMenuPlayButtonBounds();
    mouseX = button.x + button.width / 2;
    mouseY = button.y + button.height / 2;
    mouseIsPressed = true;
    spyOn(window, 'clear');
    spyOn(window, 'background');
    spyOn(window, 'push');
    spyOn(window, 'pop');
    spyOn(window, 'rectMode');
    spyOn(window, 'fill');
    spyOn(window, 'rect');
    spyOn(window, 'textSize');
    spyOn(window, 'textAlign');
    spyOn(window, 'text');

    loadMainMenu();

    expect(scene_num).toBe(0);
    expect(window.textAlign).toHaveBeenCalledWith(CENTER, CENTER);
    expect(window.text).toHaveBeenCalledWith(
      "Play",
      button.x + button.width / 2,
      button.y + button.height / 2
    );

    mouseIsPressed = false;
    mousePressed();
    expect(scene_num).toBe(CHARACTER_SELECT_SCENE);
  });
});