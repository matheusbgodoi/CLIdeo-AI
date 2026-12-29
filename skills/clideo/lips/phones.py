"""Spelling to sounds, close enough for a mouth: Brazilian Portuguese by rule, English by rule with a list of common words.

A sound is (name, stress) where stress is 2 for the stressed vowel, 1 for other vowels and 0 for consonants and glides.
Vowels: a e E i o O u ax; nasal: an en in on un. Glides: j w. Consonants: p b t d k g m n J f v s z S Z tS dZ l L r R T D N h.
"""

import re
import unicodedata

VOWELS = {"a", "e", "E", "i", "o", "O", "u", "ax", "an", "en", "in", "on", "un", "er"}
NASAL = {"a": "an", "e": "en", "E": "en", "i": "in", "o": "on", "O": "on", "u": "un"}


def clean(word):
    word = unicodedata.normalize("NFC", word).lower().replace("’", "'")
    return re.sub(r"[^\w']", "", word).replace("_", "")


# ---------------------------------------------------------------- Portuguese

PT_LETTERS = {
    "a": ("a", 0), "á": ("a", 2), "à": ("a", 0), "â": ("a", 2), "ã": ("an", 1), "e": ("e", 0), "é": ("E", 2), "ê": ("e", 2), "ẽ": ("en", 1),
    "i": ("i", 0), "í": ("i", 2), "o": ("o", 0), "ó": ("O", 2), "ô": ("o", 2), "õ": ("on", 1), "u": ("u", 0), "ú": ("u", 2), "ü": ("w", 0), "y": ("i", 0),
}
PT_WEAK = set("o a os as e de do da dos das em no na nos nas que se me te lhe por com um uma ao aos ou mas nem".split())
# x is the one letter rules cannot settle
PT_X_KS = re.compile(
    r"^(táxi|fix|sex|nex|anex|reflex|complex|tóxic|intoxic|oxig|óxid|maxil|saxof|flux|box|ax[ie]l|lex|conex"
    r"|perplex|ortodox|paradox|crucifix|prefix|sufix|marx|max$)"
)
PT_X_S = re.compile(r"^(troux|próxim|aproxim|máxim|auxíl|auxil|sintax)")
PT_WORDS = {
    "muito": "m un+ j t u", "muita": "m un+ j t ax", "muitos": "m un+ j t u s", "muitas": "m un+ j t ax s", "mui": "m un+ j",
    "ok": "o k e+ j", "online": "o n l a+ j n i", "app": "E+ p i", "site": "s a+ j tS i", "design": "d i z a+ j n", "marketing": "m a+ R k e tS in",
    "instagram": "in s t a g r an+", "whatsapp": "w a tS i z a+ p i", "reels": "R i+ w s", "post": "p o+ s tS i",
}


def listed(text):
    """Reads "m un+ j t u": a plus marks the stressed vowel."""
    return [(p.rstrip("+"), 2 if p.endswith("+") else 1 if p in VOWELS else 0) for p in text.split()]


def pt_scan(w):
    """Letters to sounds with the accent of each vowel; reductions come later. An item is [sound, accent, position in the word]."""
    out = []
    n = len(w)
    vowel = lambda c: c in PT_LETTERS and c != ""
    i = 0

    def at(k):
        return w[k] if 0 <= k < n else ""

    def put(sound, accent=0):
        out.append([sound, accent, i])

    while i < n:
        c, following, before = w[i], at(i + 1), at(i - 1)
        pair = c + following
        step = 1
        if vowel(c):
            sound, accent = PT_LETTERS[c]
            coda = following in ("m", "n") and following and at(i + 2) != "h" and not vowel(at(i + 2)) and at(i + 2) != following
            if c in "ãõẽ":
                put(sound, accent)
                if following in ("o", "e") and following:
                    i += 1
                    put("w" if following == "o" else "j")
            elif coda:
                last = i + 2 >= n or w[i + 2 :] == "s"
                put(NASAL.get(sound, sound), accent)
                step = 2
                if last and c in "aâ" and following == "m":
                    i += 1
                    put("w")
                    step = 1
                elif last and c in "eéê":
                    i += 1
                    put("j")
                    step = 1
            else:
                put(sound, accent)
        elif pair in ("ch", "sh"):
            put("S")
            step = 2
        elif pair == "lh":
            put("L")
            step = 2
        elif pair == "nh":
            put("J")
            step = 2
        elif pair == "rr":
            put("R")
            step = 2
        elif pair == "ss":
            put("s")
            step = 2
        elif pair == "ph":
            put("f")
            step = 2
        elif pair in ("sc", "xc") and at(i + 2) in tuple("eiéêí"):
            put("s")
            step = 2
        elif pair == "sç":
            put("s")
            step = 2
        elif pair in ("qu", "gu", "qü", "gü"):
            put("k" if c == "q" else "g")
            if at(i + 2) in tuple("eiéêí") and following == "u":
                step = 2
            elif vowel(at(i + 2)):
                i += 1
                put("w")
        elif c == "c":
            put("s" if following in tuple("eiéêíy") else "k")
        elif c == "ç":
            put("s")
        elif c == "g":
            put("Z" if following in tuple("eiéêíy") else "g")
        elif c == "j":
            put("Z")
        elif c == "h":
            pass
        elif c == "l":
            put("l" if vowel(following) else "w")
            step = 2 if following == "l" else 1
        elif c == "r":
            put("R" if i == 0 or before in tuple("nls") or not vowel(following) else "r")
        elif c == "s":
            between = vowel(before) and vowel(following)
            put("z" if between or following in tuple("bdgvmnlr") else "s")
        elif c == "x":
            if PT_X_KS.match(w) or i == n - 1:
                put("k")
                put("s")
            elif PT_X_S.match(w) or not vowel(following):
                put("s")
            elif w[:i] in ("e", "ê", "ine", "he", "coe"):
                put("z")
            else:
                put("S")
        elif c == "z":
            put("s" if i == n - 1 else "z")
        elif c in "bdfkmnptvw":
            put(c)
            step = 2 if following == c else 1
        i += step
    return out


def pt_glides(out, w):
    """i and u lean on the vowel before them: pai, meu, muito; but not in raiz, saúde, rainha."""
    for k in range(1, len(out)):
        sound, accent, _ = out[k]
        before = out[k - 1]
        if sound not in ("i", "u") or accent == 2 or before[0] not in VOWELS or before[0] in ("an", "on") or before[0] == sound:
            continue
        rest = [item[0] for item in out[k + 1 :]]
        alone = rest and (rest[0] == "J" or (rest[0] in ("w", "R", "s") and len(rest) == 1 and w[-1] in "lrz"))
        if not alone and before[0] not in ("j", "w"):
            out[k][0] = "j" if sound == "i" else "w"
    # história, água: the accent is earlier, so the i before the last vowel is short
    if any(item[1] == 2 for item in out[:-2]):
        for k in range(1, len(out) - 1):
            last = all(item[0] not in VOWELS for item in out[k + 2 :])
            if last and out[k][0] in ("i", "u") and out[k][1] != 2 and out[k + 1][0] in ("a", "e", "o"):
                out[k][0] = "j" if out[k][0] == "i" else "w"
    return out


def pt_stress(out, w):
    vowels = [k for k, item in enumerate(out) if item[0] in VOWELS]
    if not vowels:
        return None
    marked = [k for k in vowels if out[k][1] == 2]
    tilde = [k for k in vowels if out[k][1] == 1]
    if marked:
        return marked[0]
    if tilde:
        return tilde[-1]
    light = re.search(r"(a|e|o|am|em|en)s?$", w) and not re.search(r"[^aeo][iu]s?$", w)
    closing_glide = out[-1][0] in ("j", "w") and not w.endswith(("am", "em", "ams", "ems"))
    if light and len(vowels) > 1 and not closing_glide:
        return vowels[-2]
    return vowels[-1]


def portuguese(word):
    w = clean(word).replace("'", "")
    if not w:
        return []
    if w in PT_WORDS:
        return listed(PT_WORDS[w])
    if w.isdigit():
        return [p for part in number_words(int(w), "pt") for p in portuguese(part)]
    out = pt_glides(pt_scan(w), w)
    stress = None if w in PT_WEAK else pt_stress(out, w)
    vowels = [k for k, item in enumerate(out) if item[0] in VOWELS]
    # the last vowel, when it is not the stressed one, closes: o becomes u, e becomes i
    if vowels and vowels[-1] != stress and all(item[0] in ("s", "z") for item in out[vowels[-1] + 1 :]):
        out[vowels[-1]][0] = {"o": "u", "e": "i", "a": "ax"}.get(out[vowels[-1]][0], out[vowels[-1]][0])
    if len(out) > 2 and out[0][0] == "e" and stress != 0 and out[1][0] in ("s", "z") and out[2][0] not in VOWELS:
        out[0][0] = "i"
    sounds = [[item[0], 2 if k == stress else 1 if item[0] in VOWELS else 0] for k, item in enumerate(out)]
    if sounds[-1][0] in ("p", "b", "t", "d", "k", "g", "f"):  # Facebook, internet: the voice adds a small i
        sounds.append(["i", 1])
    for k in range(len(sounds) - 1):  # ti and di, whatever letter the i came from
        if sounds[k][0] in ("t", "d") and sounds[k + 1][0] in ("i", "in", "j"):
            sounds[k][0] = "tS" if sounds[k][0] == "t" else "dZ"
    return [tuple(s) for s in sounds]


# ---------------------------------------------------------------- English

EN_WORDS = {
    "the": "D ax", "a": "ax", "an": "ax n", "of": "ax v", "to": "t u", "and": "ax n d", "you": "j u+", "your": "j o+ r", "i": "a+ j",
    "is": "i z", "was": "w ax z", "are": "a+ r", "were": "w er+", "have": "h a+ v", "has": "h a+ z", "do": "d u+", "does": "d a+ z",
    "done": "d a+ n", "one": "w a+ n", "once": "w a+ n s", "two": "t u+", "said": "s E+ d", "says": "s E+ z", "what": "w a+ t",
    "who": "h u+", "where": "w E+ r", "there": "D E+ r", "their": "D E+ r", "they": "D e+ j", "we": "w i+", "me": "m i+", "he": "h i+",
    "she": "S i+", "be": "b i+", "my": "m a+ j", "by": "b a+ j", "no": "n o+ w", "so": "s o+ w", "go": "g o+ w", "some": "s a+ m",
    "come": "k a+ m", "love": "l a+ v", "give": "g i+ v", "live": "l i+ v", "people": "p i+ p ax l", "because": "b i k O+ z",
    "could": "k u+ d", "would": "w u+ d", "should": "S u+ d", "put": "p u+ t", "from": "f r a+ m", "only": "o+ w n l i", "very": "v E+ r i",
    "every": "E+ v r i", "any": "E+ n i", "many": "m E+ n i", "other": "a+ D er", "mother": "m a+ D er", "more": "m O+ r", "for": "f O r",
    "friend": "f r E+ n d", "great": "g r e+ j t", "know": "n o+ w", "now": "n a+ w", "how": "h a+ w", "out": "a+ w t", "new": "n u+",
    "work": "w er+ k", "word": "w er+ d", "world": "w er+ l d", "eye": "a+ j", "eyes": "a+ j z", "heart": "h a+ r t", "again": "ax g E+ n",
    "video": "v i+ d i o w", "money": "m a+ n i", "business": "b i+ z n ax s", "sure": "S u+ r", "though": "D o+ w", "through": "T r u+",
    "enough": "i n a+ f", "thought": "T O+ t", "oh": "o+ w", "hello": "h ax l o+ w", "welcome": "w E+ l k ax m",
}
EN_RULES = [
    ("tion", ["S", "ax", "n"]), ("sion", ["Z", "ax", "n"]), ("ture", ["tS", "er"]), ("ough", ["O"]), ("augh", ["O"]), ("eigh", ["e", "j"]),
    ("igh", ["a", "j"]), ("tch", ["tS"]), ("dge", ["dZ"]), ("all", ["O", "l"]), ("ear", ["i", "r"]), ("air", ["E", "r"]), ("oor", ["O", "r"]),
    ("our", ["a", "w", "er"]), ("sh", ["S"]), ("ch", ["tS"]), ("th", ["T"]), ("ph", ["f"]), ("wh", ["w"]), ("ck", ["k"]), ("ng", ["N"]),
    ("qu", ["k", "w"]), ("ee", ["i"]), ("ea", ["i"]), ("oo", ["u"]), ("ou", ["a", "w"]), ("ow", ["o", "w"]), ("ai", ["e", "j"]), ("ay", ["e", "j"]),
    ("oa", ["o", "w"]), ("oi", ["O", "j"]), ("oy", ["O", "j"]), ("au", ["O"]), ("aw", ["O"]), ("ew", ["u"]), ("ie", ["i"]), ("ei", ["i"]), ("ey", ["i"]),
    ("ar", ["a", "r"]), ("er", ["er"]), ("ir", ["er"]), ("ur", ["er"]), ("or", ["O", "r"]),
]
EN_LETTERS = {
    "a": "a", "b": "b", "d": "d", "e": "E", "f": "f", "h": "h", "i": "i", "j": "dZ", "k": "k", "l": "l", "m": "m", "n": "n", "o": "a", "p": "p",
    "q": "k", "r": "r", "s": "s", "t": "t", "u": "a", "v": "v", "w": "w", "z": "z",
}
EN_LONG = {"a": ["e", "j"], "e": ["i"], "i": ["a", "j"], "o": ["o", "w"], "u": ["u"], "y": ["a", "j"]}


def english(word):
    w = clean(word)
    if w in EN_WORDS:
        return listed(EN_WORDS[w])
    w = w.replace("'", "")
    if not w:
        return []
    if w in EN_WORDS:
        return listed(EN_WORDS[w])
    if w.isdigit():
        return [p for part in number_words(int(w), "en") for p in english(part)]
    w = re.sub(r"^kn", "n", re.sub(r"^wr", "r", w))
    sounds, i = [], 0
    long_at = re.search(r"([aeiouy])[bcdfgklmnprstvz]e[sd]?$", w)
    long_at = long_at.start() if long_at else -1
    while i < len(w):
        c, following = w[i], w[i + 1 : i + 2]
        rule = next((r for r in EN_RULES if w.startswith(r[0], i)), None)
        if i == long_at:
            sounds += EN_LONG[c]
            i += 1
        elif rule:
            sounds += rule[1]
            i += len(rule[0])
        elif c == "e" and i and re.fullmatch(r"e[sd]?", w[i:]) and any(s in VOWELS for s in sounds):
            if w[i:] == "ed" and sounds[-1] in ("t", "d"):
                sounds.append("ax")
            sounds += {"e": [], "es": ["z"], "ed": ["d"]}[w[i:]]
            break
        elif c == "y":
            sounds += ["j"] if i == 0 else ["i"] if any(s in VOWELS for s in sounds) else ["a", "j"]
            i += 1
        elif c in "cg":
            soft = following in tuple("eiy") and following != ""
            sounds.append(("s" if soft else "k") if c == "c" else ("dZ" if soft and i else "g"))
            i += 2 if following == c else 1
        elif c == "x":
            sounds += ["k", "s"]
            i += 1
        else:
            final = i == len(w) - 1
            sounds += EN_LONG[c] if final and c in "iou" else ["ax"] if final and c == "a" else [EN_LETTERS[c]] if c in EN_LETTERS else []
            i += 2 if following == c else 1
    vowels = [k for k, s in enumerate(sounds) if s in VOWELS]
    stress = vowels[0] if vowels else None
    if len(vowels) > 1 and re.match(r"(a|be|de|re|un|in|ex|con|pro)[^aeiou]", w):
        stress = vowels[1]
    return [(s, 2 if k == stress else 1 if s in VOWELS else 0) for k, s in enumerate(sounds)]


# ---------------------------------------------------------------- numbers and the front door

UNITS = {
    "pt": "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(),
    "en": "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(),
}
TENS = {
    "pt": "vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split(),
    "en": "twenty thirty forty fifty sixty seventy eighty ninety".split(),
}
PT_HUNDREDS = "cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos".split()


def number_words(n, lang):
    """Up to 999 999; longer ones are read digit by digit."""
    also = ["e"] if lang == "pt" else []
    if n < 20:
        return [UNITS[lang][n]]
    if n < 100:
        return [TENS[lang][n // 10 - 2]] + (also + [UNITS[lang][n % 10]] if n % 10 else [])
    if n < 1000:
        if lang == "pt":
            head = ["cem"] if n == 100 else [PT_HUNDREDS[n // 100 - 1]]
        else:
            head = [UNITS["en"][n // 100], "hundred"]
        return head + (also + number_words(n % 100, lang) if n % 100 else [])
    if n < 1000000:
        head = [] if lang == "pt" and n < 2000 else number_words(n // 1000, lang)
        rest = n % 1000
        link = also if rest and (rest < 100 or rest % 100 == 0) else []
        return head + ["mil" if lang == "pt" else "thousand"] + (link + number_words(rest, lang) if rest else [])
    return [UNITS[lang][int(digit)] for digit in str(n)]


def sounds_of(word, lang):
    if lang not in ("pt", "en"):
        raise ValueError("--lang is pt or en")
    parts = [part for part in re.split(r"[-–—/\s]+", word) if part]
    read = portuguese if lang == "pt" else english
    return [sound for part in parts for sound in read(part)]
