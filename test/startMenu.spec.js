describe("Starting after character selection", function() {
  let savedPlayer;
  let savedScene;
  let savedCharacter;
  let savedShopOpen;

  beforeEach(function() {
    savedPlayer = player;
    savedScene = scene_num;
    savedCharacter = selectedCharacter;
    savedShopOpen = shopOpen;
    player = {
      setOutfit: jasmine.createSpy("setOutfit"),
      setPosition: jasmine.createSpy("setPosition"),
      swingTimer: 1
    };
    selectedCharacter = 0;
    scene_num = CHARACTER_SELECT_SCENE;
  });

  afterEach(function() {
    player = savedPlayer;
    scene_num = savedScene;
    selectedCharacter = savedCharacter;
    shopOpen = savedShopOpen;
  });

  it("starts the safe town directly", function() {
    startGame();

    expect(player.setOutfit).toHaveBeenCalledWith(
      ELEMENTS[selectedCharacter].hatImg,
      ELEMENTS[selectedCharacter].robeImg
    );
    expect(player.setPosition).toHaveBeenCalledWith(500, 300);
    expect(player.swingTimer).toBe(0);
    expect(scene_num).toBe(SAFE_TOWN_SCENE);
  });
});

describe("Main menu Play button", function() {
  function buttonCorner() {
    return mainMenuPlayButtonBounds();
  }

  let savedStartPic;

  beforeEach(function() {
    scene_num = 0;
    savedStartPic = window.start_pic;   // normally loaded in setup()
    window.start_pic = null;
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

    mousePressed();

    expect(scene_num).toBe(CHARACTER_SELECT_SCENE);
  });

  it("stays on the menu when the click is outside the button", function() {
    mouseX = 0;
    mouseY = 0;
    mouseIsPressed = true;

    mousePressed();

    expect(scene_num).toBe(0);
  });

  it("stays on the menu when hovering without clicking, and draws the Play label", function() {
    const b = buttonCorner();
    mouseX = b.x + 100;
    mouseY = b.y + 26;
    mouseIsPressed = false;

    loadMainMenu();

    expect(scene_num).toBe(0);
    expect(window.textAlign).toHaveBeenCalledWith(CENTER, CENTER);
    expect(window.text).toHaveBeenCalledWith("Play", b.x + 100, b.y + 26);
  });

  it("does not activate Play from a held click after returning to the menu", function() {
    const b = buttonCorner();
    mouseX = b.x + 100;
    mouseY = b.y + 26;
    mouseIsPressed = true;

    loadMainMenu();

    expect(scene_num).toBe(0);
  });
});