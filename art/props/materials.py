"""Atlas tile IDs, shared by all of the prop geometry."""
PLAIN, ZINC, WOOD, BARK, END, STRAW, STONE, PLASTER = range(8)
CLOTH, DENIM, KNIT, SKIN, HAIR, RUBBER, PAINT, GLASS = range(8,16)
SLATE, TILE, SNOW, ALLOY, FLAG, TAPE, GRILLE, LAMP = range(16,24)
START, FINISH, SPLIT, LEFT, RIGHT, SIGN, SERVICE, NUMBER = range(24,32)
JACKET, BIB, CHECK, CANVAS, RED_LAMP, REFLECTOR, WOOD_RED, CONCRETE = range(32,40)
PANE = 40 # a window of a house: glass by day, a warm room behind curtains when it is dark; painted by the shader, not in the atlas
STRAW_END = 56 # last row of the atlas: the wound face of a round bale
STONE_FACE = 57 # one weathered stone without joints: for walls whose stones are modelled one by one
CAR_PAINT = 58 # everyday cars: PAINT in a colour the game picks for each car
HEADLAMP, TAILLAMP, CAR_SIDE, CAR_FRONT, HUBCAP = range(59,64) # lamps; what one sees through side windows and screens; wheel trim
