"""Who the co-drivers are and how each of them is asked: the only place that names models, voices and directions."""
import random, re

import finnish, words
from accents import ACCENT, ARTHUR, BREATH, CALM, CAR, GRAVEL, MONTY, ROAR
from audition import E4, G, SCENE
from round4 import FABIAN, FENCE, GOSSIP, PATIENT, RAVI, SMALL, SPARROW, VALLEY

LISTEN = 'Kahden nuotin välissä täysi sekunti hiljaisuutta, nuotin sisällä ei taukoa. Hakasuluissa olevat sanat ovat ohjeita, niitä ei koskaan lausuta.'
PAUSES = ' A full second of silence between two calls, no gap inside a call. The words in square brackets are directions, never spoken.'

# said before every second call of Fabian's and thrown away: whoever has just gasped at his hair does not turn into an announcer
TEASE = [('a tragic gasp, wildly camp', 'Ooh! My HAIR!'), ('low, purring, slow', 'Ohhh, my!'), ('scandalised, sing-song', 'Ooh, you naughty thing!'), ('a huge gasp', "Ooh! I can't look!")]

# how: 'stretch' eight calls performed in one go, 'each' every call directed by itself, 'tags' ElevenLabs. slack: how much longer than the very first voice a call may be
VOICES = {
    'rory': dict(how='stretch', model=G, voice='Sadachbia', who='A lively man from Northern Ireland', slack=1.15),
    'hamish': dict(how='stretch', model=G, voice='Orus', who=ROAR, accent='highland', slack=1.15),
    'isla': dict(how='stretch', model=G, voice='Kore', who=BREATH, accent='edinburgh', slack=1.15),
    'monty': dict(how='stretch', model=G, voice='Charon', who=MONTY, accent='posh', slack=1.15),
    'gravel': dict(how='stretch', model=G, voice='Umbriel', who=GRAVEL, accent='grime', slack=1.15, tune=7),
    'gran': dict(how='stretch', model=G, voice='Vindemiatrix', who=SPARROW, accent='lancashire', scene=SMALL, slack=1.2, calm=True, aged=(1.5, 1.0, 1.03)),
    'arthur': dict(how='stretch', model=G, voice='Iapetus', who=ARTHUR, accent='dales', scene=CALM, slack=1.15, calm=True, tune=6, cup=('praise2', 'praise5', 'crash1', 'lastcorner')),
    'declan': dict(how='each', model=G, voice='Puck', who='A cheeky young Irishman', slack=1.15),
    'veikko': dict(how='stretch', model=G, voice='Algenib', who='Viisikymppinen, karheaääninen, kuiva mies', slack=1.35, finnish=True),
    'dai': dict(how='stretch', model=G, voice='Rasalgethi', who=VALLEY, accent='valleys', slack=1.15, size=0.94),
    'fabian': dict(how='stretch', model=G, voice='Sadaltager', who=FENCE, accent='clean', scene=GOSSIP, slack=1.15, low=('air1',),
                   remarks=dict(who=FABIAN, accent='stage', scene=CAR), tease=TEASE, sample=('fabian-sadaltager', {'air1': 'air1', 'crash1': 'crash'})),      # his remarks were right from the beginning; the calls get their tone from one
    'ravi': dict(how='stretch', model=G, voice='Schedar', who=RAVI, accent='india', scene=PATIENT, slack=1.15, tune=7),
    'penny': dict(how='tags', model=E4 + '-turbo', takes=2, voice='lily', who='British accent', slack=1.15),
    'nigel': dict(how='tags', model=E4 + '-turbo', takes=2, voice='callum', who='strong Scottish accent', slack=1.15),
}

# what else they say, where it is not words.LINES: never a word of blame, nothing longer than two seconds
LINES = {
    'rory': {'air1': "We're FLYING!", 'air2': 'Yeehaa!'}, 'declan': {'air1': 'I can see me house from here!', 'air2': 'Lovely view, that!'},
    'penny': {'praise6': 'Oh, nicely done.', 'air1': 'Wings OUT!', 'air2': 'Now THAT was a jump!'}, 'nigel': {'praise6': 'Very nicely done.', 'air1': 'We are an AEROPLANE!', 'air2': 'Hold on to SOMETHING!'},
    'hamish': {'air1': "We're AWAY!", 'air2': 'Ha HAAA!', 'goodluck': "Good luck. Let's have some fun!", 'splitup': "We're up at the split! Ya beauty!", 'splitdown': 'Wee bit down. Plenty of road left.', 'newrecord': 'New stage record! Ya beauty!', 'praise3': "That's magic! Keep it going.", 'praise4': 'Och, that was lovely.',
               'crash1': "Aye, you're all right. Keep going.", 'crash3': 'Dinnae worry. Easy back on.'},
    'isla': {'air1': "We're up! We're UP!", 'air2': 'Och, that was HIGH!', 'goodluck': 'Good luck! This is going to be brilliant!', 'splitup': "We're up at the split! Get in!", 'splitdown': 'Wee bit down at the split. Plenty of road left.', 'newrecord': 'New stage record! Oh, you wee star!', 'praise3': 'Aye, just like that! Keep it going.', 'praise4': 'Och, lovely through there.', 'crash2': 'No harm done, pal. Take your time.'},
    'monty': {'air1': 'I say, we appear to be flying.', 'air2': 'How very bracing!', 'goodluck': 'Good luck, old thing. Enjoy it.', 'splitup': "We're up at the split. Splendid!", 'splitdown': 'A touch behind. Plenty of road left.', 'newrecord': 'New stage record! Oh, jolly well done!', 'offroad': 'Back to the road, gently does it.', 'wrongway': 'Wrong way, I fear. Do turn round.', 'reset': 'Right then, off we go again.',
              'lastcorner': 'Last corner. Bring her home!', 'welcome_glen': 'Welcome to Glen Corrie. Damp, but charming.', 'welcome_jarvi': 'Welcome to Järvilinna. Hold on to your hat.', 'welcome_fjell': 'Welcome to Norrfjäll. Do wrap up warm.', 'welcome_col': 'Welcome to Col des Aigles. What a view!', 'welcome_terra': 'Welcome to Terra Rossa. Rather dusty.',
              'praise1': 'Oh, very tidy.', 'praise2': 'Lovely line, that.', 'praise3': 'Splendid! Keep it going.', 'praise4': 'Beautifully done.', 'praise5': 'I say, good rhythm!', 'praise6': 'Marvellous. Simply marvellous.', 'crash1': 'Quite all right. Carry on.', 'crash3': 'I say, rather a bump! Onwards!', 'crash5': "We're fine. The car's fine. On we go.", 'crash6': 'Well, that spilled the tea. On we go.'},
    'gravel': {'welcome_noel': "Welcome to Santa's Wood! Merry Christmas, yeah?", 'air1': 'Airtime! Big UP!', 'air2': "Man's got WINGS!", 'goodluck': 'Good luck, yeah? Enjoy it.', 'splitup': "We're up at the split! Big up!", 'splitdown': 'Bit down at the split. We got time.', 'newrecord': 'New stage record! Reload!', 'wrongway': 'Wrong way. Pull up, turn round.', 'reset': 'Safe. Ready to go again.', 'welcome_glen': 'Welcome to Glen Corrie. Bare gravel out here.', 'welcome_jarvi': 'Welcome to Järvilinna. Bare jumps out here.',
               'welcome_fjell': 'Welcome to Norrfjäll. That is cold, you know.', 'welcome_col': 'Welcome to Col des Aigles. Look at that view!', 'welcome_terra': 'Welcome to Terra Rossa. Dusty, you know.', 'praise1': 'That was clean.', 'praise2': 'Sick line, that.', 'praise3': 'Yes! Keep it going.', 'praise4': 'That was cold!', 'praise5': "Now you're on the beat.", 'praise6': 'Big up. Nicely done.',
               'crash1': "You're safe. Keep going.", 'crash3': "Pull up, pull up! We're safe. Reload!", 'crash5': "We're good. Car's good. On we go.", 'crash6': 'Well, what a drop! On we go.'},
    'gran': {'air1': 'Ooh, my handbag!', 'air2': 'Oh! My teeth!', 'go': 'Go, go, go, dear!', 'goodluck': 'Good luck, dear. Enjoy it.', 'splitup': "We're ahead, dear! Ooh, lovely!", 'splitdown': 'A little behind. Plenty of road left, dear.', 'newrecord': 'A new record! Ooh, you clever thing!', 'offroad': 'Back to the road, dear. Nice and easy.', 'wrongway': 'Wrong way, dear. Turn round.', 'reset': 'There we are. Off we go again.', 'lastcorner': 'Last corner, dear. Bring us home!',
             'welcome_glen': 'Welcome to Glen Corrie. Mind the sheep, dear.', 'welcome_jarvi': 'Welcome to Järvilinna. Hold on to your teeth!', 'welcome_fjell': 'Welcome to Norrfjäll. Got your scarf, dear?', 'welcome_col': 'Welcome to Col des Aigles. Ooh, what a view!', 'welcome_terra': "Welcome to Terra Rossa. And I've just dusted!",
             'praise1': 'Ooh, lovely.', 'praise2': 'Ooh! Faster, dear!', 'praise3': "That's it, dear. Keep going.", 'praise4': 'In my day we did this in reverse.', 'praise5': 'Hold on to your teeth, dear!', 'praise6': 'Beautifully done, dear.', 'crash1': 'Whoopsie! On we go, dear.', 'crash2': 'No harm done, dear.', 'crash3': 'Whoopsie! I dropped a stitch.', 'crash4': 'Steady, dear. Follow the road.', 'crash5': "We're all right. Still got my handbag!", 'crash6': 'Ooh, that woke me up! On we go.'},
    'arthur': {'welcome_noel': "Welcome to Santa's Wood. Mind the reindeer.", 'welcome_savanna': 'Welcome to Tembo Plains. Too hot for tea? Never.', 'welcome_coast': 'Welcome to Carrick Head. Mind the sheep. And me tea.', 'welcome_lava': 'Welcome to Eldvik. Handy for boiling a kettle.', 'welcome_outback': 'Welcome to Thirsty Downs. Thirsty is right.', 'welcome_island': 'Once round the island. Home for tea.', 'air1': 'Mind the tea!', 'air2': "By 'eck.", 'go': 'Go on, then. Go!', 'goodluck': "Good luck. Don't spill me tea.", 'splitup': "We're up at the split. Not bad, that.", 'newrecord': "New stage record. Well. That'll do.", 'offroad': 'Back to the road. No rush.', 'reset': 'Right. Where were we?', 'lastcorner': 'Last corner. Then kettle on.', 'welcome_glen': 'Welcome to Glen Corrie. Bit damp. Lovely.', 'welcome_jarvi': 'Welcome to Järvilinna. Mind me tea.', 'welcome_fjell': 'Welcome to Norrfjäll. Bit fresh, this.',
               'welcome_col': 'Welcome to Col des Aigles. Fair view, that.', 'praise1': 'Not bad, that.', 'praise2': "That'll do.", 'praise3': 'Aye. Keep it going.', 'praise4': 'Tidy, that.', 'praise5': "I've seen worse.", 'crash1': "Well. That's me tea gone.", 'crash3': 'Nowt broken. Easy back on.', 'crash5': "We're all right. Cup's all right. On we go.", 'crash6': 'Well. That woke me up. On we go.'},
}

LINES |= {
    'dai': {'go': 'Go, go, GO!', 'goodluck': 'Come on, mun! This is OUR road!', 'splitup': "We're up at the split! GLORIOUS!", 'splitdown': 'Bit down at the split. Plenty of road left, boyo.', 'newrecord': 'New stage record! MAGNIFICENT!', 'offroad': 'Back to the road, boyo. Nice and easy.', 'reset': "Right then! Off we go again!", 'lastcorner': 'Last corner! Bring her home, boyo!',
            'welcome_glen': 'Welcome to Glen Corrie! Damp! Just like home!', 'welcome_jarvi': 'Welcome to Järvilinna! We shall FLY!', 'welcome_fjell': 'Welcome to Norrfjäll! There is snow, look!', 'welcome_col': 'Welcome to Col des Aigles! Oh, the VIEW!', 'welcome_terra': 'Welcome to Terra Rossa! Dusty, mind!',
            'praise1': 'Tidy!', 'praise2': 'Oh, lush, that was!', 'praise3': 'GLORIOUS! Keep it going!', 'praise4': 'There is lovely!', 'praise5': 'You drive like a poet, boyo!', 'praise6': 'Magnificent! Simply magnificent!', 'crash1': "No harm, boyo! On we go!", 'crash2': "Well, there's lovely. We've parked in a tree.", 'crash3': 'Never mind the paint, boyo! Onwards!', 'crash4': 'Steady now. Follow the road.', 'crash5': "We're all right! The car's all right! On we go!", 'crash6': 'Ha! That woke the dragon! On we go!',
            'air1': "We're FLYING, boyo!", 'air2': 'Like a DRAGON!'},
    'fabian': {'go': 'Go, go, go, darling!', 'goodluck': 'Curtain up, sweetie! Enjoy it!', 'splitup': "We're AHEAD, darling! Ooh!", 'splitdown': 'A teensy bit behind, darling. Plenty of road left.', 'newrecord': 'New stage record! Jazz hands, everybody!', 'offroad': 'Back to the road, sweetie. Nice and easy.', 'wrongway': 'Wrong way, darling! Turn round!', 'reset': 'And again, darling! From the top!', 'lastcorner': 'Last corner, darling! Big finish!',
               'welcome_glen': 'Welcome to Glen Corrie! Damp! My poor hair!', 'welcome_jarvi': 'Welcome to Järvilinna! All those JUMPS!', 'welcome_fjell': 'Welcome to Norrfjäll! It sparkles, darling!', 'welcome_col': 'Welcome to Col des Aigles! What a stage set!', 'welcome_terra': 'Welcome to Terra Rossa! The dust, darling!',
               'praise1': 'Fabulous, darling!', 'praise2': 'Ooh, gorgeous line!', 'praise3': 'Divine! Keep it going!', 'praise4': 'They will throw roses!', 'praise5': 'What rhythm, sweetie!', 'praise6': 'Bravo! Bravo! Encore!', 'crash1': 'Ooh! My HAIR!', 'crash2': 'No harm done, sweetie. Take your time.', 'crash3': 'Drama! I adore it! Onwards!', 'crash4': 'Steady, darling. Follow the road.', 'crash5': "We're fine! The car's fine! On we go!", 'crash6': 'Well! That was not in the script!',
               'air1': 'Ohhh, my!', 'air2': 'Wheeee! Again, again!'},
    'ravi': {'go': 'Go, please! Go!', 'goodluck': 'Good luck. Please listen to my calls.', 'splitup': "We're ahead at the split. You listened!", 'splitdown': 'A little behind. There is plenty of road left.', 'newrecord': 'New stage record! We are alive!', 'offroad': 'The road is over there. Nice and easy.', 'wrongway': 'Wrong way. Please turn round.', 'reset': 'We begin again. I am ready.', 'lastcorner': 'Last corner. Please. Bring us home.',
             'welcome_glen': 'Welcome to Glen Corrie. The road is wet. Please.', 'welcome_jarvi': 'Welcome to Järvilinna. Cars do not fly.', 'welcome_fjell': 'Welcome to Norrfjäll. Snow is slippery.', 'welcome_col': 'Welcome to Col des Aigles. Do not look down.', 'welcome_terra': 'Welcome to Terra Rossa. I have a clean shirt on.',
             'praise1': 'Thank you. That was correct.', 'praise2': 'You listened! You listened to me!', 'praise3': 'Very good. Exactly like that.', 'praise4': 'Perfect. I am so happy.', 'praise5': 'Good rhythm. Please continue.', 'praise6': 'Beautiful. I may cry.', 'crash1': 'Please! Please listen to my calls!', 'crash2': 'The car is crying. I am crying.', 'crash3': 'It is all right. We are alive.', 'crash4': 'Steady, please. Follow the road.', 'crash5': 'We are all right. The car is mostly all right.', 'crash6': 'That was a tree. I am quite sure.',
             'air1': 'The road is down THERE!', 'air2': 'Please. Cars do not fly.'},
}

# the welcomes to the places that came later; who has none here says the one of words.LOCAL or words.AWAY
def greet(who, said): LINES[who].update({(k := f'welcome_{place}'): words.LINES[k].split('.')[0] + ('! ' if who in ('dai', 'fabian') else '. ') + text for place, text in said.items()})


for who, said in {
    'arthur': {'sakura': 'They know their tea here.'},
    'gravel': {'savanna': 'Big cats out here, you know.', 'coast': 'Sea breeze, yeah? Easy.', 'lava': 'This one is hot, you know!', 'sakura': 'Petals on the bonnet, yeah?', 'outback': 'Kangaroos, yeah? Man can bounce!', 'island': 'One big lap, yeah? Run it!'},
    'declan': {'noel': 'Happy Christmas to you!', 'savanna': 'That is one big cow!', 'coast': 'Will you look at that sea!', 'lava': 'Who left the oven on?', 'sakura': "It's pink! It's all pink!", 'outback': 'That is one big rabbit!', 'island': 'Will we go round twice?'},
    'hamish': {'noel': 'Merry Christmas to you all!', 'savanna': 'Watch out for the elephants!', 'coast': 'Smell that sea!', 'lava': 'Dinnae touch the lava!', 'sakura': "Och, it's bonny here!", 'outback': 'Dinnae pet the crocodiles!', 'island': 'Round we go! Hold on!'},
    'isla': {'noel': 'Oh, look at the lights!', 'savanna': 'Look, a giraffe!', 'coast': "It's blowing a gale!", 'lava': 'The ground is on FIRE!', 'sakura': "Oh, it's so pretty!", 'outback': 'Look, a kangaroo!', 'island': 'All the way round!'},
    'monty': {'noel': 'Merry Christmas, old thing!', 'savanna': 'I say, a giraffe!', 'coast': 'Bracing, what?', 'lava': 'Rather warm underfoot.', 'sakura': 'Perfectly lovely blossom!', 'outback': 'Do mind the crocodiles.', 'island': 'Once round, then luncheon.'},
    'gran': {'noel': "I've brought mince pies!", 'savanna': "Don't feed the lions, dear.", 'coast': 'Ooh, lovely sea air!', 'lava': "Ooh, that'll warm my feet!", 'sakura': 'Ooh, what pretty blossom!', 'outback': 'Ooh, look at them bounce!', 'island': 'Ooh, a trip to the seaside!'},
    'dai': {'noel': 'Merry Christmas, boyo!', 'savanna': 'Elephants, look! GLORIOUS!', 'coast': 'Sheep! Lovely sheep!', 'lava': 'Here be DRAGONS!', 'sakura': 'Blossom! There is lovely!', 'outback': 'Kangaroos! LOOK at them go!', 'island': 'Round we go, boyo!'},
    'fabian': {'noel': 'Fairy lights! Heaven!', 'savanna': 'Zebra print! Divine!', 'coast': 'Sheep! In wool, darling!', 'lava': 'Hot, hot, hot, darling!', 'sakura': 'Pink, darling! PINK!', 'outback': 'Kangaroos! With HANDBAGS!', 'island': 'Wind in my hair, darling!'},
    'ravi': {'noel': 'Merry Christmas. Please brake.', 'savanna': 'That is an elephant. Please.', 'coast': 'The sea is not a road.', 'lava': 'That is lava. Please, no.', 'sakura': 'Please do not hit a tree.', 'outback': 'That log has teeth. Please.', 'island': 'The walls are very hard.'},
    'penny': {'noel': "Let's beat the sleigh!", 'savanna': 'Faster than a cheetah!', 'coast': 'Full speed along the sea!', 'lava': 'This place is on FIRE!', 'sakura': 'Lovely trees. Now, faster!', 'outback': 'Race you, kangaroos!', 'island': 'At last, a proper long one!'},
    'nigel': {'noel': 'Merry Christmas! At EASE!', 'savanna': 'Elephants, stand ASIDE!', 'coast': 'Sheep, stand CLEAR!', 'lava': 'Nobody touches the LAVA!', 'sakura': 'Chin up! Eyes on the ROAD!', 'outback': 'Kangaroos, stop BOUNCING!', 'island': 'One lap! No DAWDLING!'},
}.items(): greet(who, said)

# and to the circuits and the Dust Run
for who, said in {
    'arthur': {'soggy': 'Wellies on, then.', 'moose': 'Moose looks unimpressed. Same here.', 'croc': 'Bridge looks sound enough.', 'turnip': "Now that's a turnip.", 'globe': "Workshop's open. Mind the elves.", 'kettle': 'Nearly as hot as me tea.', 'chateau': 'Bit grand for us.',
               'pass': "Bit nippy. I've a flask.", 'ferry': 'Never spilled a drop.', 'gorge': 'Big old rocks, them.', 'dunes': 'Sand in me sandwiches.', 'salt': 'Nowt here. Lovely.', 'storm': 'Bit of a breeze.', 'medina': 'Mind the corners.'},
    'gravel': {'soggy': 'Mud on the beat, yeah?', 'moose': 'Moose in the front row!', 'croc': 'That log is smiling, you know!', 'turnip': 'Big up the turnip!', 'globe': 'Snow on the decks, yeah?', 'kettle': 'Hole full of fire, you know!', 'chateau': 'Proper posh, this.',
               'pass': 'Up we go, yeah? Easy.', 'ferry': 'Night shift. Lights on!', 'gorge': 'Red rock, big echo!', 'dunes': 'Sand in the speakers, yeah?', 'salt': 'All flat. All gas!', 'storm': "Can't see. Just listen, yeah?", 'medina': 'Tight streets. Tight rhymes!'},
    'declan': {'soggy': "I've me good shoes on!", 'moose': 'The moose is waving at us!', 'croc': 'That croc is only yawning. I hope!', 'turnip': "I'll have chips with that!", 'globe': "Straight through Santa's shed!", 'kettle': 'Who wants toast?', 'chateau': 'I left me crown at home!',
               'pass': 'I can see me house from here!', 'ferry': "I'm wide awake! Are you?", 'gorge': "It's all gone red!", 'dunes': 'Did you bring a bucket?', 'salt': "Well, there's nothing here at all!", 'storm': 'Is somebody hoovering?', 'medina': 'Who built this out of mud?'},
    'hamish': {'soggy': 'Get stuck in to that mud!', 'moose': 'Say hello to the moose!', 'croc': 'Keep off that log!', 'turnip': 'Och, what a neep!', 'globe': 'Round the big tree we go!', 'kettle': 'Mind that fire!', 'chateau': 'A wee castle for us!',
               'pass': 'Up and over we go!', 'ferry': 'Off the boat and away!', 'gorge': 'Listen to that echo!', 'dunes': "That's a big beach!", 'salt': 'Nothing in the way! Go!', 'storm': 'Just a wee breeze!', 'medina': "Breathe in! It's narrow!"},
    'isla': {'soggy': 'Look at all the ducks!', 'moose': 'A moose! A real moose!', 'croc': 'Is that log yawning?', 'turnip': "It's a GIANT turnip!", 'globe': "It's like a snow globe!", 'kettle': "There's fire in the middle!", 'chateau': "It's all sparkly!",
             'pass': "We're so high up!", 'ferry': 'Look at the stars!', 'gorge': 'The rocks are so red!', 'dunes': 'Sand! Sand everywhere!', 'salt': 'It goes on for EVER!', 'storm': 'Here comes the dust!', 'medina': 'The walls are so close!'},
    'monty': {'soggy': "One's shoes are ruined.", 'moose': 'Good morning, moose!', 'croc': 'I say, that log has teeth.', 'turnip': 'What a splendid vegetable!', 'globe': 'Frightfully pretty.', 'kettle': 'Somebody put the tea on.', 'chateau': 'Ah. Just like home.',
              'pass': 'Rather a steep driveway.', 'ferry': 'Past my bedtime, I fear.', 'gorge': 'How terribly red!', 'dunes': 'One ought to have brought a deckchair.', 'salt': 'Plenty of room to park.', 'storm': 'There goes my hat!', 'medina': 'Do mind the walls, old thing.'},
    'gran': {'soggy': 'Mind the ducks, dear!', 'moose': 'Ooh, hello, moose!', 'croc': "That's a big handbag, dear!", 'turnip': "I'd need a bigger pot!", 'globe': 'Ooh, just like my mantelpiece!', 'kettle': 'Ooh, put the tea on!', 'chateau': 'Ooh, ever so posh, dear!',
             'pass': "I've brought a blanket, dear.", 'ferry': 'Way past my bedtime! Lovely!', 'gorge': 'Ooh, what lovely rocks!', 'dunes': 'Sand in my slippers, dear!', 'salt': 'Ooh, I can see for miles!', 'storm': 'Hold on to your hat, dear!', 'medina': 'Just like my old street!'},
    'dai': {'soggy': 'MUD! Glorious mud!', 'moose': "There's a handsome moose!", 'croc': 'That log has TEETH, boyo!', 'turnip': 'What a VEGETABLE!', 'globe': 'Snow! Like a Christmas choir!', 'kettle': "FIRE! Like a dragon's kettle!", 'chateau': 'A castle fit for KINGS!',
            'pass': 'Mountains! Like home, boyo!', 'ferry': 'Sing to the STARS, boyo!', 'gorge': 'Hear the echo! GLORIOUS!', 'dunes': 'Sand! Miles of it, look!', 'salt': 'NOTHING! And plenty of it!', 'storm': 'The wind is SINGING, boyo!', 'medina': 'Golden walls! There is lovely!'},
    'fabian': {'soggy': 'Not in THESE shoes, darling!', 'moose': 'Those antlers! Fabulous!', 'croc': 'A handbag with TEETH!', 'turnip': 'Who is she? HUGE!', 'globe': 'Sparkle, sparkle, darling!', 'kettle': "Ooh, it's STEAMY!", 'chateau': 'Finally, my kind of house!',
               'pass': 'The sunset! The drama!', 'ferry': 'A cruise, darling! Heaven!', 'gorge': 'Red is SO my colour!', 'dunes': 'My very own beach, darling!', 'salt': 'An empty stage! ALL mine!', 'storm': 'My hair! My poor HAIR!', 'medina': "Gold! Everywhere! I'm home!"},
    'ravi': {'soggy': 'Please do not splash.', 'moose': 'The moose is watching. Please.', 'croc': 'That is not a log. Please.', 'turnip': 'Please do not hit the turnip.', 'globe': 'That is a house. Please brake.', 'kettle': 'That is a hole. With fire.', 'chateau': 'Please do not touch anything.',
             'pass': 'Please do not look down.', 'ferry': 'It is dark. Please listen.', 'gorge': 'The rocks are very hard.', 'dunes': 'Sand is also slippery. Please.', 'salt': 'Nothing to hit. Thank you.', 'storm': 'I cannot see. Please slow down.', 'medina': 'The streets are narrow. Please.'},
    'penny': {'soggy': 'Mud? Flat out!', 'moose': 'Beat the moose!', 'croc': 'Faster than a crocodile!', 'turnip': 'Winner gets the turnip!', 'globe': 'First one round the tree!', 'kettle': 'Too hot to go slowly!', 'chateau': 'Race you to the gate!',
              'pass': 'First to the top wins!', 'ferry': "No sleeping! Let's race!", 'gorge': 'Bounce it off the rocks!', 'dunes': 'Flat out over the sand!', 'salt': 'Nothing here but SPEED!', 'storm': 'Race the wind!', 'medina': 'Narrow? We still go FAST!'},
    'nigel': {'soggy': 'Ducks, fall IN!', 'moose': 'Moose, stand to ATTENTION!', 'croc': 'No yawning on PARADE!', 'turnip': 'That turnip is out of LINE!', 'globe': 'Snowflakes, in STEP!', 'kettle': 'Nobody falls in the FIRE!', 'chateau': 'Boots CLEAN, everybody!',
              'pass': 'Up that hill! At the DOUBLE!', 'ferry': 'Lights ON! Eyes OPEN!', 'gorge': 'No echoes on PARADE!', 'dunes': 'Sand, lie DOWN!', 'salt': 'Nobody here? SPLENDID!', 'storm': 'Wind, stop that at ONCE!', 'medina': 'Single file! Mind the WALLS!'},
}.items(): greet(who, said)

# what they say when somebody looks for a co-driver: who it is, and one call
HELLO = {
    'rory': ('roaring with joy, grinning, then the call pressed out harder and higher', 'Rory here! Hold on tight! Left four, TIGHTENS!'),
    'declan': ('cheeky, laughing, then the call fired off', "Hello there! It's Declan! This'll be grand! Right six, over CREST!"),
    'veikko': ('kuiva, karhea, hyvällä tuulella, sitten nuotti kovaa ja nopeasti', 'Veikko tässä. Ei hätää! Oikee KUUS, nypyn yli!'),
    'gran': ('wicked delight, quick, thin wobbly old voice, a little giggle at the end', "Hello, dear! It's Gran. Left four, TIGHTENS! Ooh!"),
    'arthur': ('dry, deadpan, brisk, the faintest approval at the end', 'Now then. Arthur here. Left four, tightens. Not bad.'),
    'gravel': ('hyped, on the beat, riding the call like a bar', 'MC Gravel on the mic! Right six, over CREST! Reload!'),
    'monty': ('delighted, then he forgets himself and yells the call with joy', "Monty here. How thrilling! Left three, DON'T CUT!"),
    'hamish': ('roaring with joy, grinning, then the call pressed out harder and higher', 'Hamish here! Aye, hold on tight! Right four, TIGHTENS!'),
    'isla': ('breathless, thrilled, then the call barked', "Isla here! Are you ready? Left three, DON'T CUT!"),
    'dai': ('booming with joy, rolling every r', "Dai the Notes! Ready, boyo? Right six, over CREST! GLORIOUS!"),
    'fabian': ('a delighted swoop, ta-da', 'Fabian, darling! Belts on! Left four, TIGHTENS! Ooh!'),
    'ravi': ('polite, then pleading', 'Hello. I am Ravi. Left three. Please. Left THREE!'),
    'penny': ('[shouting] [excited]', 'Penny here! Belts tight? Left three, DON\'T CUT!'),
    'nigel': ('[shouting] [excited]', 'Nigel here! Off we go, then! Right four, TIGHTENS!'),
}

# ------------------------------------------------------------------------------------------------ what a call feels like
MOOD = {
    'caution': ['alarmed, climbing in pitch and loudness all the way, this one really matters', 'a sudden warning, sharp and loud, the voice cracks'],
    'hairpin': ['urgent, loud, climbing towards the word "hairpin"', 'braced, straining, louder with every word'],
    'dontcut': ['barked, sharp, an order', 'fired off, then "don\'t cut" snapped like a dog\'s bark'],
    'tightens': ['"tightens" squeezes up higher and harder', 'leaning on the bend, then tighter and higher'],
    'jump': ['a whoop, the number rattled off', 'thrilled, up in the air'],
    'crest': ['thrown out with glee, grinning, fast', 'gleeful, lifting over the top'],
    'easy': ['thrown out with glee, grinning, fast', 'quick, flying, tossed away', 'joyful, rattled off in one breath', 'relieved, quick, breathless'],
    'tight': ['punchy, hard on the brakes', 'urgent, pressed out against the belts', 'loud, low start, rising attack'],
    'middle': ['fired off, jolted by a bump', 'driving forward, eager', 'breathless, quick, bright', 'clipped, forceful, falling'],
    'word': ['one word from a call, firm and falling, loud'],
}
# those who feel it in another way
OWN = {
    'monty': {'caution': ['alarmed but frightfully clear, rising'], 'hairpin': ['braced, frightfully clear, rising'], 'dontcut': ['a sharp command'], 'tightens': ['crisp, then "tightens" climbs with a thrill'], 'jump': ['forgets himself and yells with joy'], 'crest': ['forgets himself and yells with joy', 'delighted, brisk, as if somebody had brought cake'],
              'easy': ['delighted, brisk, as if somebody had brought cake', 'thrilled, breathless, off we go'], 'tight': ['brisk, firm, loud'], 'middle': ['crisp, quick, enjoying it enormously', 'brisk, thrilled'], 'word': ['one word from a call, crisp, loud, falling'], 'line': ['kind, charming, thrilled']},
    'gravel': {'caution': ['rapid, rising, the crowd is about to go off'], 'hairpin': ['hyped, rising, every word a drum'], 'dontcut': ['three punches: each word a snare'], 'tightens': ['rides the bar, "tightens" lands hard'], 'jump': ['hyped, up in the air'], 'crest': ['skippy, on the beat, grinning'],
               'easy': ['skippy, on the beat, grinning', 'smooth, landing the bar'], 'tight': ['punchy, right on the beat'], 'middle': ['quick, bouncing, on the beat', 'riding the beat, driving forward'], 'word': ['one word from a call, loud, on the beat'], 'line': ['hyped, friendly, grinning']},
    'gran': {'caution': ['as loud as she can, voice cracking, rising'], 'hairpin': ['as loud as she can, rising, thrilled'], 'dontcut': ['a scolding grandmother, sharp'], 'tightens': ['quick, then sharp and higher'], 'jump': ['a gleeful little shriek'], 'crest': ['wicked delight, quick'],
             'easy': ['wicked delight, quick', 'giggling, out of breath, quick'], 'tight': ['firm little old lady, sharp, quick'], 'middle': ['quick, eager, out of breath', 'bright, quivering, quick'], 'word': ['one word from a call, thin and loud, quick'], 'line': ['warm, wicked delight, thin wobbly old voice']},
    'arthur': {'caution': ['firm, clear, a shade louder, still not impressed'], 'hairpin': ['firm, clear, a shade louder'], 'dontcut': ['flat and firm, as to a dog'], 'tightens': ['level, "tightens" a shade firmer'], 'jump': ['deadpan, as if reading out the weather'], 'crest': ['dry, brisk, the faintest approval'],
               'easy': ['dry, brisk, the faintest approval', 'brisk, matter of fact'], 'tight': ['firm, crisp, dry'], 'middle': ['brisk, matter of fact', 'dry, crisp, early'], 'word': ['one word from a call, firm and falling'], 'line': ['dry humour, kind, unimpressed']},
    'dai': {'caution': ['fiery, rising and rising'], 'hairpin': ['fiery, thundering, rising'], 'dontcut': ['thundered, short'], 'tightens': ['swelling from the chest, "tightens" climbs'], 'jump': ['a roar of joy'], 'crest': ['deep, singing it, big rise and fall'], 'easy': ['deep, singing it, big rise and fall', 'joyful, rolling, sing-song'], 'tight': ['deep, braced, hard'],
            'middle': ['big, eager, sing-song', 'driving forward, sing-song'], 'word': ['one word from a call, deep, sung, falling'], 'line': ['a deep belly laugh, warm', 'fiery, warm, swelling']},
    'fabian': {'caution': ['huge gasp, delighted horror, clear'], 'hairpin': ['squealing, delighted horror, clear'], 'dontcut': ['scandalised, sing-song'], 'tightens': ['purring, then a shocked squeal'], 'jump': ['a delighted squeal'], 'crest': ['camp, swooping, a giggle in it'], 'easy': ['camp, swooping, a giggle in it', 'juicy news, sing-song'], 'tight': ['shocked, confiding, crisp'],
               'middle': ['sing-song, relishing it', 'bursting with it, chatty'], 'word': ['one word, chatty, crisp, falling'], 'line': ['radiant, showbiz, loving'], 'air1': ['low, slow, drawn out, utterly delighted, a purr and not a shout']},
    'ravi': {'caution': ['voice climbing, nearly breaking'], 'hairpin': ['alarmed, exact, rising'], 'dontcut': ['courteous, strained'], 'tightens': ['precise, concerned'], 'jump': ['horrified, exact'], 'crest': ['polite, hopeful'], 'easy': ['polite, hopeful', 'crisp, professional'], 'tight': ['urgent, exact'],
             'middle': ['crisp, professional', 'precise, a little desperate'], 'word': ['one word from a call, crisp, falling'], 'line': ['pleading, dignified, kind']},
}
TAGS = {'caution': '[panicked] [shouting]', 'hairpin': '[shouting] [urgent]', 'dontcut': '[shouting] [angry]', 'tightens': '[shouting] [strained]', 'jump': '[shouting] [excited]', 'crest': '[shouting] [excited]',
        'easy': '[shouting] [excited]', 'tight': '[shouting] [urgent]', 'middle': '[out of breath] [shouting]', 'word': '[shouting]', 'line': '[shouting] [friendly]'}
KOKO = {
    'caution': ['hätä äänessä, kova ja lyhyt, nousee koko ajan, nyt on tosi kyseessä'], 'hairpin': ['kova, jännittynyt, nousee loppua kohti'], 'dontcut': ['haukahdus, käsky'], 'tightens': ['"kiristyy" ylempää ja kovempaa'],
    'jump': ['innostunut huudahdus, luku nopeasti'], 'crest': ['nopea, kuivan tyytyväinen, heitetty'], 'easy': ['nopea, kuivan tyytyväinen, heitetty', 'helpottunut, hengästynyt, nopea'], 'tight': ['iskevä, jarrut pohjassa', 'painokas, matalalta ylös'],
    'middle': ['terävä, keskittynyt, nopea', 'hengästynyt, eteenpäin ajava'], 'word': ['yksi sana nuotista, kova ja laskeva'],
}
LINE = {'go': 'roaring with joy', 'goodluck': 'warm, grinning', 'splitup': 'delighted', 'splitdown': 'cheering up, full of hope', 'newrecord': 'over the moon', 'offroad': 'kind and calm, still loud', 'wrongway': 'friendly but clear', 'reset': 'brisk, ready',
        'lastcorner': 'excited, nearly there', 'welcome': 'cheerful, looking forward to it', 'praise': 'pleased, a grin in the voice', 'crash': 'dry humour, quite unshaken, kind', 'air': 'up in the air, weightless, thrilled'}
LINJA = {'go': 'riemukas karjaisu', 'goodluck': 'lämmin, hymyillen', 'splitup': 'ilahtunut', 'splitdown': 'kannustava', 'newrecord': 'riemuissaan', 'offroad': 'ystävällinen ja rauhallinen, silti kova', 'wrongway': 'ystävällinen mutta selvä', 'reset': 'reipas',
         'lastcorner': 'innostunut, melkein perillä', 'welcome': 'iloinen', 'praise': 'tyytyväinen, hymy äänessä', 'crash': 'kuiva huumori, ei hätkähdä, ystävällinen', 'air1': 'auto on ilmassa, riemukas huuto', 'air2': 'hyvin kuiva, tyytyväinen, hiljaisempi'}


def kind(key):
    if key in words.LINES: return 'line'
    if key in words.SINGLES: return 'word'
    c = key.split('+')
    if 'caution' in c: return 'caution'
    if 'hairpin' in key: return 'hairpin'
    if 'dontcut' in c: return 'dontcut'
    if 'tightens' in c: return 'tightens'
    if 'jump' in key: return 'jump'
    if 'crest' in key: return 'crest'
    n = [int(q[-1]) for q in c if q[:-1] in ('left', 'right')]; return 'easy' if n and min(n) >= 5 else 'tight' if n and min(n) <= 2 else 'middle'


LOUD = {'caution': 2.0, 'hairpin': 1.5, 'dontcut': 1.0, 'tightens': 1.0, 'jump': 0.5, 'tight': 0.5}      # dB more than an easy call


class Voice:
    """one co-driver: what he says for a key, and how he is asked for it"""
    def __init__(self, name): self.name = name; self.__dict__.update({'finnish': False, 'accent': None, 'scene': CAR, 'calm': False, 'tune': 9, 'cup': (), 'aged': None, 'size': 1.0, 'low': (), 'remarks': {}, 'tease': (), 'sample': None, 'takes': 3, 'extra': '', 'lines': LINES.get(name, {})} | VOICES[name])

    def scenery(self, line=False):
        if self.finnish: return finnish.SCENE.format(who=self.who)
        q = {'who': self.who, 'accent': self.accent, 'scene': self.scene} | (self.remarks if line else {}); return f"{ACCENT[q['accent']]} {q['who']}. This is {q['scene'].strip()}" + self.extra if self.accent else SCENE.format(who=self.who) + self.extra

    def phrase(self, key):
        if self.finnish: return finnish.LINES[key] if key in words.LINES else finnish.phrase(key)
        return self.lines.get(key) or words.phrase(key)

    def plain(self, text): return finnish.plain(text) if self.finnish else words_plain(text)

    def meaning(self, text):
        """the same, but "open" for "opens" and "tighten" for "tightens" do: nobody drives another line for it. Finnish: what Finns run together by themselves"""
        if self.finnish: return finnish.loosely(text)
        t = re.sub('o+h+', 'oh', words_plain(text)).replace('mun', 'man')      # "Ohhh", "Ooh"; and "mun" is how Dai says man
        for a, b in (('turnaround', 'turnround'), ('tightens', 'tighten'), ('titans', 'tighten'), ('titan', 'tighten'), ('opens', 'open')): t = t.replace(a, b)
        return t

    def guess(self, key):
        if key[0] == '~': return 0.3 + 0.24 * words.syllables(key[1:])      # a remark that is only said for the tone
        return 0.18 + 0.17 * finnish.syllables(self.phrase(key)) if self.finnish else 0.18 + 0.185 * words.syllables(self.phrase(key))
    def syllables(self, key): return finnish.syllables(self.phrase(key)) if self.finnish else words.syllables(self.phrase(key))
    def pauses(self): return (0.13, 0.26) if self.finnish else (0.09, 0.0)

    def score(self, key, clear=False):
        """the call as a performer gets it: what matters in capitals, a mark after every part"""
        if key in words.LINES: return self.phrase(key)
        table = finnish.SINGLES if self.finnish else words.SINGLES; clips = key.split('+'); out = ''
        big = {'caution', 'tightens', 'dontcut', 'jump', 'bigjump', 'overcrest'}
        for i, c in enumerate(clips):
            w = table[c]; before = clips[i - 1] if i else ''; w = w.upper() if c in big and not (self.finnish and c == 'overcrest') else w
            if c == 'overcrest' and not self.finnish: w = 'over CREST'
            if c.startswith('hairpin'): side, bend = (w.split()[1], w.split()[0]) if not self.finnish else w.split(); w = f'{side} {bend.upper()}' if self.finnish else f'{bend} {side.upper()}'
            if c == 'long' and clips[i + 1:i + 2] == ['tightens'] and not self.finnish: w = 'long' if self.calm else 'LOOONG' if len(clips) < 5 and not clear and self.how != 'each' else 'LONG'
            mark = '! ' if before == 'caution' or c in words.DISTANCES and i else ', ' if 'dontcut' in (c, before) or before in words.DISTANCES or (c in words.HEADS and before != 'into') or c == 'caution' else ' '
            w = w[0].upper() + w[1:] if mark == '! ' or not i else w; out += (mark if i else '') + w
        return out + '!'

    def mood(self, key, rng):
        k = kind(key); own = OWN.get(self.name, {})
        if key in own: return rng.choice(own[key])
        if key not in words.NUMBERS and k in own: return rng.choice(own[k])
        if k == 'line': table = LINJA if self.finnish else LINE; return table.get(key) or table[key.rstrip('0123456789').split('_')[0]] if key not in words.NUMBERS else ('tiukka, kova' if self.finnish else 'tense, loud')
        return rng.choice((KOKO if self.finnish else MOOD)[k])

    def requests(self, need, rng, clear=False):
        """need: {key: how many takes} -> [(keys, arguments of speak)]; a key that begins with ~ is not to be kept. clear: for what was not understood before"""
        out = []; groups = {'word': [], 'line': [], 'call': []}
        for k, n in need.items(): groups[kind(k) if kind(k) in groups else 'call'] += [k] * n
        for g, keys in groups.items():
            scene = self.scenery(g == 'line')
            rng.shuffle(keys); size = 1 if self.how == 'each' and g == 'call' else {'call': 6 if self.tease else 8, 'word': 10, 'line': 6}[g]
            while keys:
                batch, rest = [], []
                for k in keys: (batch if len(batch) < size and k not in batch else rest).append(k)
                keys = rest; m = [(self.mood(k, rng), self.score(k, clear)) for k in batch]
                if g == 'call' and self.tease:
                    said = rng.sample(self.tease, len(self.tease)); both = [q for i, q in enumerate(zip(batch, m)) for q in ([('~' + said[i // 2 % len(said)][1], said[i // 2 % len(said)])] if i % 2 == 0 else []) + [q]]; batch, m = [k for k, _ in both], [q for _, q in both]
                if self.how == 'tags': out.append((batch, dict(text=f'[{self.who}] ' + '\n\n[pause]\n\n'.join(f'{TAGS[kind(k)]}{" [enunciating clearly]" if clear else ""} {t}' for k, (_, t) in zip(batch, m))))); continue
                if self.finnish: extra = finnish.LOUDER + ' ' + LISTEN + (' Nämä ovat lyhyitä huomautuksia nuottien välissä: sama kova ääni, ystävällinen ja kuiva.' if g == 'line' else '')
                elif g == 'line': extra = ' These lines are short remarks between the calls: the same loud voice, ' + ('the same person' if self.accent else 'dry') + ' and kind, never angry.' + PAUSES
                elif len(batch) == 1: extra = f' This one call: {m[0][0]}.'
                else: extra = PAUSES
                if clear: extra += ' Jokainen sana kuuluu selvästi ja kokonaan, varsinkin numerot.' if self.finnish else ' Every word stays crisp and whole, above all the numbers: a child must understand it at once.'
                push = 'HUUTAA TÄYSILLÄ, ' if self.finnish else ''
                text = m[0][1] if len(batch) == 1 and g == 'call' else '\n\n'.join(f'[{push}{d}] {t}' for d, t in m); out.append((batch, dict(text=text, instructions=scene + extra)))
        return out

    def alone(self, how, text):
        """arguments of speak for one line that stands by itself"""
        if self.how == 'tags': return dict(text=f'[{self.who}] {how} {text}')
        scene = self.scenery(); return dict(text=text, instructions=scene + (f' Tämä yksi repliikki: {how}.' if self.finnish else f' This one line: {how}.'))


def words_plain(text):
    from ears import plain
    return plain(text)
