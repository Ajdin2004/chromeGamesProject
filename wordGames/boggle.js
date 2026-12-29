/* ============================================================
   BOGGLE — 4x4 word hunt with pointer drag, keyboard path trace,
   1m/3m/5m timer presets, Rotate Board, Hint, and Score Breakdown.
   Preserves Scrabble words.txt fetch + adds boggle_best_score.
   ============================================================ */
'use strict';

function playSfx(type, opts) {
    if (window.CG && typeof window.CG.sfx === 'function') {
        window.CG.sfx(type, opts);
    }
}

function isMotionEnabled() {
    return !window.CG || typeof window.CG.getTheme !== 'function' || window.CG.getTheme().motion === 'on';
}

// ---- Fallback Offline Dictionary (expanded while Scrabble words.txt loads) ----
const FALLBACK_WORDS = [
    'act', 'age', 'ago', 'aid', 'aim', 'air', 'ale', 'all', 'and', 'ant', 'any', 'ape', 'apt', 'arc', 'are', 'ark', 'arm', 'art', 'ash', 'ask', 'ate', 'awe', 'axe',
    'bad', 'bag', 'ban', 'bar', 'bat', 'bay', 'bed', 'bee', 'beg', 'bet', 'bid', 'big', 'bin', 'bit', 'boa', 'bob', 'bog', 'bow', 'box', 'boy', 'bud', 'bug', 'bun', 'bus', 'but', 'buy', 'bye',
    'cab', 'cad', 'cam', 'can', 'cap', 'car', 'cat', 'cob', 'cod', 'cog', 'con', 'cop', 'cot', 'cow', 'cox', 'coy', 'cry', 'cub', 'cud', 'cue', 'cup', 'cur', 'cut',
    'dab', 'dad', 'dam', 'dan', 'day', 'den', 'dew', 'did', 'die', 'dig', 'dim', 'din', 'dip', 'doe', 'dog', 'don', 'dot', 'dry', 'dub', 'dud', 'due', 'dug', 'dun', 'duo', 'dye',
    'ear', 'eat', 'ebb', 'eel', 'egg', 'ego', 'elf', 'elk', 'elm', 'end', 'era', 'ere', 'err', 'eve', 'eye',
    'fab', 'fad', 'fan', 'far', 'fat', 'fax', 'fed', 'fee', 'fen', 'few', 'fig', 'fin', 'fir', 'fit', 'fix', 'fly', 'foe', 'fog', 'for', 'fox', 'fry', 'fun', 'fur',
    'gab', 'gad', 'gag', 'gal', 'gap', 'gas', 'gay', 'gel', 'gem', 'get', 'gig', 'gin', 'gnu', 'gob', 'god', 'got', 'gum', 'gun', 'gut', 'guy', 'gym',
    'had', 'hag', 'ham', 'has', 'hat', 'hay', 'hem', 'hen', 'her', 'hew', 'hex', 'hey', 'hid', 'him', 'hip', 'his', 'hit', 'hob', 'hod', 'hog', 'hop', 'hot', 'how', 'hub', 'hue', 'hug', 'hum', 'hut',
    'ice', 'icy', 'ill', 'imp', 'ink', 'inn', 'ion', 'ire', 'irk', 'its', 'ivy',
    'jab', 'jag', 'jam', 'jar', 'jaw', 'jay', 'jet', 'jig', 'job', 'jog', 'jot', 'joy', 'jug', 'jut',
    'keg', 'ken', 'key', 'kid', 'kin', 'kit',
    'lab', 'lac', 'lad', 'lag', 'lam', 'lap', 'law', 'lax', 'lay', 'lea', 'led', 'lee', 'leg', 'let', 'lid', 'lie', 'lip', 'lit', 'lob', 'log', 'loo', 'lop', 'lot', 'low', 'lug', 'lye',
    'mad', 'mag', 'man', 'map', 'mar', 'mat', 'maw', 'max', 'may', 'men', 'met', 'mew', 'mid', 'mix', 'mob', 'mod', 'mom', 'mop', 'mow', 'mud', 'mug', 'mum',
    'nab', 'nag', 'nap', 'nay', 'net', 'new', 'nib', 'nil', 'nip', 'nit', 'nod', 'nor', 'not', 'now', 'nub', 'nun', 'nut',
    'oaf', 'oak', 'oar', 'oat', 'odd', 'ode', 'off', 'oft', 'ohm', 'oil', 'old', 'one', 'opt', 'orb', 'ore', 'our', 'out', 'ova', 'owe', 'owl', 'own',
    'pad', 'pal', 'pan', 'pap', 'par', 'pat', 'paw', 'pay', 'pea', 'peg', 'pen', 'pep', 'per', 'pet', 'pew', 'pie', 'pig', 'pin', 'pit', 'ply', 'pod', 'poi', 'pol', 'pop', 'pot', 'pow', 'pro', 'pry', 'pub', 'pug', 'pun', 'pup', 'pus', 'put',
    'rad', 'rag', 'ram', 'ran', 'rap', 'rat', 'raw', 'ray', 'red', 'ref', 'rep', 'rib', 'rid', 'rig', 'rim', 'rip', 'rob', 'rod', 'roe', 'rot', 'row', 'rub', 'rug', 'rum', 'run', 'rut', 'rye',
    'sac', 'sad', 'sag', 'sal', 'sap', 'sat', 'saw', 'say', 'sea', 'sec', 'see', 'set', 'sew', 'she', 'shy', 'sin', 'sip', 'sir', 'sis', 'sit', 'six', 'ski', 'sky', 'sly', 'sob', 'sod', 'son', 'sop', 'sot', 'sow', 'soy', 'spa', 'spy', 'sty', 'sub', 'sue', 'sum', 'sun', 'sup',
    'tab', 'tad', 'tag', 'tan', 'tap', 'tar', 'tat', 'tax', 'tea', 'ted', 'tee', 'ten', 'the', 'thy', 'tic', 'tie', 'tin', 'tip', 'tit', 'toe', 'tog', 'tom', 'ton', 'too', 'top', 'tor', 'tot', 'tow', 'toy', 'try', 'tub', 'tug', 'tun', 'two',
    'urn', 'use', 'van', 'vat', 'vet', 'vex', 'via', 'vie', 'vow', 'wad', 'wag', 'wan', 'war', 'was', 'wax', 'way', 'web', 'wed', 'wee', 'wet', 'who', 'why', 'wig', 'win', 'wit', 'woe', 'wok', 'won', 'woo', 'wow',
    'yak', 'yam', 'yap', 'yaw', 'yea', 'yes', 'yet', 'yew', 'yin', 'yoke', 'you', 'yow', 'zap', 'zed', 'zee', 'zen', 'zig', 'zip', 'zoo',
    'able', 'ache', 'acid', 'aged', 'also', 'area', 'army', 'arts', 'atom', 'aunt', 'away', 'baby', 'back', 'bail', 'bake', 'bald', 'bale', 'ball', 'band', 'bane', 'bang', 'bank', 'bare', 'bark', 'barn', 'base', 'bash', 'bath', 'bead', 'beak', 'beam', 'bean', 'bear', 'beat', 'bell', 'belt', 'bend', 'bent', 'best', 'beta', 'bias', 'bike', 'bill', 'bind', 'bird', 'bite', 'blow', 'blue', 'blur', 'boar', 'boat', 'body', 'boil', 'bold', 'bolt', 'bomb', 'bond', 'bone', 'book', 'boom', 'boot', 'bore', 'born', 'boss', 'both', 'bowl', 'bulk', 'bull', 'bump', 'burn', 'bury', 'bush', 'busy',
    'cafe', 'cage', 'cake', 'calf', 'call', 'calm', 'came', 'camp', 'cane', 'cape', 'card', 'care', 'cart', 'case', 'cash', 'cast', 'cave', 'cell', 'chat', 'chef', 'chin', 'chip', 'chop', 'cite', 'city', 'clad', 'clam', 'clan', 'clap', 'clay', 'clip', 'club', 'clue', 'coal', 'coat', 'code', 'coil', 'coin', 'cold', 'cone', 'cook', 'cool', 'cope', 'copy', 'cord', 'core', 'corn', 'cost', 'cozy', 'crab', 'crew', 'crop', 'crow', 'cube', 'cult', 'curb', 'cure', 'curl', 'cute',
    'dale', 'dame', 'damp', 'dare', 'dark', 'dart', 'dash', 'data', 'date', 'dawn', 'days', 'dead', 'deaf', 'deal', 'dean', 'dear', 'debt', 'deck', 'deed', 'deep', 'deer', 'demo', 'dent', 'deny', 'desk', 'dial', 'dice', 'diet', 'dime', 'dine', 'dire', 'dirt', 'disc', 'dish', 'disk', 'dive', 'dock', 'does', 'doll', 'dome', 'done', 'door', 'dose', 'dove', 'down', 'drag', 'draw', 'drew', 'drip', 'drop', 'drug', 'drum', 'dual', 'duck', 'duct', 'duel', 'duke', 'dull', 'dumb', 'dump', 'dune', 'dusk', 'dust', 'duty',
    'each', 'earn', 'ease', 'east', 'easy', 'echo', 'edge', 'edit', 'else', 'emit', 'ends', 'envy', 'epic', 'even', 'ever', 'evil', 'exam', 'exit', 'expo', 'eyed', 'eyes',
    'face', 'fact', 'fade', 'fail', 'fair', 'fake', 'fall', 'fame', 'fang', 'fare', 'farm', 'fast', 'fate', 'fawn', 'fear', 'feat', 'feed', 'feel', 'feet', 'fell', 'felt', 'fern', 'fest', 'feud', 'file', 'fill', 'film', 'find', 'fine', 'fire', 'firm', 'fish', 'fist', 'five', 'flag', 'flame', 'flap', 'flat', 'flaw', 'fled', 'flee', 'flew', 'flex', 'flip', 'flow', 'foam', 'fold', 'folk', 'fond', 'font', 'food', 'fool', 'foot', 'ford', 'fore', 'fork', 'form', 'fort', 'foul', 'four', 'fowl', 'free', 'frog', 'from', 'fuel', 'full', 'fume', 'fund', 'fuse', 'fury',
    'gain', 'gale', 'game', 'gang', 'gape', 'gate', 'gave', 'gaze', 'gear', 'gene', 'gift', 'gild', 'gill', 'girl', 'give', 'glad', 'glee', 'glen', 'glow', 'glue', 'goal', 'goat', 'goes', 'gold', 'golf', 'gone', 'good', 'gore', 'gown', 'grab', 'grad', 'gram', 'gray', 'grew', 'grid', 'grim', 'grin', 'grip', 'grit', 'grow', 'gulf', 'guru', 'gust',
    'hack', 'hail', 'hair', 'hale', 'half', 'hall', 'halo', 'halt', 'hand', 'hang', 'hard', 'hare', 'harm', 'harp', 'hart', 'hash', 'hate', 'haul', 'have', 'hawk', 'haze', 'hazy', 'head', 'heal', 'heap', 'hear', 'heat', 'heed', 'heel', 'heir', 'held', 'hell', 'helm', 'help', 'herd', 'here', 'hero', 'hide', 'high', 'hike', 'hill', 'hilt', 'hind', 'hint', 'hire', 'hold', 'hole', 'holy', 'home', 'hone', 'hood', 'hoof', 'hook', 'hoop', 'hope', 'horn', 'hose', 'host', 'hour', 'howl', 'huge', 'hull', 'hump', 'hung', 'hunt', 'hurl', 'hurt', 'hush', 'husk', 'hymn',
    'icon', 'idea', 'idle', 'idol', 'inch', 'info', 'into', 'iron', 'isle', 'item',
    'jack', 'jade', 'jail', 'jane', 'jazz', 'jean', 'jeep', 'jest', 'join', 'joke', 'jolt', 'jump', 'june', 'junk', 'jury', 'just',
    'keen', 'keep', 'kelp', 'kept', 'kick', 'kill', 'kind', 'king', 'kiss', 'kite', 'knee', 'knew', 'knit', 'knob', 'knot', 'know',
    'lace', 'lack', 'lady', 'laid', 'lair', 'lake', 'lamb', 'lame', 'lamp', 'land', 'lane', 'lard', 'lark', 'lash', 'last', 'late', 'lava', 'lawn', 'lead', 'leaf', 'leak', 'lean', 'leap', 'left', 'lend', 'lens', 'less', 'lest', 'liar', 'lick', 'life', 'lift', 'like', 'lily', 'limb', 'lime', 'limp', 'line', 'link', 'lint', 'lion', 'list', 'live', 'load', 'loaf', 'loan', 'lock', 'loft', 'logo', 'lone', 'long', 'look', 'loom', 'loop', 'loot', 'lord', 'lore', 'lose', 'loss', 'lost', 'loud', 'love', 'luck', 'lump', 'lung', 'lure', 'lurk', 'lush', 'lust', 'lute',
    'mace', 'made', 'maid', 'mail', 'main', 'make', 'male', 'mall', 'malt', 'mane', 'many', 'mare', 'mark', 'mars', 'mash', 'mask', 'mass', 'mast', 'mate', 'math', 'maze', 'mead', 'meal', 'mean', 'meat', 'meek', 'meet', 'meld', 'melt', 'memo', 'mend', 'menu', 'mere', 'mesh', 'mess', 'mice', 'mild', 'mile', 'milk', 'mill', 'mime', 'mind', 'mine', 'mint', 'mire', 'miss', 'mist', 'mite', 'moan', 'moat', 'mock', 'mode', 'mold', 'mole', 'molt', 'monk', 'mood', 'moon', 'moor', 'more', 'morn', 'moss', 'most', 'moth', 'move', 'much', 'muck', 'mule', 'muse', 'mush', 'must', 'mute', 'myth',
    'nail', 'name', 'nape', 'navy', 'near', 'neat', 'neck', 'need', 'neon', 'nest', 'news', 'newt', 'next', 'nice', 'nick', 'nine', 'node', 'none', 'noon', 'norm', 'nose', 'note', 'noun', 'nude', 'null', 'numb',
    'oath', 'obey', 'odds', 'odor', 'okay', 'omen', 'omit', 'once', 'only', 'onto', 'open', 'oral', 'orca', 'oven', 'over', 'owed', 'oxen',
    'pace', 'pack', 'pact', 'page', 'paid', 'pail', 'pain', 'pair', 'pale', 'palm', 'pane', 'pang', 'pant', 'papa', 'park', 'part', 'pass', 'past', 'path', 'pave', 'pawn', 'peak', 'peal', 'pear', 'peas', 'peat', 'peck', 'peek', 'peel', 'peer', 'pelt', 'pend', 'perk', 'pest', 'pick', 'pier', 'pike', 'pile', 'pill', 'pine', 'pink', 'pint', 'pipe', 'pity', 'plan', 'play', 'plea', 'plod', 'plot', 'plow', 'ploy', 'plug', 'plum', 'plus', 'poem', 'poet', 'poke', 'pole', 'poll', 'pond', 'pony', 'pool', 'poor', 'pope', 'pore', 'pork', 'port', 'pose', 'post', 'pour', 'pray', 'prey', 'prod', 'prop', 'prow', 'pull', 'pulp', 'pump', 'punk', 'pure', 'push', 'putt',
    'quad', 'quay', 'quit', 'quiz',
    'race', 'rack', 'rage', 'raid', 'rail', 'rain', 'rake', 'ramp', 'rang', 'rank', 'rant', 'rare', 'rash', 'rate', 'rave', 'rays', 'read', 'real', 'ream', 'reap', 'rear', 'reed', 'reef', 'reel', 'rein', 'rely', 'rend', 'rent', 'rest', 'rice', 'rich', 'ride', 'rife', 'rift', 'rind', 'ring', 'rink', 'riot', 'ripe', 'rise', 'risk', 'rite', 'road', 'roam', 'roar', 'robe', 'rock', 'rode', 'role', 'roll', 'roof', 'rook', 'room', 'root', 'rope', 'rose', 'rosy', 'rote', 'rout', 'rove', 'ruby', 'rude', 'ruin', 'rule', 'rung', 'runt', 'ruse', 'rush', 'rust', 'ruth',
    'sack', 'safe', 'saga', 'sage', 'said', 'sail', 'sake', 'sale', 'salt', 'same', 'sand', 'sane', 'sang', 'sank', 'sash', 'save', 'scan', 'scar', 'seal', 'seam', 'sear', 'seat', 'sect', 'seed', 'seek', 'seem', 'seen', 'self', 'sell', 'send', 'sent', 'serf', 'sets', 'sewn', 'shad', 'sham', 'shed', 'shin', 'ship', 'shoe', 'shop', 'shot', 'show', 'shun', 'shut', 'sick', 'side', 'sift', 'sigh', 'sign', 'silk', 'sill', 'silt', 'sing', 'sink', 'sire', 'site', 'size', 'skid', 'skim', 'skin', 'skip', 'skit', 'slab', 'slag', 'slam', 'slap', 'slat', 'slay', 'sled', 'slew', 'slid', 'slim', 'slip', 'slit', 'slob', 'slog', 'slop', 'slot', 'slow', 'slug', 'slum', 'slur', 'smog', 'snap', 'snag', 'snare', 'snob', 'snow', 'snub', 'snug', 'soak', 'soap', 'soar', 'sock', 'soda', 'sofa', 'soft', 'soil', 'sold', 'sole', 'solo', 'some', 'song', 'soon', 'soot', 'sore', 'sort', 'soul', 'soup', 'sour', 'span', 'spar', 'spat', 'spec', 'sped', 'spin', 'spit', 'spot', 'spun', 'spur', 'stab', 'stag', 'star', 'stay', 'stem', 'step', 'stew', 'stir', 'stop', 'stow', 'stub', 'stud', 'stun', 'such', 'suck', 'suds', 'suit', 'sulk', 'sung', 'sunk', 'sure', 'surf', 'swan', 'swap', 'swat', 'sway', 'swim', 'sync',
    'tack', 'tact', 'tail', 'take', 'tale', 'talk', 'tall', 'tame', 'tang', 'tank', 'tape', 'taps', 'tare', 'tart', 'task', 'taxi', 'team', 'tear', 'tech', 'teem', 'teen', 'tell', 'tend', 'tent', 'term', 'test', 'text', 'than', 'that', 'thaw', 'them', 'then', 'they', 'thin', 'this', 'thou', 'thud', 'thug', 'thus', 'tick', 'tide', 'tidy', 'tied', 'tier', 'tile', 'till', 'tilt', 'time', 'tine', 'tint', 'tiny', 'tire', 'toad', 'toil', 'told', 'toll', 'tomb', 'tome', 'tone', 'tong', 'took', 'tool', 'toot', 'tops', 'tore', 'torn', 'tort', 'toss', 'tote', 'tour', 'tout', 'town', 'tram', 'trap', 'tray', 'tree', 'trek', 'trim', 'trio', 'trip', 'trod', 'trot', 'true', 'tube', 'tuck', 'tuft', 'tuna', 'tune', 'turf', 'turn', 'tusk', 'twig', 'twin', 'type',
    'ugly', 'undo', 'unit', 'upon', 'urge', 'used', 'user', 'vain', 'vale', 'vane', 'vary', 'vase', 'vast', 'veal', 'veer', 'veil', 'vein', 'vend', 'vent', 'verb', 'very', 'vest', 'veto', 'vial', 'vice', 'view', 'vile', 'vine', 'visa', 'void', 'volt', 'vote', 'wade', 'wage', 'wail', 'wait', 'wake', 'walk', 'wall', 'wand', 'wane', 'want', 'ward', 'warm', 'warn', 'warp', 'wart', 'wary', 'wash', 'wasp', 'wave', 'wavy', 'waxy', 'weak', 'weal', 'wear', 'weary', 'weed', 'week', 'weep', 'weld', 'well', 'welt', 'went', 'wept', 'were', 'west', 'what', 'when', 'whim', 'whip', 'whir', 'whom', 'wick', 'wide', 'wife', 'wild', 'will', 'wilt', 'wily', 'wimp', 'wind', 'wine', 'wing', 'wink', 'wipe', 'wire', 'wiry', 'wise', 'wish', 'wisp', 'with', 'woke', 'wolf', 'womb', 'wont', 'wood', 'woof', 'wool', 'word', 'wore', 'work', 'worm', 'worn', 'wrap', 'wren', 'writ', 'yank', 'yard', 'yarn', 'yawn', 'year', 'yell', 'yelp', 'yoke', 'yolk', 'your', 'zeal', 'zero', 'zest', 'zinc', 'zone', 'zoom',
    'about', 'above', 'actor', 'acute', 'admit', 'adopt', 'after', 'again', 'agent', 'agree', 'ahead', 'alarm', 'album', 'alert', 'alien', 'alike', 'alive', 'allow', 'alone', 'along', 'alter', 'amber', 'among', 'angel', 'anger', 'angle', 'angry', 'apart', 'apple', 'apply', 'arena', 'argue', 'arise', 'array', 'aside', 'asset', 'audio', 'avoid', 'awake', 'award', 'aware',
    'badge', 'baker', 'basic', 'basin', 'basis', 'beach', 'beard', 'beast', 'begin', 'being', 'below', 'bench', 'berry', 'birth', 'black', 'blade', 'blame', 'blank', 'blast', 'blaze', 'bleed', 'blend', 'bless', 'blind', 'blink', 'block', 'blood', 'bloom', 'blown', 'board', 'boast', 'bonus', 'boost', 'booth', 'bound', 'brain', 'brand', 'brass', 'brave', 'bread', 'break', 'breed', 'brick', 'bride', 'brief', 'bring', 'broad', 'broke', 'brook', 'brown', 'brush', 'build', 'built', 'bunch', 'burst', 'buyer',
    'cabin', 'cable', 'camel', 'candy', 'cargo', 'carry', 'carve', 'catch', 'cause', 'cease', 'chain', 'chair', 'chalk', 'charm', 'chart', 'chase', 'cheap', 'cheat', 'check', 'cheek', 'cheer', 'chest', 'chief', 'child', 'chill', 'china', 'choir', 'chord', 'chose', 'chunk', 'cider', 'cigar', 'claim', 'clamp', 'clash', 'clasp', 'class', 'clean', 'clear', 'clerk', 'click', 'cliff', 'climb', 'cling', 'cloak', 'clock', 'clone', 'close', 'cloth', 'cloud', 'clown', 'coach', 'coast', 'coral', 'couch', 'cough', 'could', 'count', 'court', 'cover', 'crack', 'craft', 'crane', 'crash', 'crate', 'crawl', 'crazy', 'cream', 'creek', 'creep', 'crest', 'crime', 'crisp', 'cross', 'crowd', 'crown', 'crude', 'cruel', 'crush', 'crust', 'curve', 'cycle',
    'daily', 'dance', 'dated', 'dealt', 'death', 'debut', 'decay', 'delay', 'delta', 'dense', 'depth', 'devil', 'diary', 'digit', 'diner', 'dirty', 'disco', 'ditch', 'diver', 'dodge', 'doing', 'donor', 'doubt', 'dough', 'dozen', 'draft', 'drain', 'drama', 'drank', 'drawn', 'dread', 'dream', 'dress', 'dried', 'drift', 'drill', 'drink', 'drive', 'drone', 'drove', 'drown', 'drunk', 'dryer', 'eager', 'eagle', 'early', 'earth', 'eight', 'elbow', 'elder', 'elect', 'elite', 'ember', 'empty', 'ended', 'enemy', 'enjoy', 'enter', 'entry', 'equal', 'equip', 'erase', 'error', 'erupt', 'essay', 'event', 'every', 'exact', 'exams', 'exist', 'extra',
    'fable', 'facet', 'faith', 'false', 'fancy', 'fatal', 'fault', 'favor', 'feast', 'fence', 'ferry', 'fever', 'fewer', 'fiber', 'field', 'fiery', 'fifth', 'fifty', 'fight', 'final', 'first', 'fixed', 'flame', 'flank', 'flare', 'flash', 'flask', 'fleet', 'flesh', 'flick', 'fling', 'flint', 'float', 'flock', 'flood', 'floor', 'flora', 'flour', 'fluid', 'flush', 'flute', 'focus', 'foggy', 'force', 'forge', 'forth', 'forty', 'forum', 'found', 'frame', 'frank', 'fraud', 'freak', 'fresh', 'fried', 'front', 'frost', 'fruit', 'fully', 'funny', 'furry',
    'gauge', 'genre', 'ghost', 'giant', 'given', 'glare', 'glass', 'gleam', 'glide', 'globe', 'gloom', 'glory', 'gloss', 'glove', 'going', 'grace', 'grade', 'grain', 'grand', 'grant', 'grape', 'graph', 'grasp', 'grass', 'grate', 'grave', 'gravy', 'graze', 'great', 'greed', 'green', 'greet', 'grief', 'grill', 'grind', 'groan', 'groom', 'gross', 'group', 'grove', 'growl', 'grown', 'guard', 'guess', 'guest', 'guide', 'guild', 'guilt', 'guise',
    'habit', 'handy', 'happy', 'harsh', 'haste', 'hasty', 'hatch', 'haunt', 'haven', 'heart', 'heavy', 'hedge', 'heist', 'hello', 'hence', 'herbs', 'hinge', 'hobby', 'honey', 'honor', 'horse', 'hotel', 'hound', 'house', 'hover', 'human', 'humid', 'humor', 'hurry', 'ideal', 'image', 'index', 'indie', 'inner', 'input', 'irony', 'issue', 'ivory',
    'jelly', 'jewel', 'joint', 'joker', 'jolly', 'judge', 'juice', 'juicy', 'jumbo', 'karma', 'kayak', 'kebab', 'kettle', 'kneel', 'knife', 'knock', 'known',
    'label', 'labor', 'lance', 'large', 'laser', 'latch', 'later', 'laugh', 'layer', 'learn', 'lease', 'least', 'leave', 'ledge', 'legal', 'lemon', 'level', 'lever', 'light', 'limit', 'linen', 'liner', 'links', 'liver', 'lobby', 'local', 'lodge', 'logic', 'loose', 'lorry', 'loser', 'lotus', 'lover', 'lower', 'loyal', 'lucky', 'lunar', 'lunch', 'lyric',
    'magic', 'major', 'maker', 'mango', 'manor', 'maple', 'march', 'marry', 'marsh', 'match', 'maybe', 'mayor', 'medal', 'media', 'melon', 'mercy', 'merge', 'merit', 'merry', 'metal', 'meter', 'metro', 'might', 'minor', 'minus', 'mirth', 'mixer', 'model', 'moist', 'money', 'month', 'moral', 'motor', 'motto', 'mound', 'mount', 'mourn', 'mouse', 'mouth', 'movie', 'muddy', 'music',
    'naive', 'nasty', 'naval', 'nerve', 'never', 'newly', 'night', 'noble', 'noise', 'noisy', 'north', 'notch', 'noted', 'novel', 'nurse', 'nylon',
    'oasis', 'occur', 'ocean', 'offer', 'often', 'olive', 'onion', 'onset', 'opera', 'optic', 'orbit', 'order', 'organ', 'other', 'ought', 'ounce', 'outer', 'owned', 'owner',
    'paint', 'panel', 'panic', 'paper', 'party', 'pasta', 'paste', 'patch', 'patio', 'pause', 'peace', 'peach', 'pearl', 'pedal', 'penny', 'perch', 'peril', 'petal', 'phase', 'phone', 'photo', 'piano', 'piece', 'pilot', 'pinch', 'pitch', 'pivot', 'pizza', 'place', 'plain', 'plane', 'plank', 'plant', 'plate', 'plaza', 'plead', 'pluck', 'plumb', 'plume', 'plump', 'plunge', 'point', 'poise', 'poker', 'polar', 'porch', 'pound', 'power', 'prank', 'press', 'price', 'pride', 'prime', 'print', 'prior', 'prism', 'prize', 'probe', 'prone', 'proof', 'prose', 'proud', 'prove', 'prowl', 'pulse', 'punch', 'pupil', 'purse',
    'quack', 'quake', 'qualm', 'quart', 'queen', 'query', 'quest', 'queue', 'quick', 'quiet', 'quill', 'quilt', 'quirk', 'quite', 'quota', 'quote',
    'radar', 'radio', 'raise', 'rally', 'ranch', 'range', 'rapid', 'ratio', 'razor', 'reach', 'react', 'ready', 'realm', 'rebel', 'refer', 'reign', 'relax', 'relay', 'relic', 'renal', 'renew', 'repay', 'reply', 'reset', 'resin', 'retro', 'rider', 'ridge', 'rifle', 'right', 'rigid', 'rinse', 'ripen', 'risen', 'risky', 'rival', 'river', 'roast', 'robin', 'robot', 'rocky', 'rogue', 'roman', 'roost', 'rough', 'round', 'route', 'rover', 'royal', 'rugby', 'ruler', 'rumor', 'rural',
    'saint', 'salad', 'salon', 'sandy', 'sauce', 'sauna', 'scale', 'scalp', 'scare', 'scarf', 'scary', 'scene', 'scent', 'scold', 'scoop', 'scope', 'score', 'scorn', 'scout', 'scowl', 'scrap', 'screw', 'scrub', 'seize', 'sense', 'serum', 'serve', 'seven', 'sever', 'shade', 'shaft', 'shake', 'shall', 'shame', 'shape', 'share', 'shark', 'sharp', 'shave', 'shawl', 'shear', 'sheen', 'sheep', 'sheer', 'sheet', 'shelf', 'shell', 'shift', 'shine', 'shiny', 'shirt', 'shock', 'shoot', 'shore', 'short', 'shout', 'shove', 'shown', 'shrub', 'shrug', 'siege', 'sight', 'silly', 'since', 'siren', 'sixth', 'sixty', 'sized', 'skate', 'skill', 'skirt', 'skull', 'slate', 'slave', 'sleek', 'sleep', 'sleet', 'slice', 'slide', 'slime', 'sling', 'slope', 'sloth', 'slump', 'smack', 'small', 'smart', 'smash', 'smear', 'smell', 'smile', 'smirk', 'smoke', 'snack', 'snail', 'snake', 'snare', 'snarl', 'sneak', 'sniff', 'snore', 'snort', 'snout', 'snowy', 'sober', 'solar', 'solid', 'solve', 'sonar', 'sonic', 'sorry', 'sound', 'south', 'space', 'spade', 'spare', 'spark', 'spawn', 'speak', 'spear', 'speck', 'speed', 'spell', 'spend', 'spent', 'spice', 'spicy', 'spike', 'spill', 'spine', 'spite', 'split', 'spoil', 'spoke', 'spoof', 'spook', 'spool', 'spoon', 'sport', 'spout', 'spray', 'spree', 'squad', 'squat', 'squid', 'stack', 'staff', 'stage', 'stain', 'stair', 'stake', 'stale', 'stalk', 'stall', 'stamp', 'stand', 'stare', 'stark', 'start', 'stash', 'state', 'steak', 'steal', 'steam', 'steel', 'steep', 'steer', 'stern', 'stick', 'stiff', 'still', 'sting', 'stink', 'stint', 'stock', 'stoic', 'stoke', 'stole', 'stomp', 'stone', 'stood', 'stool', 'stoop', 'store', 'stork', 'storm', 'story', 'stout', 'stove', 'strap', 'straw', 'stray', 'strip', 'strut', 'stuck', 'study', 'stuff', 'stump', 'stung', 'stunt', 'style', 'sugar', 'suite', 'sunny', 'super', 'surge', 'sushi', 'swamp', 'swarm', 'swear', 'sweat', 'sweep', 'sweet', 'swell', 'swept', 'swift', 'swing', 'swirl', 'sword', 'swore', 'sworn', 'syrup',
    'table', 'tacky', 'taken', 'tales', 'tally', 'talon', 'tango', 'taper', 'tardy', 'taste', 'tasty', 'taunt', 'teach', 'tease', 'teddy', 'teeth', 'tempo', 'tense', 'tenth', 'tepid', 'terms', 'thank', 'theft', 'their', 'theme', 'there', 'these', 'thick', 'thief', 'thigh', 'thing', 'think', 'third', 'thorn', 'those', 'three', 'threw', 'throw', 'thumb', 'thump', 'tiger', 'tight', 'tilde', 'timer', 'timid', 'tired', 'title', 'toast', 'today', 'token', 'tonal', 'topic', 'torch', 'total', 'totem', 'touch', 'tough', 'towel', 'tower', 'toxic', 'trace', 'track', 'tract', 'trade', 'trail', 'train', 'trait', 'tramp', 'trash', 'trawl', 'tread', 'treat', 'trend', 'trial', 'tribe', 'trick', 'tried', 'trier', 'tries', 'trite', 'troll', 'troop', 'trout', 'truce', 'truck', 'truly', 'trump', 'trunk', 'trust', 'truth', 'tulip', 'tumor', 'tuner', 'tunic', 'tutor', 'twang', 'tweak', 'tweed', 'tweet', 'twice', 'twigs', 'twine', 'twirl', 'twist',
    'udder', 'ulcer', 'ultra', 'umber', 'umbra', 'uncle', 'under', 'undid', 'undue', 'unfit', 'unify', 'union', 'unite', 'unity', 'until', 'upper', 'upset', 'urban', 'usage', 'usher', 'usual', 'utter',
    'vague', 'valet', 'valid', 'valor', 'value', 'valve', 'vapor', 'vault', 'vaunt', 'vegan', 'venom', 'venue', 'verge', 'verse', 'video', 'vigor', 'villa', 'vinyl', 'viola', 'viper', 'viral', 'virus', 'visit', 'visor', 'vista', 'vital', 'vivid', 'vocal', 'vodka', 'vogue', 'voice', 'voila', 'vomit', 'voter', 'vouch', 'vowel',
    'wacky', 'wafer', 'wager', 'wagon', 'waist', 'waive', 'waltz', 'waste', 'watch', 'water', 'waver', 'waxen', 'weary', 'weave', 'wedge', 'weigh', 'weird', 'whale', 'wharf', 'wheat', 'wheel', 'where', 'which', 'whiff', 'while', 'whine', 'whirl', 'whisk', 'white', 'whole', 'whose', 'widen', 'wider', 'widow', 'width', 'wield', 'wince', 'winch', 'windy', 'wiper', 'wired', 'witch', 'witty', 'woken', 'woman', 'women', 'woody', 'woozy', 'world', 'worry', 'worse', 'worst', 'worth', 'would', 'wound', 'woven', 'wrack', 'wrath', 'wreak', 'wreck', 'wrest', 'wring', 'wrist', 'write', 'wrong', 'wrote', 'wrung',
    'yacht', 'yearn', 'yeast', 'yield', 'young', 'youth', 'zebra', 'zesty', 'zones',
    'action', 'animal', 'answer', 'around', 'artist', 'aspect', 'attack', 'author', 'avenue', 'battle', 'beauty', 'become', 'before', 'behind', 'belief', 'belong', 'better', 'beyond', 'border', 'bottle', 'bottom', 'branch', 'breath', 'bridge', 'bright', 'broken', 'budget', 'butter', 'button', 'camera', 'cancer', 'candle', 'canvas', 'carbon', 'career', 'castle', 'center', 'chance', 'change', 'charge', 'choice', 'choose', 'church', 'circle', 'client', 'closed', 'coffee', 'colony', 'colour', 'common', 'corner', 'county', 'couple', 'course', 'covers', 'create', 'credit', 'crisis', 'custom', 'damage', 'danger', 'dealer', 'debate', 'decade', 'decide', 'defeat', 'defend', 'define', 'degree', 'demand', 'depend', 'desert', 'design', 'desire', 'detail', 'detect', 'device', 'differ', 'dinner', 'direct', 'doctor', 'dollar', 'domain', 'double', 'dragon', 'driven', 'driver', 'during', 'easily', 'eating', 'editor', 'effect', 'effort', 'either', 'eleven', 'emerge', 'empire', 'employ', 'enable', 'ending', 'energy', 'engage', 'engine', 'enough', 'ensure', 'entire', 'entity', 'equity', 'escape', 'estate', 'ethics', 'ethnic', 'evolve', 'exceed', 'except', 'excess', 'expand', 'expect', 'expert', 'export', 'extend', 'extent', 'fabric', 'facing', 'factor', 'failed', 'fairly', 'fallen', 'family', 'famous', 'father', 'fellow', 'female', 'figure', 'filing', 'finger', 'finish', 'fiscal', 'flight', 'flying', 'follow', 'forced', 'forest', 'forget', 'formal', 'format', 'former', 'foster', 'fought', 'fourth', 'friend', 'future', 'garden', 'gather', 'gender', 'gentle', 'german', 'global', 'golden', 'ground', 'growth', 'guilty', 'handed', 'handle', 'happen', 'hardly', 'headed', 'health', 'height', 'hidden', 'holder', 'honest', 'impact', 'import', 'income', 'indeed', 'injury', 'inside', 'intent', 'invest', 'island', 'itself', 'jersey', 'joseph', 'junior', 'killed', 'labour', 'latest', 'latter', 'launch', 'lawyer', 'leader', 'league', 'leaves', 'legacy', 'length', 'lesson', 'letter', 'lights', 'likely', 'linked', 'liquid', 'listen', 'little', 'living', 'losing', 'lucent', 'luxury', 'mainly', 'making', 'manage', 'manner', 'manual', 'margin', 'marine', 'marked', 'market', 'martin', 'master', 'matter', 'mature', 'medium', 'member', 'memory', 'mental', 'merely', 'merger', 'method', 'middle', 'miller', 'mining', 'minute', 'mirror', 'mobile', 'modern', 'modest', 'module', 'moment', 'morris', 'mostly', 'mother', 'motion', 'moving', 'murder', 'museum', 'mutual', 'myself', 'narrow', 'nation', 'native', 'nature', 'nearby', 'nearly', 'nights', 'nobody', 'normal', 'notice', 'notion', 'number', 'object', 'obtain', 'office', 'offset', 'online', 'option', 'orange', 'origin', 'output', 'oxford', 'packed', 'palace', 'parent', 'partly', 'patent', 'people', 'period', 'permit', 'person', 'phrase', 'picked', 'planet', 'player', 'please', 'plenty', 'pocket', 'police', 'policy', 'prefer', 'pretty', 'prince', 'prison', 'profit', 'proper', 'proven', 'public', 'pursue', 'raised', 'random', 'rarely', 'rather', 'rating', 'reader', 'really', 'reason', 'recall', 'recent', 'record', 'reduce', 'reform', 'regard', 'regime', 'region', 'relate', 'relief', 'remain', 'remote', 'remove', 'repair', 'repeat', 'replay', 'report', 'rescue', 'resort', 'result', 'retail', 'retain', 'return', 'reveal', 'review', 'reward', 'riding', 'rising', 'robust', 'ruling', 'safety', 'salary', 'sample', 'saving', 'saying', 'scheme', 'school', 'screen', 'search', 'season', 'second', 'secret', 'sector', 'secure', 'seeing', 'select', 'seller', 'senior', 'series', 'server', 'settle', 'severe', 'sexual', 'should', 'signal', 'signed', 'silent', 'silver', 'simple', 'simply', 'single', 'sister', 'slight', 'smooth', 'social', 'solely', 'sought', 'source', 'soviet', 'speech', 'spirit', 'spoken', 'spread', 'spring', 'square', 'stable', 'status', 'steady', 'stolen', 'strain', 'stream', 'street', 'stress', 'strict', 'strike', 'string', 'strong', 'struck', 'studio', 'submit', 'sudden', 'suffer', 'summer', 'summit', 'supply', 'surely', 'survey', 'switch', 'symbol', 'system', 'taking', 'talent', 'target', 'taught', 'tenant', 'tender', 'tennis', 'thanks', 'theory', 'thirty', 'though', 'threat', 'thrown', 'ticket', 'timber', 'timing', 'tissue', 'toward', 'travel', 'treaty', 'trying', 'twelve', 'twenty', 'unable', 'unique', 'united', 'unless', 'unlike', 'update', 'useful', 'valley', 'varied', 'vendor', 'versus', 'victim', 'vision', 'visual', 'volume', 'walker', 'wealth', 'weekly', 'weight', 'wholly', 'window', 'winner', 'winter', 'within', 'wonder', 'worker', 'wright', 'writer', 'yellow'
];

let WORDS = new Set(FALLBACK_WORDS);
let isDictionaryLoaded = true; // fallback ready immediately

async function loadDictionary() {
    try {
        const response = await fetch('https://cdn.jsdelivr.net/gh/raun/Scrabble/words.txt');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        const wordList = text
            .split(/\r?\n/)
            .map(w => w.trim().toLowerCase())
            .filter(w => w.length >= 3);
        WORDS = new Set(wordList);
        isDictionaryLoaded = true;
        flashToast('Full Scrabble dictionary loaded!');
    } catch (err) {
        isDictionaryLoaded = true;
        flashToast('Offline dictionary ready.');
    }
}

const LETTERS = 'EEEEEEEEEEEEAAAAAAAIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTLLLLSSSSUUMGPDHBFCMVWYKVJXZQ'.split('');
const BEST_SCORE_KEY = 'boggle_best_score';
const STATS_KEY = 'boggle_stats';

const PRESET_CONFIG = {
    '1m': { time: 60, minLen: 3, label: '1m' },
    '3m': { time: 180, minLen: 3, label: '3m' },
    '5m': { time: 300, minLen: 3, label: '5m' }
};

// ---- DOM References ----
const boardStage = document.getElementById('board-stage');
const boardEl = document.getElementById('board');
const pathLine = document.getElementById('path-line');
const currentEl = document.getElementById('current-word');
const comboBadgeEl = document.getElementById('combo-badge');
const foundEl = document.getElementById('found');
const foundCountEl = document.getElementById('found-count');
const timerEl = document.getElementById('timer');
const timerPill = document.getElementById('timer-pill');
const scoreEl = document.getElementById('score');
const bestLabelEl = document.getElementById('best-label');
const toastEl = document.getElementById('toast');
const diffBtns = document.querySelectorAll('.diff-btn');
const statsModal = document.getElementById('stats-modal');
const helpModal = document.getElementById('help-modal');

// ---- State ----
let currentPreset = '3m';
let grid = [];
let selected = [];
let isDragging = false;
let activePointerId = null;
let found = new Set();
let foundWordsMeta = []; // { word, basePts, bonusPts }
let score = 0;
let comboBonusTotal = 0;
let bestScore = 0;
try { bestScore = parseInt(localStorage.getItem(BEST_SCORE_KEY) || '0', 10) || 0; } catch (e) { /* ignore */ }
let timer = PRESET_CONFIG[currentPreset].time;
let timerId = null;
let lastWordAt = 0;
let comboCount = 0;
let roundEnded = false;
let activeHintWord = null;

// ---- Multiplayer State (declared before boot makeBoard/startTimer to avoid TDZ) ----
const mpBoggle = {
    mode: '1v1',
    localId: 'local',
    playerCount: 2,
    roster: [],
    byId: {},
    coopTarget: 100,
    resultShown: false,
    finishTimer: null
};

function readBoggleStats() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STATS_KEY) || 'null'); } catch (e) { /* ignore */ }
    if (!s || typeof s !== 'object') {
        s = { played: 0, bestScore: bestScore || 0, totalWords: 0, bestWord: '' };
    }
    s.bestScore = Math.max(s.bestScore || 0, bestScore || 0);
    return s;
}

function saveBoggleStats() {
    const s = readBoggleStats();
    s.played = (s.played || 0) + 1;
    s.bestScore = Math.max(s.bestScore || 0, score, bestScore);
    s.totalWords = (s.totalWords || 0) + found.size;
    for (const w of found) {
        if (w.length > (s.bestWord || '').length) s.bestWord = w;
    }
    bestScore = s.bestScore;
    try {
        localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
        localStorage.setItem(STATS_KEY, JSON.stringify(s));
    } catch (e) { /* ignore */ }
    bestLabelEl.textContent = `Best: ${bestScore}`;
}

function randLetter() {
    return LETTERS[Math.floor(Math.random() * LETTERS.length)];
}

function makeBoard(preserveTimer = false) {
    grid = [];
    boardEl.innerHTML = '';
    for (let i = 0; i < 16; i++) {
        const L = randLetter();
        grid.push(L);
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.index = String(i);
        cell.textContent = L;
        boardEl.appendChild(cell);
    }
    selected = [];
    activeHintWord = null;
    updateSelection();
    if (!preserveTimer) {
        bestLabelEl.textContent = `Best: ${bestScore}`;
    }
}

function renderGridCells() {
    const cells = boardEl.querySelectorAll('.cell');
    cells.forEach((cell, i) => {
        cell.textContent = grid[i];
        cell.classList.remove('active', 'invalid', 'hint-pulse');
    });
}

function rotateBoardClockwise() {
    if (roundEnded) return;
    const rotated = Array(16);
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const nr = c;
            const nc = 3 - r;
            rotated[nr * 4 + nc] = grid[r * 4 + c];
        }
    }
    grid = rotated;
    selected = [];
    activeHintWord = null;
    renderGridCells();
    updateSelection();
    if (isMotionEnabled()) {
        boardStage.classList.remove('rotating');
        void boardStage.offsetWidth;
        boardStage.classList.add('rotating');
    }
    playSfx('move');
    flashToast('Board rotated 90°!');
}

function startTimer() {
    clearInterval(timerId);
    roundEnded = false;
    timer = PRESET_CONFIG[currentPreset].time;
    timerEl.textContent = formatTime(timer);
    timerPill.classList.remove('timer-low');
    timerId = setInterval(() => {
        timer--;
        timerEl.textContent = formatTime(Math.max(0, timer));
        timerPill.classList.toggle('timer-low', timer > 0 && timer <= 15);
        if (timer <= 0) {
            clearInterval(timerId);
            endGame();
        }
    }, 1000);
}

function formatTime(s) {
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
}

function getNeighbors(idx) {
    const x = idx % 4;
    const y = Math.floor(idx / 4);
    const neighbors = [];
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < 4 && ny >= 0 && ny < 4) neighbors.push(ny * 4 + nx);
        }
    }
    return neighbors;
}

function updatePathSvg() {
    if (!pathLine) return;
    if (selected.length < 2) {
        pathLine.setAttribute('points', '');
        return;
    }
    const stageRect = boardStage.getBoundingClientRect();
    const pts = selected.map(idx => {
        const cell = boardEl.querySelector(`.cell[data-index="${idx}"]`);
        if (!cell) return null;
        const r = cell.getBoundingClientRect();
        return `${(r.left - stageRect.left + r.width / 2).toFixed(1)},${(r.top - stageRect.top + r.height / 2).toFixed(1)}`;
    }).filter(Boolean);
    pathLine.setAttribute('points', pts.join(' '));
}

function updateSelection() {
    boardEl.querySelectorAll('.cell').forEach(c => c.classList.remove('active'));
    selected.forEach(i => {
        const el = boardEl.querySelector(`.cell[data-index="${i}"]`);
        if (el) el.classList.add('active');
    });
    currentEl.textContent = selected.map(i => grid[i]).join('') || '---';
    updatePathSvg();
}

function cellFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const cell = el.closest('.cell');
    if (!cell || !boardEl.contains(cell)) return null;
    return Number(cell.dataset.index);
}

function extendDragTo(idx) {
    if (idx === null || idx === undefined || roundEnded || timer <= 0) return;
    const last = selected[selected.length - 1];
    if (idx === last) return;

    if (selected.includes(idx)) {
        if (selected.length >= 2 && selected[selected.length - 2] === idx) {
            selected.pop();
            playSfx('move');
            updateSelection();
        }
        return;
    }
    if (getNeighbors(last).includes(idx)) {
        selected.push(idx);
        playSfx('move');
        updateSelection();
    }
}

// ---- Pointer Events on Board (Mouse + Touch unified) ----
boardEl.addEventListener('pointerdown', e => {
    if (roundEnded || timer <= 0) return;
    const idx = cellFromPoint(e.clientX, e.clientY);
    if (idx === null) return;
    e.preventDefault();
    isDragging = true;
    activePointerId = e.pointerId;
    selected = [idx];
    playSfx('move');
    updateSelection();
});

window.addEventListener('pointermove', e => {
    if (!isDragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    const idx = cellFromPoint(e.clientX, e.clientY);
    if (idx !== null) extendDragTo(idx);
});

function finishPointerDrag() {
    if (!isDragging) return;
    isDragging = false;
    activePointerId = null;
    if (selected.length >= 2) {
        submitCurrent();
        selected = [];
        updateSelection();
    }
}

window.addEventListener('pointerup', finishPointerDrag);
window.addEventListener('pointercancel', finishPointerDrag);
window.addEventListener('resize', updatePathSvg);

// ---- Keyboard Typing Path Support ----
function findPathForPrefix(prefix) {
    const upper = prefix.toUpperCase();
    const used = Array(16).fill(false);

    function dfs(pos, depth, path) {
        if (depth === upper.length) return path;
        const candidates = pos === -1 ? [...Array(16).keys()] : getNeighbors(pos);
        for (const i of candidates) {
            if (used[i] || grid[i] !== upper[depth]) continue;
            used[i] = true;
            path.push(i);
            const res = dfs(i, depth + 1, path);
            if (res) return res;
            path.pop();
            used[i] = false;
        }
        return null;
    }
    return dfs(-1, 0, []);
}

window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
    if (statsModal.classList.contains('active') || helpModal.classList.contains('active')) return;
    if (roundEnded || timer <= 0) return;

    const k = e.key;
    if (k === 'Enter') {
        e.preventDefault();
        if (selected.length > 0) {
            submitCurrent();
            selected = [];
            updateSelection();
        }
        return;
    }
    if (k === 'Escape') {
        selected = [];
        updateSelection();
        return;
    }
    if (k === 'Backspace') {
        e.preventDefault();
        if (selected.length > 0) {
            selected.pop();
            playSfx('move');
            updateSelection();
        }
        return;
    }
    if (k === ' ') {
        e.preventDefault();
        rotateBoardClockwise();
        return;
    }
    if (/^[a-zA-Z]$/.test(k)) {
        const prefix = selected.map(i => grid[i]).join('') + k.toUpperCase();
        const path = findPathForPrefix(prefix);
        if (path) {
            selected = path;
            playSfx('move');
            updateSelection();
        } else {
            playSfx('wrong');
            flashToast(`No board path for "${prefix}"`);
        }
    }
});

// ---- Word Scoring & Combo ----
function scoreFor(w) {
    if (w.length <= 3) return 3;
    if (w.length === 4) return 4;
    if (w.length === 5) return 6;
    if (w.length === 6) return 9;
    return w.length * 2;
}

function getCurrentComboMultiplier() {
    const now = Date.now();
    if (lastWordAt && now - lastWordAt <= 6500) {
        return Math.min(2.0, 1 + comboCount * 0.25);
    }
    return 1.0;
}

function updateComboBadge(mult) {
    comboBadgeEl.textContent = `×${mult.toFixed(1)}`;
}

function spawnScorePop(text) {
    if (!isMotionEnabled()) return;
    const pop = document.createElement('div');
    pop.className = 'score-pop';
    pop.textContent = text;
    boardStage.appendChild(pop);
    setTimeout(() => pop.remove(), 760);
}

function submitCurrent() {
    if (roundEnded || timer <= 0) return;
    const minLen = PRESET_CONFIG[currentPreset].minLen;
    const w = selected.map(i => grid[i]).join('').toLowerCase();

    if (w.length < minLen) {
        if (w.length > 0) flashToast(`Too short (min ${minLen} letters)`);
        playSfx('wrong');
        flashInvalid(selected);
        return;
    }
    if (found.has(w)) {
        flashToast('Already found!');
        playSfx('wrong');
        flashInvalid(selected);
        return;
    }
    if (!WORDS.has(w)) {
        flashToast('Not in dictionary');
        playSfx('wrong');
        flashInvalid(selected);
        return;
    }

    const now = Date.now();
    if (lastWordAt && now - lastWordAt <= 6500) {
        comboCount++;
    } else {
        comboCount = 0;
    }
    lastWordAt = now;
    const mult = Math.min(2.0, 1 + comboCount * 0.25);
    updateComboBadge(mult);

    const basePts = scoreFor(w);
    const totalPts = Math.round(basePts * mult);
    const bonusPts = Math.max(0, totalPts - basePts);

    found.add(w);
    foundWordsMeta.push({ word: w, basePts, bonusPts, totalPts });
    score += totalPts;
    comboBonusTotal += bonusPts;

    if (!(window.CGMP && CGMP.isActive()) && score > bestScore) {
        bestScore = score;
        try { localStorage.setItem(BEST_SCORE_KEY, String(bestScore)); } catch (e) { /* ignore */ }
        bestLabelEl.textContent = `Best: ${bestScore}`;
    }

    scoreEl.textContent = String(score);
    addFound(w, totalPts);
    playSfx(comboCount >= 2 ? 'combo' : 'correct', comboCount >= 2 ? { step: comboCount - 2 } : undefined);
    spawnScorePop(`+${totalPts}`);
    flashToast(bonusPts > 0 ? `+${totalPts} pts (×${mult.toFixed(1)} combo!)` : `+${totalPts} pts!`);
    if (window.CGMP && CGMP.isActive()) {
        const me = mpBoggleEnsurePlayer(mpBoggle.localId);
        if (mpBoggle.mode === '1v1') {
            me.score = score;
            me.words = found.size;
            CGMP.send('score', { score, words: found.size });
        } else {
            me.score += totalPts;
            me.words += 1;
            CGMP.send('coop_word', { word: w, pts: totalPts });
        }
        mpBoggleRefreshHud();
    }
}

function flashInvalid(indices) {
    indices.forEach(i => {
        const el = boardEl.querySelector(`.cell[data-index="${i}"]`);
        if (el) {
            el.classList.add('invalid');
            setTimeout(() => el.classList.remove('invalid'), 320);
        }
    });
}

function flashToast(msg) {
    toastEl.textContent = msg;
}

function addFound(w, pts) {
    const tag = document.createElement('div');
    tag.className = 'found-tag';
    tag.appendChild(document.createTextNode(`${w} `));
    const span = document.createElement('span');
    span.textContent = `+${pts}`;
    tag.appendChild(span);
    foundEl.prepend(tag);
    foundCountEl.textContent = String(found.size);
}

// ---- Board Solver (for Hint & Missed Words) ----
function canFormWithPath(word) {
    const upper = word.toUpperCase();
    const used = Array(16).fill(false);

    function dfs(pos, idx, path) {
        if (idx === upper.length) return path;
        const candidates = pos === -1 ? [...Array(16).keys()] : getNeighbors(pos);
        for (const i of candidates) {
            if (used[i] || grid[i] !== upper[idx]) continue;
            used[i] = true;
            path.push(i);
            const res = dfs(i, idx + 1, path);
            if (res) return res;
            path.pop();
            used[i] = false;
        }
        return null;
    }
    return dfs(-1, 0, []);
}

function findMissedWords(limit = 24) {
    const minLen = PRESET_CONFIG[currentPreset].minLen;
    const missed = [];
    // Prefer longer interesting words first from fallback or dictionary scan
    for (const w of WORDS) {
        if (w.length < minLen || w.length > 8 || found.has(w)) continue;
        if (canFormWithPath(w)) {
            missed.push(w);
            if (missed.length >= limit) break;
        }
    }
    missed.sort((a, b) => b.length - a.length);
    return missed;
}

function provideHint() {
    if (roundEnded || timer <= 0) return;
    if (!isDictionaryLoaded) {
        flashToast('Dictionary loading...');
        return;
    }
    const minLen = PRESET_CONFIG[currentPreset].minLen;
    if (activeHintWord && !found.has(activeHintWord.word)) {
        flashToast(`Hint: Try "${activeHintWord.word.toUpperCase()}"`);
        playSfx('click');
        return;
    }
    for (const w of WORDS) {
        if (w.length < minLen || found.has(w)) continue;
        const path = canFormWithPath(w);
        if (path) {
            activeHintWord = { word: w, path };
            boardEl.querySelectorAll('.cell').forEach(c => c.classList.remove('hint-pulse'));
            const firstCell = boardEl.querySelector(`.cell[data-index="${path[0]}"]`);
            if (firstCell) firstCell.classList.add('hint-pulse');
            flashToast(`Hint: ${w.length}-letter word starting at highlighted "${w[0].toUpperCase()}"`);
            playSfx('pop');
            return;
        }
    }
    flashToast('No hints left! Try Shuffling.');
}

// ---- Score Breakdown & End Round ----
function populateBreakdownModal(showMissed) {
    const s = readBoggleStats();
    const lenBuckets = {
        3: { count: 0, pts: 0 },
        4: { count: 0, pts: 0 },
        5: { count: 0, pts: 0 },
        6: { count: 0, pts: 0 }
    };
    let bestWord = '';
    for (const item of foundWordsMeta) {
        const k = item.word.length >= 6 ? 6 : item.word.length;
        if (lenBuckets[k]) {
            lenBuckets[k].count++;
            lenBuckets[k].pts += item.basePts;
        }
        if (item.word.length > bestWord.length) bestWord = item.word;
    }

    document.getElementById('summary-title').textContent = roundEnded ? "Time's Up! Score Breakdown" : 'Score Breakdown';
    document.getElementById('stat-score').textContent = String(score);
    document.getElementById('stat-best').textContent = String(Math.max(bestScore, s.bestScore || 0));
    document.getElementById('stat-words').textContent = String(found.size);
    document.getElementById('stat-played').textContent = String(s.played || 0);

    document.getElementById('bd-3').textContent = `${lenBuckets[3].count} (${lenBuckets[3].pts} pts)`;
    document.getElementById('bd-4').textContent = `${lenBuckets[4].count} (${lenBuckets[4].pts} pts)`;
    document.getElementById('bd-5').textContent = `${lenBuckets[5].count} (${lenBuckets[5].pts} pts)`;
    document.getElementById('bd-6').textContent = `${lenBuckets[6].count} (${lenBuckets[6].pts} pts)`;
    document.getElementById('bd-combo').textContent = `+${comboBonusTotal} pts`;
    document.getElementById('bd-best-word').textContent = bestWord ? bestWord.toUpperCase() : '—';

    const missedWrap = document.getElementById('missed-wrap');
    const missedList = document.getElementById('missed-list');
    if (showMissed) {
        const missed = findMissedWords(24);
        missedList.innerHTML = '';
        if (missed.length === 0) {
            missedList.innerHTML = '<span class="missed-chip">You found every word!</span>';
        } else {
            missed.forEach(w => {
                const chip = document.createElement('span');
                chip.className = 'missed-chip';
                chip.textContent = w;
                missedList.appendChild(chip);
            });
        }
        missedWrap.style.display = 'flex';
    } else {
        missedWrap.style.display = 'none';
    }
}

function endGame() {
    if (roundEnded) return;
    roundEnded = true;
    selected = [];
    updateSelection();
    if (window.CGMP && CGMP.isActive()) {
        mpBoggleFinish();
        return;
    }
    playSfx(score > 0 ? 'win' : 'fail');
    saveBoggleStats();
    flashToast(`Time's up! Final Score: ${score}`);
    populateBreakdownModal(true);
    statsModal.classList.add('active');
}

function resetGame() {
    score = 0;
    comboBonusTotal = 0;
    comboCount = 0;
    lastWordAt = 0;
    scoreEl.textContent = '0';
    updateComboBadge(1.0);
    found.clear();
    foundWordsMeta = [];
    foundEl.innerHTML = '';
    foundCountEl.textContent = '0';
    makeBoard();
    startTimer();
}

// ---- Listeners ----
diffBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        if (window.CGMP && CGMP.isActive()) return;
        diffBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentPreset = btn.dataset.diff;
        playSfx('click');
        flashToast(`Switched to ${PRESET_CONFIG[currentPreset].label} timer`);
        resetGame();
    });
});

document.getElementById('new-btn').addEventListener('click', () => {
    if (window.CGMP && CGMP.isActive()) return;
    playSfx('click');
    flashToast('New board ready!');
    resetGame();
});

document.getElementById('modal-new-btn').addEventListener('click', () => {
    statsModal.classList.remove('active');
    playSfx('click');
    flashToast('New board ready!');
    resetGame();
});

document.getElementById('shuffle-btn').addEventListener('click', () => {
    if (roundEnded) return;
    playSfx('click');
    makeBoard(true);
    flashToast('Board reshuffled!');
});

document.getElementById('rotate-btn').addEventListener('click', rotateBoardClockwise);

document.getElementById('clear-btn').addEventListener('click', () => {
    playSfx('move');
    selected = [];
    updateSelection();
});

document.getElementById('submit-btn').addEventListener('click', () => {
    submitCurrent();
    selected = [];
    updateSelection();
});

document.getElementById('hint-btn').addEventListener('click', provideHint);

// ---- Modals ----
document.getElementById('stats-btn').addEventListener('click', () => {
    populateBreakdownModal(roundEnded);
    statsModal.classList.add('active');
    playSfx('open');
});
document.getElementById('stats-close').addEventListener('click', () => {
    statsModal.classList.remove('active');
    playSfx('close');
});
document.getElementById('stats-ok').addEventListener('click', () => {
    statsModal.classList.remove('active');
    playSfx('close');
});
statsModal.addEventListener('click', e => {
    if (e.target === statsModal) statsModal.classList.remove('active');
});

document.getElementById('help-btn').addEventListener('click', () => {
    helpModal.classList.add('active');
    playSfx('open');
});
document.getElementById('help-close').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
document.getElementById('help-ok').addEventListener('click', () => {
    helpModal.classList.remove('active');
    playSfx('close');
});
helpModal.addEventListener('click', e => {
    if (e.target === helpModal) helpModal.classList.remove('active');
});

// ---- Init ----
bestLabelEl.textContent = `Best: ${bestScore}`;
makeBoard();
startTimer();
loadDictionary();

// ---- Multiplayer Adapter (2–4P Timed Word Hunt + 2–4P Co-op Shared Word Pool) ----
function mpBoggleGetRoster(ctx) {
    if (ctx && Array.isArray(ctx.players) && ctx.players.length) {
        return ctx.players.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const pl = window.CGMP && typeof CGMP.getPlayers === 'function' ? CGMP.getPlayers() : null;
    if (pl && Array.isArray(pl.all) && pl.all.length) {
        return pl.all.map((p, i) => ({
            id: p.id || (p.isHost ? 'host' : `p-${i}`),
            name: p.name || `Player ${i + 1}`,
            index: typeof p.index === 'number' ? p.index : i
        }));
    }
    const out = [];
    if (pl && pl.local) out.push({ id: (ctx && ctx.localId) || 'local', name: pl.local.name || 'You', index: (ctx && typeof ctx.playerIndex === 'number') ? ctx.playerIndex : 0 });
    if (pl && pl.peer) out.push({ id: 'peer', name: pl.peer.name || 'Rival', index: (ctx && ctx.isHost) ? 1 : 0 });
    return out.sort((a, b) => a.index - b.index);
}

function mpBoggleEnsurePlayer(id, name) {
    if (!mpBoggle.byId[id]) {
        mpBoggle.byId[id] = { id, name: name || 'Player', score: 0, words: 0, done: false, left: false };
    } else if (name) {
        mpBoggle.byId[id].name = name;
    }
    return mpBoggle.byId[id];
}

function mpBoggleSortedStandings() {
    return mpBoggle.roster
        .map(p => mpBoggleEnsurePlayer(p.id, p.name))
        .sort((a, b) => {
            if (a.left !== b.left) return a.left ? 1 : -1;
            if (b.score !== a.score) return b.score - a.score;
            return b.words - a.words;
        });
}

function mpBoggleRefreshHud() {
    if (!window.CGMP || !CGMP.isActive()) return;
    const me = mpBoggleEnsurePlayer(mpBoggle.localId);
    if (mpBoggle.mode === '1v1') {
        me.score = score;
        me.words = found.size;
        const ranked = mpBoggleSortedStandings();
        if (typeof CGMP.setStandings === 'function' && mpBoggle.playerCount > 2) {
            CGMP.setStandings(
                ranked.map(p => ({
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : `${p.score} (${p.words}w)`,
                    active: p.id === mpBoggle.localId,
                    dead: p.left
                })),
                `Time ${formatTime(Math.max(0, timer))}`
            );
        } else {
            const rival = ranked.find(p => p.id !== mpBoggle.localId);
            CGMP.setHud({
                localLabel: me.name,
                localValue: `${score} (${found.size}w)`,
                peerLabel: rival ? rival.name : 'Rival',
                peerValue: rival ? `${rival.score} (${rival.words}w)` : '0 (0w)',
                status: `Time ${formatTime(Math.max(0, timer))}`
            });
        }
    } else {
        const statusText = score >= mpBoggle.coopTarget
            ? `Target reached! (${score}/${mpBoggle.coopTarget})`
            : `Team ${score}/${mpBoggle.coopTarget} · ${found.size}w · ${formatTime(Math.max(0, timer))}`;
        if (typeof CGMP.setStandings === 'function' && mpBoggle.playerCount > 2) {
            const ranked = mpBoggleSortedStandings();
            CGMP.setStandings(
                ranked.map(p => ({
                    id: p.id,
                    name: p.name,
                    value: p.left ? 'Left' : `+${p.score} (${p.words}w)`,
                    active: p.id === mpBoggle.localId,
                    dead: p.left
                })),
                statusText
            );
        } else {
            CGMP.setHud({
                localLabel: 'Team Score',
                localValue: `${score}/${mpBoggle.coopTarget}`,
                peerLabel: 'Shared Words',
                peerValue: found.size,
                status: score >= mpBoggle.coopTarget ? 'Target reached! Keep pushing!' : `${Math.max(0, mpBoggle.coopTarget - score)} pts to target`
            });
        }
    }
}

function mpBoggleShowFinalVersus() {
    if (mpBoggle.resultShown) return;
    mpBoggle.resultShown = true;
    clearTimeout(mpBoggle.finishTimer);
    const ranked = mpBoggleSortedStandings();
    const active = ranked.filter(p => !p.left);
    const topScore = active.length ? active[0].score : score;
    const winners = active.filter(p => p.score === topScore);
    const iWon = winners.some(p => p.id === mpBoggle.localId);
    let outcome = 'loss';
    let title = winners.length === 1 ? `${winners[0].name} Won Boggle!` : `${winners.map(w => w.name).join(' & ')} Tied!`;
    if (iWon && winners.length === 1) { outcome = 'win'; title = 'You Won Boggle!'; }
    else if (iWon) { outcome = 'draw'; title = `Tied for 1st (${topScore} pts)!`; }
    CGMP.showResult({
        outcome,
        title,
        subtitle: `Same 4×4 board · ${PRESET_CONFIG[currentPreset].label} · ${mpBoggle.playerCount}P`,
        stats: ranked.map(p => ({
            label: p.name + (p.id === mpBoggle.localId ? ' (You)' : ''),
            value: p.left ? 'Left' : `${p.score} pts (${p.words}w)`
        }))
    });
}

function mpBoggleCheckAllDone() {
    if (!roundEnded || mpBoggle.mode !== '1v1' || mpBoggle.resultShown) return;
    const active = mpBoggle.roster.map(p => mpBoggleEnsurePlayer(p.id, p.name)).filter(p => !p.left);
    if (active.length && active.every(p => p.done)) {
        mpBoggleShowFinalVersus();
    }
}

function mpBoggleFinish() {
    if (mpBoggle.mode === '1v1') {
        const me = mpBoggleEnsurePlayer(mpBoggle.localId);
        me.score = score;
        me.words = found.size;
        me.done = true;
        CGMP.send('done', { score, words: found.size });
        mpBoggleCheckAllDone();
        if (!mpBoggle.resultShown) {
            flashToast('Time up! Syncing final scores…');
            clearTimeout(mpBoggle.finishTimer);
            mpBoggle.finishTimer = setTimeout(() => {
                if (CGMP.isActive() && roundEnded) mpBoggleShowFinalVersus();
            }, 2000);
        }
    } else if (!mpBoggle.resultShown) {
        mpBoggle.resultShown = true;
        const won = score >= mpBoggle.coopTarget;
        const ranked = mpBoggleSortedStandings();
        CGMP.showResult({
            outcome: won ? 'coop-win' : 'coop-loss',
            title: won ? 'Team Target Cleared!' : 'Time Up!',
            subtitle: `Goal was ${mpBoggle.coopTarget} team points (${mpBoggle.playerCount}P)`,
            stats: [
                { label: 'Team Score', value: `${score} pts (${found.size}w)` },
                ...ranked.map(p => ({
                    label: p.name + (p.id === mpBoggle.localId ? ' (You)' : ''),
                    value: `+${p.score} pts (${p.words}w)`
                }))
            ]
        });
    }
}

if (window.CGMP) {
    CGMP.register({
        id: 'boggle',
        name: 'Boggle',
        href: 'wordGames/boggle.html',
        maxPlayers: 4,
        modes: [
            { id: '1v1', label: '2–4P Word Hunt', desc: 'Same 4×4 board & timer — highest score wins' },
            { id: 'coop', label: '2–4P Co-op Pool', desc: 'Every word found syncs live into one shared team pool' }
        ],
        options: [
            { id: 'preset', label: 'Timer', choices: [
                { value: '1m', label: '1 min' },
                { value: '3m', label: '3 min' }
            ], default: '1m' }
        ],
        onStart(ctx) {
            clearTimeout(mpBoggle.finishTimer);
            currentPreset = ctx.options.preset === '3m' ? '3m' : '1m';
            diffBtns.forEach(b => b.classList.toggle('active', b.dataset.diff === currentPreset));
            mpBoggle.mode = ctx.mode;
            mpBoggle.roster = mpBoggleGetRoster(ctx);
            mpBoggle.localId = ctx.localId || (ctx.isHost ? 'host' : 'local');
            mpBoggle.playerCount = ctx.playerCount || mpBoggle.roster.length || 2;
            mpBoggle.byId = {};
            mpBoggle.roster.forEach(p => mpBoggleEnsurePlayer(p.id, p.name));
            mpBoggleEnsurePlayer(mpBoggle.localId, ctx.localPlayer ? ctx.localPlayer.name : 'You');
            mpBoggle.resultShown = false;
            const perPlayerGoal = currentPreset === '3m' ? 80 : 38;
            mpBoggle.coopTarget = Math.round(perPlayerGoal * mpBoggle.playerCount);

            score = 0;
            comboBonusTotal = 0;
            comboCount = 0;
            lastWordAt = 0;
            scoreEl.textContent = '0';
            updateComboBadge(1.0);
            found.clear();
            foundWordsMeta = [];
            foundEl.innerHTML = '';
            foundCountEl.textContent = '0';
            statsModal.classList.remove('active');

            // Seeded identical 4x4 grid
            grid = [];
            boardEl.innerHTML = '';
            for (let i = 0; i < 16; i++) {
                const L = ctx.rng.pick(LETTERS);
                grid.push(L);
                const cell = document.createElement('div');
                cell.className = 'cell';
                cell.dataset.index = String(i);
                cell.textContent = L;
                boardEl.appendChild(cell);
            }
            selected = [];
            activeHintWord = null;
            updateSelection();
            startTimer();
            mpBoggleRefreshHud();
            flashToast(ctx.mode === 'coop'
                ? `${mpBoggle.playerCount}P Co-op started! Hit ${mpBoggle.coopTarget} pts together!`
                : `${mpBoggle.playerCount}P Boggle Word Hunt started!`);
        },
        onMessage(type, payload, ctx, fromPeerId) {
            const sid = fromPeerId || 'peer';
            if (type === 'score' && payload) {
                const p = mpBoggleEnsurePlayer(sid);
                p.score = payload.score || 0;
                p.words = payload.words || 0;
                mpBoggleRefreshHud();
            } else if (type === 'done' && payload) {
                const p = mpBoggleEnsurePlayer(sid);
                p.score = payload.score || p.score;
                p.words = payload.words || p.words;
                p.done = true;
                mpBoggleRefreshHud();
                mpBoggleCheckAllDone();
            } else if (type === 'coop_word' && payload && payload.word && !roundEnded) {
                const w = String(payload.word).toLowerCase();
                if (!found.has(w)) {
                    const pts = Number(payload.pts) || scoreFor(w);
                    const p = mpBoggleEnsurePlayer(sid);
                    p.score += pts;
                    p.words += 1;
                    found.add(w);
                    foundWordsMeta.push({ word: w, basePts: pts, bonusPts: 0, totalPts: pts });
                    score += pts;
                    scoreEl.textContent = String(score);
                    addFound(w + ' ★', pts);
                    playSfx('pop');
                    mpBoggleRefreshHud();
                }
            }
        },
        onPeerLeave(ctx) {
            const nextRoster = mpBoggleGetRoster(ctx);
            const stillHere = new Set(nextRoster.map(p => p.id));
            Object.keys(mpBoggle.byId).forEach(id => {
                if (!stillHere.has(id)) {
                    mpBoggle.byId[id].left = true;
                    mpBoggle.byId[id].done = true;
                }
            });
            mpBoggle.roster = nextRoster;
            mpBoggle.playerCount = (ctx && ctx.playerCount) || nextRoster.length || 1;
            mpBoggleRefreshHud();
            mpBoggleCheckAllDone();
        },
        onExit() {
            clearTimeout(mpBoggle.finishTimer);
            resetGame();
        }
    });
}
